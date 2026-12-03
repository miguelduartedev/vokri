import { useLocale } from '../i18n/context';
import { router, usePathname, useRootNavigationState, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { DailyReminder } from '../preferences/store';
import { installForegroundPolicy, listenForReminder, reminders } from './service';

export function ReminderRuntime({ desired, hasLanguage }: { desired: DailyReminder; hasLanguage: boolean }) {
  const { locale } = useLocale();
  const navigation = useRootNavigationState();
  const path = usePathname();
  const segments = useSegments();
  // Native retains the response while an entry redirect is settling. Consuming it on
  // the root index lets the ordinary Home redirect supersede the notification.
  const destinationReady = !!navigation?.key && hasLanguage && path !== '/' &&
    path !== '/language-selection' && path !== '/cards' && segments[0] !== '(legacy)';
  useEffect(() => { installForegroundPolicy(); }, []);
  useEffect(() => {
    const refresh = () => { void reminders.refresh(desired, false, locale); };
    refresh();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => listener.remove();
  }, [desired, locale]);
  useEffect(() => {
    if (destinationReady) return listenForReminder(() => router.replace('/today'));
  }, [destinationReady]);
  return null;
}
