import { translator, type MessageKey } from '@/i18n/messages';
import type { AppLocale } from '@/i18n/locale';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { ActivityIndicator, BackHandler, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Type } from '../ui/primitives';
import { ThemeProvider, useTheme } from '../ui/theme';
import { isLoaded } from 'expo-font';
import type { AppearancePreference, PreferenceStore } from '../preferences/store';
import { recoverStartup, restoreBackup, RecoveryBlocked, type Candidate } from './native';

const RestoreContext = createContext<(candidate: Candidate, store: PreferenceStore) => void>(() => {
  throw new Error('Recovery boundary unavailable');
});
export const useRestore = () => useContext(RestoreContext);
type Status = 'checking' | 'ready' | 'restoring' | 'restored' | 'reverted' | 'blocked';
function RecoveryPanel({
  status,
  message,
  locale,
  next,
}: {
  status: Status;
  message?: MessageKey;
  locale: AppLocale;
  next: () => void;
}) {
  const { t } = translator(locale);
  const { colors } = useTheme();
  const busy = status === 'checking' || status === 'restoring';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center' }}>
      <View style={{ padding: 24, gap: 20 }}>
        {busy && <ActivityIndicator color={colors.ink} />}
        <Type variant="title" accessibilityRole="header">
          {
            {
              checking: t('common.openingVokriCards'),
              ready: '',
              restoring: t('backup.restoringYourBackup'),
              restored: t('backup.backupRestored'),
              reverted: t('backup.yourPreviousDataIsReady'),
              blocked: t('backup.recoveryNeedsAttention'),
            }[status]
          }
        </Type>
        {!!message && <Type accessibilityLiveRegion="polite">{t(message)}</Type>}
        {!busy && (
          <Button label={status === 'blocked' ? t('backup.retryRecovery') : t('action.continue')} onPress={next} />
        )}
      </View>
    </SafeAreaView>
  );
}
type RecoveryProps = PropsWithChildren<{
  onRecovered?: () => void;
  readLocale?: () => Promise<AppLocale>;
}>;
export function RecoveryBoundary({ children, onRecovered, readLocale }: RecoveryProps) {
  const [locale, setLocale] = useState<AppLocale>('en');
  const [status, setStatus] = useState<Status>('checking'),
    [message, setMessage] = useState<MessageKey>();
  const [appearance, setAppearance] = useState<AppearancePreference>('system');
  const opening = useRef<ReturnType<typeof recoverStartup> | null>(null),
    restoring = useRef(false);
  const check = useCallback((retry = false) => {
    opening.current ??= recoverStartup(retry);
    void opening.current
      .then(
        (result) => {
          if (result === 'rolledBack') {
            setMessage('backup.anInterruptedRestorationWasRolledBack');
            setStatus('reverted');
          } else setStatus(result === 'committed' ? 'restored' : 'ready');
        },
        () => {
          setMessage('backup.yourRecoveryDataIsRetainedCheckAvailable');
          setStatus('blocked');
        },
      )
      .finally(() => {
        opening.current = null;
      });
  }, []);
  useEffect(() => { check(); }, [check]);
  useEffect(() => {
    if (!readLocale || status === 'checking' || status === 'ready' || status === 'restoring') return;
    let active = true;
    void readLocale().then(
      (storedLocale) => { if (active && !restoring.current) setLocale(storedLocale); },
      () => undefined,
    );
    return () => { active = false; };
  }, [readLocale, status]);
  useEffect(() => {
    if (status === 'ready') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [status]);
  useEffect(() => {
    if (status === 'restored' || status === 'reverted') onRecovered?.();
  }, [onRecovered, status]);

  function restore(candidate: Candidate, preferences: PreferenceStore) {
    if (restoring.current) return;
    restoring.current = true;
    const current = preferences.getSnapshot();
    if (current.status === 'ready') {
      setAppearance(current.preferences.appearance);
      setLocale(current.preferences.appLocale ?? 'en');
    }
    setMessage('backup.keepVokriCardsOpenWhileItVerifies');
    setStatus('restoring');
    void restoreBackup(candidate, preferences)
      .then(
        () => {
          setAppearance(candidate.header.preferences?.appearance ?? 'system');
          setLocale((candidate.header.preferences && 'appLocale' in candidate.header.preferences
            ? candidate.header.preferences.appLocale : undefined) ?? 'en');
          setMessage('backup.yourVocabularyStudyHistoryAndPreferencesAre');
          setStatus('restored');
        },
        (error) => {
          if (error instanceof RecoveryBlocked) {
            setMessage('backup.yourRecoveryDataIsRetainedCheckAvailable');
            setStatus('blocked');
          } else {
            setMessage(
              'backup.restorationCouldNotFinishYourPreviousInstallation',
            );
            setStatus('reverted');
          }
        },
      )
      .finally(() => {
        restoring.current = false;
      });
  }
  if (status === 'ready')
    return <RestoreContext.Provider value={restore}>{children}</RestoreContext.Provider>;
  return (
    <ThemeProvider
      preference={appearance}
      fonts={isLoaded('Newsreader') && isLoaded('Inter') && isLoaded('InterSemiBold')}
    >
      <RecoveryPanel
        status={status}
        message={message}
        locale={locale}
        next={() => {
          if (status === 'blocked') {
            setStatus('checking');
            setMessage(undefined);
            check(true);
          } else setStatus('ready');
        }}
      />
    </ThemeProvider>
  );
}
