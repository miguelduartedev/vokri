import { reminders, installForegroundPolicy, listenForReminder } from '@/reminders/service';
import { PreferenceStore, defaultReminder } from '@/preferences/store';
import { strictPreferences } from '@/backup/format';
import { api, deliver, pending, retain, tapResponse } from './reminder-native';
import { Platform } from 'react-native';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-notifications', () => require('./reminder-native').api);
const enabled = { ...defaultReminder, enabled: true };
const undecided = { status: 'undetermined', granted: false, canAskAgain: true, ios: { status: 0 } };
const denied = { status: 'denied', granted: false, canAskAgain: false, ios: { status: 1 } };
beforeEach(() => pending.clear());

it('repairs duplicate owned schedules, replaces time in place and cancels only its own reminder', async () => {
  pending.set('other', { identifier: 'other', content: { data: {} } });
  pending.set('obsolete', { identifier: 'obsolete', content: { data: { kind: 'vokri.daily-study' } } });
  await Promise.all([reminders.refresh(enabled), reminders.refresh(enabled)]);
  expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  expect([...pending.keys()]).toEqual(['other', 'vokri.daily-study']);
  await reminders.refresh({ ...enabled, hour: 0, minute: 59 });
  expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  expect(reminders.snapshot()).toBe('scheduled');
  expect(pending.get('vokri.daily-study')).toMatchObject({ trigger: { repeats: true, dateComponents: { hour: 0, minute: 59 } } });
  await reminders.refresh(defaultReminder);
  expect([...pending.keys()]).toEqual(['other']);
  expect(reminders.snapshot()).toBe('off');
});

