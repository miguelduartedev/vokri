import { useLocale } from '@/i18n/context';
import { router, type Href } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Control, Icon, Type } from './primitives';
import { useTheme } from './theme';

export function ReadingPage({
  back,
  fallback,
  children,
  onRead,
  onBack,
}: PropsWithChildren<{ back: string; fallback: Href; onRead?: () => void; onBack?: () => void }>) {
  const { t } = useLocale();
  const { colors } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: 20, borderBottomWidth: 1, borderColor: colors.border }}>
        <Control
          accessibilityLabel={(t('common.backTo') + " ") + back}
          onPress={
            onBack ?? (() => (router.canGoBack() ? router.back() : router.replace(fallback)))
          }
          style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8 }}
        >
          <Icon name="back" tint={colors.secondary} />
          <Type variant="label">{back}</Type>
        </Control>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={onRead}
        contentContainerStyle={{ padding: 24, paddingBottom: 38, gap: 20 }}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
