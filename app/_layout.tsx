import { LocaleProvider, useLocale } from '@/i18n/context';
import { StudyClockRuntime } from '@/learning/time/runtime';
import { RecoveryBoundary } from '@/backup/boundary';
import { LearningProvider } from '@/learning/provider';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Newsreader_400Regular } from '@expo-google-fonts/newsreader/400Regular';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PreferencesProvider, usePreferences } from '@/preferences/context';
import { reminders } from '@/reminders/service';
import { ReminderRuntime } from '@/reminders/runtime';
import { defaultReminder, PreferenceStore } from '@/preferences/store';
import { Button, Type } from '@/ui/primitives';
import { ThemeProvider, useTheme } from '@/ui/theme';

const families = {
  Inter: Inter_400Regular,
  InterSemiBold: Inter_600SemiBold,
  Newsreader: Newsreader_400Regular,
};

function Navigation({ fontsReady }: { fontsReady: boolean }) {
  const { t } = useLocale();
  const { state, store } = usePreferences();
  const { colors, dark } = useTheme();
  let content;
  if (state.status === 'loading' || !fontsReady) {
    content = <ActivityIndicator accessibilityLabel={t('common.openingVokriCards')} color={colors.ink} />;
  } else if (state.status !== 'ready') {
    content = (
      <View style={{ gap: 16, padding: 24 }}>
        <Type variant="title" accessibilityRole="header">{t('common.preferencesUnavailable')}</Type>
        <Type>
          {state.status === 'unsupportedVersion'
            ? t('common.thisDeviceHasPreferencesFromADifferent')
            : t('common.yourPreferencesCouldNotBeReadYour')}
        </Type>
        <Button label={t('action.retry')} onPress={() => void store.hydrate()} />
      </View>
    );
  } else {
    const selected = state.preferences.activeLearningLanguage !== null;
    content = (
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'none',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Protected guard={!selected}>
          <Stack.Screen name="language-selection" />
        </Stack.Protected>
        <Stack.Protected guard={selected}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(legacy)" />
          <Stack.Screen name="lesson/[language]/[lessonId]" />
          <Stack.Screen name="learn/[language]/[lessonId]" options={{ gestureEnabled:false }} />
          <Stack.Screen name="reference" />
          <Stack.Screen name="progress" />
          <Stack.Screen name="learning-time" />
          <Stack.Screen name="learning-time-detail" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="daily-goal" />
          <Stack.Screen name="backup" />
          <Stack.Screen name="portability/import" />
          <Stack.Screen name="portability/export" />
          <Stack.Screen name="collection/edit" />
          <Stack.Screen name="collection/picker" />
          <Stack.Screen name="personal/edit" />
          <Stack.Screen name="personal/[id]" />
          <Stack.Screen name="study" options={{ gestureEnabled: false }} />
          <Stack.Screen name="word-match" options={{ gestureEnabled: false }} />
          <Stack.Screen name="grammar-practice" options={{ gestureEnabled: false }} />
        </Stack.Protected>
      </Stack>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center' }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {content}
      {fontsReady && state.status === 'ready' && (
        <ReminderRuntime desired={state.preferences.dailyReminder ?? defaultReminder}
          hasLanguage={state.preferences.activeLearningLanguage !== null} />
      )}
    </View>
  );
}

function Startup() {
  const { state } = usePreferences();
  const [loaded, error] = useFonts(families);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    if (loaded || error) return;
    const timer = setTimeout(() => setFallback(true), 3500);
    return () => clearTimeout(timer);
  }, [loaded, error]);
  return (
    <ThemeProvider
      preference={state.status === 'ready' ? state.preferences.appearance : 'system'}
      fonts={loaded && !fallback}
    >
      <LearningProvider>
        <StudyClockRuntime />
        <Navigation fontsReady={loaded || !!error || fallback} />
      </LearningProvider>
    </ThemeProvider>
  );
}
function Application() {
  const [preferences] = useState(() => new PreferenceStore(AsyncStorage));
  return (
    <PreferencesProvider store={preferences}>
      <LocaleProvider><Startup /></LocaleProvider>
    </PreferencesProvider>
  );
}

// The recovery panel can remain visible until Continue. Reconcile the verified preference
// record immediately, without adding notification work to the restore transaction.
async function refreshRecoveredReminder() {
  const store = new PreferenceStore(AsyncStorage);
  await store.hydrate();
  const snapshot = store.getSnapshot();
  if (snapshot.status === 'ready') await reminders.refresh(snapshot.preferences.dailyReminder ?? defaultReminder, false, snapshot.preferences.appLocale);
}

async function readRecoveryLocale() {
  const store = new PreferenceStore(AsyncStorage);
  await store.hydrate();
  const state = store.getSnapshot();
  return state.status === 'ready' ? state.preferences.appLocale ?? 'en' : 'en';
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <RecoveryBoundary onRecovered={refreshRecoveredReminder} readLocale={readRecoveryLocale}>
        <Application />
      </RecoveryBoundary>
    </SafeAreaProvider>
  );
}
