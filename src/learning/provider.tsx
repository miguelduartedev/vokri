import { useLocale } from '@/i18n/context';
import { openLearningStore } from './native';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type PropsWithChildren,
} from 'react';
import { ActivityIndicator, View } from 'react-native';
import type { LearningLanguage } from '../domain/languages';
import { Button, Type } from '../ui/primitives';
import { LearningStore } from './store';

const Context = createContext<LearningStore | null>(null);
export function LearningProvider({ children }: PropsWithChildren) {
  const { t } = useLocale();
  const [attempt, retry] = useState(0);
  const [store, setStore] = useState<LearningStore>();
  const [error, setError] = useState<'newer' | 'open'>();
  useEffect(() => {
    // React owns the subscription; the native connection belongs to the app.
    let active = true;
    openLearningStore().then(
      (store) => {
        if (active) setStore(store);
      },
      (failure) => {
        if (active)
          setError(failure instanceof Error && failure.message.includes('newer app') ? 'newer' : 'open');
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);
  if (error)
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16 }}>
        <Type variant="title">{t('common.learningDataUnavailable')}</Type>
        <Type accessibilityRole="alert">{t(error === 'newer' ? 'common.newerDatabase' : 'common.yourLearningDataCouldNotBeOpened')}</Type>
        <Button
          label={t('action.retry')}
          onPress={() => {
            setError(undefined);
            retry((n) => n + 1);
          }}
        />
      </View>
    );
  if (!store) return <ActivityIndicator accessibilityLabel={t('common.loadingSavedLearningProgress')} />;
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function useLearning() {
  const store = useContext(Context);
  if (!store) throw new Error('Learning provider missing');
  return store;
}
export function useInventory(language: LearningLanguage) {
  const store = useLearning();
  const revision = useSyncExternalStore(store.subscribe, store.getRevision);
  return useMemo(
    () => ({ ...store.inventory(language), session: store.current(language) }),
    // Database rows change on commit while the store identity stays stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, language, revision],
  );
}
