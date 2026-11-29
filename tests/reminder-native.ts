// Scheduled requests read back through iOS have a calendar trigger, even when JS submitted DAILY.
import type { NotificationRequestInput, NotificationResponse } from 'expo-notifications';

export const pending = new Map<string, unknown>();
export let response: NotificationResponse | null = null;
let listener: ((event: NotificationResponse) => void) | undefined;
export function deliver(value: NotificationResponse) { response = value; listener?.(value); }
export function retain(value: NotificationResponse) { response = value; }
export const api = {
  IosAuthorizationStatus: { NOT_DETERMINED: 0, PROVISIONAL: 3, EPHEMERAL: 4 },
  AndroidImportance: { DEFAULT: 5, NONE: 2 },
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  DEFAULT_ACTION_IDENTIFIER: 'default',
  getAllScheduledNotificationsAsync: jest.fn(async () => [...pending.values()]),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true, canAskAgain: true, ios: { status: 2 } })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true, canAskAgain: true, ios: { status: 2 } })),
  setNotificationChannelAsync: jest.fn(async () => ({ importance: 5 })),
  scheduleNotificationAsync: jest.fn(async (request: NotificationRequestInput) => {
    const { hour, minute } = request.trigger as { hour: number; minute: number };
    pending.set(request.identifier!, { ...request, trigger: { type: 'calendar', repeats: true, dateComponents: { hour, minute } } });
    return request.identifier;
  }),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => { pending.delete(id); }),
  setNotificationHandler: jest.fn(),
  getLastNotificationResponse: () => response,
  clearLastNotificationResponse: jest.fn(() => { response = null; }),
  addNotificationResponseReceivedListener: (fn: (r: NotificationResponse) => void) => {
    listener = fn;
    return { remove: () => { listener = undefined; } };
  },
};
export function tapResponse(date: number, id = 'vokri.daily-study') {
  return { actionIdentifier: 'default', notification: { date, request: { identifier: id, content: { data: {} } } } } as NotificationResponse;
}