it('only requests on opt-in, respects quiet authorization and removes the request after external revocation', async () => {
  api.getPermissionsAsync.mockResolvedValueOnce(undecided);
  await reminders.refresh(enabled);
  expect(reminders.snapshot()).toBe('unrequested');
  expect(api.requestPermissionsAsync).not.toHaveBeenCalled();
  api.getPermissionsAsync.mockResolvedValueOnce(undecided);
  api.requestPermissionsAsync.mockResolvedValueOnce({ ...undecided, ios: { status: 3 } });
  await reminders.refresh(enabled, true);
  expect(reminders.snapshot()).toBe('quiet');
  api.getPermissionsAsync.mockResolvedValueOnce(denied);
  await reminders.refresh(enabled, true);
  expect(reminders.snapshot()).toBe('denied');
  expect(api.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(pending.size).toBe(0);
});

it('retries uncertain writes and cancellations without falsely confirming delivery', async () => {
  api.scheduleNotificationAsync.mockRejectedValueOnce(Error('storage'));
  await reminders.refresh(enabled);
  expect(reminders.snapshot()).toBe('failed');
  api.scheduleNotificationAsync.mockResolvedValueOnce('unconfirmed');
  await reminders.refresh(enabled);
  expect(reminders.snapshot()).toBe('failed');
  await reminders.refresh(enabled);
  api.cancelScheduledNotificationAsync.mockRejectedValueOnce(Error('busy'));
  await reminders.refresh(defaultReminder);
  expect(reminders.snapshot()).toBe('failed');
  await reminders.refresh(defaultReminder);
  expect(reminders.snapshot()).toBe('off');
  api.getAllScheduledNotificationsAsync.mockRejectedValueOnce(Error('unavailable'));
  await expect(reminders.refresh(enabled)).resolves.toBeUndefined();
  expect(reminders.snapshot()).toBe('failed');
});

it('honours a blocked Android channel and accepts native daily-trigger readback', async () => {
  const platform = Platform.OS;
  try {
    Platform.OS = 'android';
    api.setNotificationChannelAsync.mockResolvedValueOnce({ importance: 2 });
    await reminders.refresh(enabled);
    expect(reminders.snapshot()).toBe('denied');
    pending.set('vokri.daily-study', {
      identifier: 'vokri.daily-study',
      content: { title: 'A little progress every day.', body: 'Take a few minutes to practise your Finnish or Swedish vocabulary.',
        data: { kind: 'vokri.daily-study', zone: Intl.DateTimeFormat().resolvedOptions().timeZone } },
      trigger: { type: 'daily', hour: 19, minute: 0 },
    }); // Expo retained this request across a force-stop. The OS dropped the actual alarm.
    api.scheduleNotificationAsync.mockImplementationOnce(async request => {
      pending.set(request.identifier!, request);
      return request.identifier;
    });
    await reminders.refresh(enabled);
    await reminders.refresh(enabled);
    expect(reminders.snapshot()).toBe('scheduled');
    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  } finally { Platform.OS = platform; }
});

it('consumes a cold tap once, accepts a later daily occurrence, and leaves unrelated notifications alone', async () => {
  const open = jest.fn();
  retain(tapResponse(10));
  const stop = listenForReminder(open);
  deliver(tapResponse(10));
  deliver(tapResponse(11, 'unrelated'));
  deliver(tapResponse(12));
  expect(open).toHaveBeenCalledTimes(2);
  stop();
  listenForReminder(open)();
  expect(open).toHaveBeenCalledTimes(2);
  installForegroundPolicy();
  const [{ handleNotification }] = api.setNotificationHandler.mock.lastCall!;
  expect(await handleNotification(tapResponse(13).notification)).toMatchObject({
    shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false,
  });
});

it('round-trips desired time through preferences and strictly validates legacy and current backups', async () => {
  const legacy = { schemaVersion: 1, appearance: 'dark', activeLearningLanguage: 'sv' };
  let record = JSON.stringify(legacy);
  const storage = { getItem: async () => record, setItem: async (_: string, v: string) => { record = v; } };
  const store = new PreferenceStore(storage);
  await store.hydrate();
  function desired(s: PreferenceStore) {
    const state = s.getSnapshot();
    if (state.status !== 'ready') throw Error('Not ready');
    return state.preferences.dailyReminder ?? defaultReminder;
  }
  expect(desired(store)).toEqual({ enabled: false, hour: 19, minute: 0 });
  await store.setReminder({ enabled: true, hour: 6, minute: 45 });
  await store.setLanguage('fi');
  await store.setReminder({ enabled: false });
  const reopened = new PreferenceStore(storage);
  await reopened.hydrate();
  expect(desired(reopened)).toEqual({ enabled: false, hour: 6, minute: 45 });
  expect(strictPreferences.parse(JSON.parse(record)).dailyReminder).toEqual(desired(reopened));
  expect(strictPreferences.parse(legacy)).toEqual(legacy);
  expect(strictPreferences.safeParse({ ...legacy, soundEffects: false }).success).toBe(true);
  for (const patch of [{ hour: 24 }, { minute: -1 }, { minute: 0.5 }, { enabled: 1 }]) {
    expect(strictPreferences.safeParse({ ...legacy, dailyReminder: { ...enabled, ...patch } }).success).toBe(false);
  }
  record = JSON.stringify({ ...legacy, dailyReminder: { ...enabled, hour: 25 } });
  const damaged = new PreferenceStore(storage);
  await damaged.hydrate();
  expect(desired(damaged)).toEqual(defaultReminder);
});

it('offers the first Android prompt even when SDK 58 initially reports denied, and remembers a denial locally', async () => {
  const platform = Platform.OS;
  try {
    Platform.OS = 'android';
    const first = { ...denied, canAskAgain: true };
    api.getPermissionsAsync.mockResolvedValueOnce(first).mockResolvedValueOnce(first).mockResolvedValueOnce(first);
    api.requestPermissionsAsync.mockResolvedValueOnce(first);
    await reminders.refresh(enabled);
    expect(reminders.snapshot()).toBe('unrequested');
    await reminders.refresh(enabled, true);
    expect(reminders.snapshot()).toBe('denied');
    await reminders.refresh(enabled, true);
    expect(api.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(pending.size).toBe(0);
  } finally { Platform.OS = platform; }
});

it('replaces its scheduled reminder copy at the same time when App Language changes', async () => {
  const target = { ...enabled, hour: 8, minute: 25 };
  await reminders.refresh(target, false, 'en');
  await reminders.refresh(target, false, 'sv');
  await Promise.all([reminders.refresh(target, false, 'fi'), reminders.refresh(target, false, 'fi')]);
  expect([...pending.keys()]).toEqual(['vokri.daily-study']);
  expect(pending.get('vokri.daily-study')).toMatchObject({
    content: { title: 'Pieni askel joka päivä.', data: { kind: 'vokri.daily-study' } },
    trigger: { dateComponents: { hour: 8, minute: 25 } },
  });
  expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(3);
});
