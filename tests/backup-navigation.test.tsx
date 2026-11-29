import path from 'node:path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { openDatabaseAsync } from 'expo-sqlite';
import { testDatabase } from './learning-db';
import { chooseBackup, restoreBackup, recoverStartup, type Candidate } from '@/backup/native';
import { api as notificationApi, pending } from './reminder-native';
import { preferencesKey } from '@/preferences/store';
jest.mock('expo-notifications', () => require('./reminder-native').api);
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('@/backup/native', () => ({
  ...jest.requireActual('@/backup/native'),
  chooseBackup: jest.fn(),
  recoverStartup: jest.fn(),
  restoreBackup: jest.fn(),
  discardCandidate: jest.fn(),
}));
it('gates both providers on recovery, previews before destructive confirmation and rehydrates the restored preferences', async () => {
  const db = testDatabase();
  jest
    .mocked(openDatabaseAsync)
    .mockResolvedValue(db as Awaited<ReturnType<typeof openDatabaseAsync>>);
  const incoming = { schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'dark', dailyReminder: { enabled: true, hour: 8, minute: 15 } };
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ ...incoming, activeLearningLanguage: 'fi', appearance: 'light', dailyReminder: undefined }),
  );
  jest.mocked(recoverStartup).mockRejectedValueOnce(Error('read error')).mockResolvedValue(null);
  const example = {
    header: { createdAt: '2026-11-26T08:00:00Z', preferences: incoming },
    summary: {
      languages: [
        {
          language: 'sv',
          personal: 3,
          archived: 2,
          collections: 1,
          enrolled: 5,
          ratings: 9,
          schedules: 4,
          open: 1,
        },
      ],
      missing: 0,
    },
  };
  jest.mocked(chooseBackup).mockResolvedValue(example as Candidate);
  jest
    .mocked(restoreBackup)
    .mockImplementation(async () => AsyncStorage.setItem(preferencesKey, JSON.stringify(incoming)));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const ui = await renderRouter(path.resolve(__dirname, '../app'), { initialUrl: '/settings' });
  try {
    expect(await screen.findByText('Recovery needs attention')).toBeOnTheScreen();
    expect(openDatabaseAsync).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Retry recovery'));
    await fireEvent.press(await screen.findByText('Restore from backup'));
    await fireEvent.press(await screen.findByText('Choose backup file'));
    expect(await screen.findByText('Restore preview')).toBeOnTheScreen();
    expect(screen.getByText(/Ratings 9/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Restore this backup'));
    expect(restoreBackup).not.toHaveBeenCalled();
    const buttons = alert.mock.lastCall![2]!;
    expect(buttons.find((b) => b.text === 'Cancel')?.style).toBe('cancel');
    const confirm = buttons.find((b) => b.style === 'destructive')!.onPress!;
    await act(async () => {
      confirm();
      confirm();
    });
    expect(restoreBackup).toHaveBeenCalledTimes(1);
    await screen.findByText('Backup restored');
    await waitFor(() => expect(pending.get('vokri.daily-study')).toMatchObject({
      trigger: { dateComponents: { hour: 8, minute: 15 } },
    }));
    expect(notificationApi.requestPermissionsAsync).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByText('Continue'));
    const restored = await screen.findByLabelText(/Learning language, Swedish/);
    expect(restored).toBeOnTheScreen();
  } finally {
    alert.mockRestore();
    await ui.unmount();
    db.closeSync();
  }
});

it('reconciles the recovered original preferences before leaving the rollback panel', async () => {
  pending.set('vokri.daily-study', { identifier: 'vokri.daily-study', content: { data: {} } });
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, appearance: 'dark', activeLearningLanguage: 'sv',
    dailyReminder: { enabled: false, hour: 21, minute: 5 },
  }));
  jest.mocked(recoverStartup).mockResolvedValueOnce('rolledBack');
  const ui = await renderRouter(path.resolve(__dirname, '../app'));
  try {
    await screen.findByText('Your previous data is ready');
    await waitFor(() => expect(pending.size).toBe(0));
    expect(notificationApi.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(openDatabaseAsync).not.toHaveBeenCalled();
  } finally { await ui.unmount(); }
});
