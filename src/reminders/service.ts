import { translator } from '../i18n/messages';
import type { AppLocale } from '../i18n/locale';
import type { CalendarNotificationTrigger, NotificationRequest, NotificationResponse } from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { DailyReminder } from '../preferences/store';

const identifier = 'vokri.daily-study';
const androidPromptKey = 'vokri:device:daily-reminder-permission-requested';
const channelId = 'daily-study';

// Loading an unavailable native module must not prevent the learning app from opening.
function notifications(): typeof import('expo-notifications') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- load inside the optional native boundary
  return require('expo-notifications');
}

function owned(request: NotificationRequest) {
  return request.identifier === identifier || request.content.data?.kind === identifier;
}

function matches(request: NotificationRequest, desired: DailyReminder, title: string, body: string, zone?: string) {
  // iOS serializes UNCalendarNotificationTrigger with nested dateComponents on readback.
  const trigger = request.trigger as NotificationRequest['trigger'] | CalendarNotificationTrigger;
  if (!trigger || !('type' in trigger)) return false;
  const time = trigger.type === 'calendar' && trigger.repeats && 'dateComponents' in trigger ? trigger.dateComponents
    : trigger.type === 'daily' ? trigger : undefined;
  return request.identifier === identifier && request.content.data?.kind === identifier &&
    request.content.title === title && request.content.body === body &&
    (!zone || request.content.data.zone === zone) &&
    time?.hour === desired.hour && time.minute === desired.minute;
}

type Status = 'checking' | 'off' | 'scheduled' | 'quiet' | 'denied' | 'unrequested' | 'failed';

// On Android 14 a system force-stop clears AlarmManager but keeps Expo's request
// store. Only the first enabled reconciliation per process needs to rearm it.
let confirmedAndroidAlarm = false;

async function reconcile(desired: DailyReminder, ask: boolean, locale: AppLocale): Promise<Status> {
  const { t } = translator(locale);
  const title = t('reminder.title'), body = t('reminder.body');
  const api = notifications();
  const pending = async () => (await api.getAllScheduledNotificationsAsync()).filter(owned);
  const existing = await pending();
  async function cancel() {
    for (const item of existing) await api.cancelScheduledNotificationAsync(item.identifier);
    if (existing.length && (await pending()).length) throw new Error('Cancellation incomplete');
  }
  if (!desired.enabled) {
    await cancel();
    return 'off';
  }

  if (Platform.OS === 'android') {
    const channel = await api.setNotificationChannelAsync(channelId, {
      name: t('reminder.channel'), importance: api.AndroidImportance.DEFAULT,
    });
    if (channel?.importance === api.AndroidImportance.NONE) {
      await cancel();
      return 'denied';
    }
  }
  let permission = await api.getPermissionsAsync();
  // SDK 58 can report denied on Android 13+ before the first system prompt. Remember
  // an actual answer on this installation only, outside portable learner preferences.
  const androidCanPrompt = Platform.OS === 'android' && !permission.granted && permission.canAskAgain &&
    !(await AsyncStorage.getItem(androidPromptKey));
  const canPrompt = permission.canAskAgain && (androidCanPrompt ||
    (Platform.OS !== 'android' && permission.ios?.status === api.IosAuthorizationStatus.NOT_DETERMINED));
  if (ask && canPrompt) {
    permission = await api.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    if (Platform.OS === 'android' && permission.status !== 'undetermined') {
      await AsyncStorage.setItem(androidPromptKey, '1');
    }
  }
  const quiet = permission.ios?.status === api.IosAuthorizationStatus.PROVISIONAL;
  if (!quiet && !permission.granted && permission.ios?.status !== api.IosAuthorizationStatus.EPHEMERAL) {
    await cancel();
    return (!ask && canPrompt) || (permission.status === 'undetermined' && permission.canAskAgain) ? 'unrequested' : 'denied';
  }

  // Android stores the very next occurrence as an absolute alarm. Refresh it after travel.
  const zone = Platform.OS === 'android' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;
  for (const extra of existing.filter(item => item.identifier !== identifier)) {
    await api.cancelScheduledNotificationAsync(extra.identifier);
  }
  if ((Platform.OS === 'android' && !confirmedAndroidAlarm) || !existing.some(item => matches(item, desired, title, body, zone))) {
    await api.scheduleNotificationAsync({
      identifier, content: { title, body, sound: 'default', data: { kind: identifier, ...(zone && { zone }) } },
      trigger: { type: api.SchedulableTriggerInputTypes.DAILY, hour: desired.hour, minute: desired.minute, channelId },
    });
  }
  const actual = await pending();
  if (actual.length !== 1 || !matches(actual[0], desired, title, body, zone)) throw new Error('Schedule unconfirmed');
  if (Platform.OS === 'android') confirmedAndroidAlarm = true;
  return quiet ? 'quiet' : 'scheduled';
}

let queue = Promise.resolve();
let revision = 0;
let state: Status = 'checking';
const listeners = new Set<() => void>();
function publish(next: Status) {
  state = next;
  listeners.forEach(listener => listener());
}

export const reminders = {
  snapshot: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  refresh(desired: DailyReminder, ask = false, locale: AppLocale = 'en') {
    const revisionAtRequest = ++revision;
    publish('checking');
    queue = queue.then(async () => {
      let result: Status;
      try { result = await reconcile(desired, ask, locale); }
      catch { result = 'failed'; }
      if (revisionAtRequest === revision) publish(result);
    });
    return queue;
  },
};

export function installForegroundPolicy() {
  try {
    notifications().setNotificationHandler({
      handleNotification: async ({ request }) => {
        const show = !owned(request);
        return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: show };
      },
    });
  } catch { /* Study remains available without native notifications. */ }
}

let lastHandled: number | undefined;

// Attach only once the caller's destination is ready. Native retains cold-start responses.
export function listenForReminder(openDestination: () => void) {
  let subscription: { remove(): void } | undefined;
  try {
    const api = notifications();
    function handle(response: NotificationResponse | null) {
      if (!response || response.actionIdentifier !== api.DEFAULT_ACTION_IDENTIFIER ||
          !owned(response.notification.request)) return;
      if (response.notification.date === lastHandled) return;
      lastHandled = response.notification.date;
      openDestination();
      try { api.clearLastNotificationResponse(); } catch { /* The in-process guard still applies. */ }
    }
    subscription = api.addNotificationResponseReceivedListener(handle);
    handle(api.getLastNotificationResponse());
  } catch { /* Notification services are optional. */ }
  return () => subscription?.remove?.();
}
