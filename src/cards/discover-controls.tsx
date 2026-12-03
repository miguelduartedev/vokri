import { useLocale } from '@/i18n/context';
import { cardsRoutes } from '@/navigation/destinations';
import { router, useSegments } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePreferences } from '../preferences/context';
import type { VocabularyItem } from '../domain/vocabulary/schema';
import { Control, Icon, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';

export function useLanguage() {
  const { state } = usePreferences();
  return state.status === 'ready' ? state.preferences.activeLearningLanguage : null;
}
export function useOpenWord() {
  return useCallback((item: VocabularyItem) => {
    router.push({
      pathname: '/cards/discover/word/[wordId]',
      params: { wordId: item.wordId, language: item.languageId },
    });
  }, []);
}
export function DiscoverPage({ children }: { children: ReactNode }) {
  const withinCards = useSegments().some((segment) => segment === 'cards');
  const { colors } = useTheme();
  return (
    <SafeAreaView
      edges={withinCards ? ['left', 'right'] : ['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      {children}
    </SafeAreaView>
  );
}
export function BackLink({ label }: { label?: string }) {
  const { t } = useLocale();
  const { colors } = useTheme();
  return (
    <Control
      accessibilityLabel={t('action.back')}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(cardsRoutes.discover))}
      style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6 }}
    >
      <Icon name="back" tint={colors.secondary} />
      <Type variant="label">{label ?? t('cards.discover')}</Type>
    </Control>
  );
}
export function MissingContent() {
  const { t } = useLocale();
  return (
    <DiscoverPage>
      <View style={{ padding: 24, gap: 16 }}>
        <Type variant="title">{t('cards.thisItemIsUnavailable')}</Type>
        <Control onPress={() => router.replace(cardsRoutes.discover)}>
          <Type variant="label">{t('course.backToDiscover')}</Type>
        </Control>
      </View>
    </DiscoverPage>
  );
}
