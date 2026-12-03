import { useLocale } from '@/i18n/context';
import { LanguageSettings } from '@/i18n/LanguageSettings';
import { useDailyGoal } from '@/learning/time/Today';
import { ReminderSettings } from '@/reminders/settings';
import { useHapticFeedback } from '@/feedback/haptics';
import { layout } from '@/ui/layout';
import { router } from 'expo-router';
import { ScrollView, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { languages } from '@/domain/languages';
import { appearances, type AppearancePreference } from '@/preferences/store';
import { usePreferences } from '@/preferences/context';
import {
  LanguageSheet,
  DirectionChoices,
  directionLabel,
  useSheetTrigger,
  SettingRow,
  Sheet,
  usePreferenceAction,
} from '@/ui/preferences';
import { Control, Icon, Type } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

export default function Settings() {
  const i18n = useLocale();
  const { t, languageName } = i18n;
  const feedbackSettings = [
    { key: 'hapticFeedback', title: t('settings.hapticFeedback'), detail: t('settings.feelSubtleTapsOnControlsThroughoutVokri') },
    { key: 'soundEffects', title: t('settings.soundEffects'), detail: t('settings.playGentleSoundsForRatingsAndCompleted') },
  ] as const;

  const labels: Record<AppearancePreference, string> = {
    system: t('settings.system'),
    light: t('settings.light'),
    dark: t('settings.dark'),
  };

  const goal = useDailyGoal();
  const { state, store } = usePreferences();
  const { colors } = useTheme();
  const languageSheet = useSheetTrigger();
  const directionSheet = useSheetTrigger();
  const appearanceSheet = useSheetTrigger();
  const tap = useHapticFeedback();
  const feedbackAction = usePreferenceAction();
  const { saving, save, error } = usePreferenceAction();
  if (state.status !== 'ready' || !state.preferences.activeLearningLanguage) return null;
  const { appearance, activeLearningLanguage: language } = state.preferences;
  const { nativeName } = languages[language];
  const name = languageName(language);
  const direction = state.preferences.directions?.[language] ?? 'recognition';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: layout.margin, paddingBottom: 30 }}>
        <Control
          accessibilityLabel={t('action.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
          style={{
            alignSelf: 'flex-start',
            alignItems: 'center',
            flexDirection: 'row',
            gap: 14,
            paddingHorizontal: 8,
            minHeight: 60,
          }}
        >
          <Icon name="back" tint={colors.ink} />
          <Type variant="label">{t('nav.settings')}</Type>
        </Control>
        <Type variant="eyebrow" color={colors.secondary} style={{ marginTop: 12 }}>{t('settings.yourFlashcards')}</Type>
        <Type variant="display" accessibilityRole="header" style={{ marginTop: 5 }}>{t('settings.settings')}</Type>
        <View style={{ marginTop: 26 }}>
          <Type
            variant="eyebrow"
            color={colors.secondary}
            style={{ borderBottomWidth: 1, borderColor: colors.border, paddingBottom: 8 }}
          >{t('settings.preferences')}</Type>
          <SettingRow
            trigger={languageSheet.trigger}
            title={t('settings.learningLanguage')}
            detail={name + ' · ' + nativeName}
            onPress={languageSheet.show}
          />
          <SettingRow
            title={t('settings.defaultCardDirection')}
            detail={t('settings.usedInNewFlashcardSessions')}
            value={directionLabel(language, direction, i18n, i18n.counterpart)}
            trigger={directionSheet.trigger}
            onPress={directionSheet.show}
          />
          <SettingRow
            trigger={appearanceSheet.trigger}
            title={t('settings.appearance')}
            detail={t('settings.followYourPhoneOrChooseATheme')}
            value={labels[appearance]}
            onPress={appearanceSheet.show}
          />
        </View>
        <LanguageSettings />
        <View style={{ marginTop: 24 }}>
          <Type variant="eyebrow" accessibilityRole="header" color={colors.secondary}>{t('settings.learningGoals')}</Type>
          <SettingRow
            title={t('time.dailyLearningGoal')}
            detail={t('settings.perLanguage')}
            value={goal ? goal + ' min' : t('settings.off')}
            onPress={() => router.push('/daily-goal')}
          />
        </View>
        <View style={{ marginTop: 24 }}>
          <Type variant="eyebrow" accessibilityRole="header" color={colors.secondary}>{t('settings.studyExperience')}</Type>
          {feedbackSettings.map(({ key, title, detail }) => (
            <View key={key} style={{
              minHeight: 60, paddingVertical: 9, gap: 12, flexDirection: 'row',
              alignItems: 'center', borderBottomWidth: 1, borderColor: colors.border,
            }}>
              <View style={{ flex: 1 }} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Type variant="label">{title}</Type>
                <Type variant="caption" color={colors.secondary}>{detail}</Type>
              </View>
              <Switch
                accessibilityLabel={title}
                accessibilityHint={detail}
                hitSlop={8}
                disabled={feedbackAction.saving}
                value={state.preferences[key] !== false}
                trackColor={{ true: colors.focus, false: colors.fieldBorder }}
                onValueChange={(enabled) => void feedbackAction.save(() => store.setFeedback(key, enabled), () => tap())}
              />
            </View>
          ))}
          {!!feedbackAction.error && <Type accessibilityRole="alert">{feedbackAction.error}</Type>}
        </View>
        <ReminderSettings />
        <View style={{ marginTop: 24 }}>
          <Type variant="eyebrow" color={colors.secondary}>{t('settings.vocabularyFiles')}</Type>
          <SettingRow
            title={t('portability.exportVocabulary')}
            detail={t('settings.saveOrShareYourWordsAndCollections')}
            onPress={() => router.push('/portability/export')}
          />
          <SettingRow
            title={t('portability.importVocabulary')}
            detail={t('settings.previewAndAddVocabularyFromAJson')}
            onPress={() => router.push('/portability/import')}
          />
        </View>
        <View style={{ marginTop: 24 }}>
          <Type variant="eyebrow" color={colors.secondary}>{t('settings.backupRestore')}</Type>
          <SettingRow
            title={t('backup.createBackup')}
            detail={t('settings.protectBothLanguagesStudyProgressAndPreferences')}
            onPress={() => router.push('/backup?mode=create')}
          />
          <SettingRow
            title={t('backup.restoreFromBackup')}
            detail={t('settings.replaceThisInstallationWithASavedBackup')}
            onPress={() => router.push('/backup?mode=restore')}
          />
        </View>
        <View style={{ marginTop: 24, gap: 8 }}>
          <Type variant="eyebrow" accessibilityRole="header" color={colors.secondary}>{t('settings.vocabularySources')}</Type>
          <Type variant="caption" color={colors.secondary}>{t('settings.finnishVocabularyDrawsOnDanielRadiceS')}</Type>
          <Type variant="caption" color={colors.secondary}>{t('settings.swedishVocabularyDrawsOnTheSwedishKelly')}</Type>
        </View>
      </ScrollView>
      {languageSheet.open && (
        <LanguageSheet
          onSelect={store.setLanguage}
          language={language}
          close={languageSheet.close}
        />
      )}
      {directionSheet.open && (
        <Sheet
          title={t('settings.defaultCardDirection')}
          description={t('settings.chooseWhichSideYouUsuallySeeFirst')}
          onClose={directionSheet.close}
        >
          <DirectionChoices
            language={language}
            value={direction}
            onSelect={(choice) =>
              void save(() => store.setDirection(language, choice), directionSheet.close)
            }
          />
          {!!error && <Type accessibilityRole="alert">{error}</Type>}
        </Sheet>
      )}
      {appearanceSheet.open && (
        <Sheet
          title={t('settings.appearance')}
          description={t('settings.followYourPhoneOrChooseATheme')}
          onClose={appearanceSheet.close}
        >
          <View accessibilityRole="radiogroup">
            {appearances.map((option) => (
              <Control
                key={option}
                disabled={saving}
                accessibilityRole="radio"
                accessibilityLabel={labels[option]}
                accessibilityState={{ checked: appearance === option }}
                onPress={() => void save(() => store.setAppearance(option), appearanceSheet.close)}
                style={{
                  minHeight: 54,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottomWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Type variant="label">{labels[option]}</Type>
                <Icon name={appearance === option ? 'selected' : 'unselected'} />
              </Control>
            ))}
          </View>
          {!!error && <Type accessibilityRole="alert">{error}</Type>}
        </Sheet>
      )}
    </SafeAreaView>
  );
}
