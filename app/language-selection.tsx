import { useLocale } from '@/i18n/context';
import { layout } from '@/ui/layout';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type LearningLanguage } from '@/domain/languages';
import { usePreferences } from '@/preferences/context';
import { LanguageCards, usePreferenceAction } from '@/ui/preferences';
import { Button, Type, Wordmark } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

export default function LanguageSelection() {
  const { t, languageName } = useLocale();
  const [choice, setChoice] = useState<LearningLanguage>('fi');
  const { state, store } = usePreferences();
  const { error, saving, save } = usePreferenceAction();
  const { colors } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: layout.margin,
          paddingTop: 38,
          paddingBottom: 22,
        }}
      >
        <Wordmark />
        <View style={{ marginTop: 48, gap: 10 }}>
          <Type variant="eyebrow" color={colors.secondary}>{t('common.startWithOneLanguage')}</Type>
          <Type variant="display" accessibilityRole="header">
            {t('common.whatWouldYouLikeToLearn')}
          </Type>
          <Type color={colors.secondary} style={{ marginTop: 8 }}>
            {t('common.chooseALanguageToGetStartedYou')}
          </Type>
        </View>
        <View style={{ marginTop: 28 }}>
          <LanguageCards value={choice} onSelect={setChoice} disabled={saving} />
        </View>
        <Type variant="caption" color={colors.secondary} style={{ marginTop: 22 }}>{t('common.studyBothAtYourOwnPace')}</Type>
        <View style={{ flexGrow: 1, minHeight: 30 }} />
        <View style={{ gap: 10 }}>
          {state.status === 'ready' && state.needsRepair && (
            <Type variant="caption">{t('common.chooseALanguageToRestoreYourPreferences')}</Type>
          )}
          {!!error && <Type accessibilityRole="alert">{error}</Type>}
          <Button
            label={(t('common.continueWith') + " ") + languageName(choice)}
            disabled={saving}
            onPress={() => void save(() => store.setLanguage(choice))}
          />
          <Type variant="caption" color={colors.secondary}>{t('common.noAccountNeededToBegin')}</Type>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
