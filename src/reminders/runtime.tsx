import { router, useRootNavigationState } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { DailyReminder } from '../preferences/store';
import { installForegroundPolicy, listenForReminder, reminders } from './service';

export function ReminderRuntime({ desired, hasLanguage }: { desired: DailyReminder; hasLanguage: boolean }) {
  const navigation = useRootNavigationState();
  useEffect(() => { installForegroundPolicy(); }, []);
  useEffect(() => {
    const refresh = () => { void reminders.refresh(desired); };
    refresh();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => listener.remove();
  }, [desired]);
  useEffect(() => {
    if (navigation?.key && hasLanguage) return listenForReminder(() => router.replace('/today'));
  }, [navigation?.key, hasLanguage]);
  return null;
}
