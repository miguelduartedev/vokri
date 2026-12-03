import { View } from 'react-native';
import { usePreferences } from '../preferences/context';
import { SettingRow, Sheet, usePreferenceAction, useSheetTrigger } from '../ui/preferences';
import { Control, Icon, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';
import { useLocale } from './context';
import { appLocales, localeNames, translationLanguages } from './locale';

export function LanguageSettings() {
  const { t, counterpart } = useLocale();
  const { state, store } = usePreferences();
  const appSheet = useSheetTrigger();
  const translationSheet = useSheetTrigger();
  const { colors } = useTheme();
  const { saving, error, save } = usePreferenceAction();
  if (state.status !== 'ready') return null;
  const { appLocale = 'en', translationLanguage = 'automatic', activeLearningLanguage } = state.preferences;
  const effective = t(translationLanguage === 'automatic' ? 'settings.effectiveAutomatic' : 'settings.effectiveExplicit',
    { language: localeNames[counterpart] });
  const appTitle = t('settings.appLanguage');
  const counterpartTitle = t('settings.translationLanguage');
  const options = appSheet.open ? appLocales : translationLanguages;
  const active = appSheet.open ? appLocale : translationLanguage;
  const dismiss = appSheet.open ? appSheet.close : translationSheet.close;
  return (
    <View style={{ marginTop: 24 }}>
      <Type variant="eyebrow" accessibilityRole="header" color={colors.secondary}>{t('settings.languages').toUpperCase()}</Type>
      <SettingRow title={appTitle} detail={t('settings.appLanguageHelp')} value={localeNames[appLocale]}
        trigger={appSheet.trigger} onPress={appSheet.show} />
      <SettingRow title={counterpartTitle} detail={effective}
        value={translationLanguage === 'automatic' ? t('settings.automatic') : localeNames[translationLanguage]}
        trigger={translationSheet.trigger} onPress={translationSheet.show} />
      <Type variant="caption" color={colors.secondary}>{t('settings.counterpartAvailability')}</Type>
      {translationLanguage === activeLearningLanguage && (
        <Type variant="caption" color={colors.secondary}>{t('settings.sameLanguageCounterpart')}</Type>
      )}
      {(appSheet.open || translationSheet.open) && (
        <Sheet title={appSheet.open ? appTitle : counterpartTitle}
          description={t(appSheet.open ? 'settings.appLanguageHelp' : 'settings.translationLanguageHelp')}
          onClose={dismiss}>
          <View accessibilityRole="radiogroup">
            {options.map((option) => (
              <Control key={option} disabled={saving} accessibilityRole="radio"
                accessibilityState={{ checked: active === option }}
                accessibilityLanguage={option === 'automatic' ? undefined : option}
                accessibilityLabel={option === 'automatic' ? t('settings.automatic') : localeNames[option]}
                onPress={() => void save(() => appSheet.open && option !== 'automatic'
                  ? store.setAppLocale(option) : store.setTranslationLanguage(option), dismiss)}
                style={{
                  flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                  minHeight: 54, gap: 12, borderBottomWidth: 1, borderColor: colors.border,
                }}>
                <Type variant="label">{option === 'automatic' ? t('settings.automatic') : localeNames[option]}</Type>
                <Icon name={active === option ? 'selected' : 'unselected'} />
              </Control>
            ))}
          </View>
          {!!error && <Type accessibilityRole="alert">{error}</Type>}
        </Sheet>
      )}
    </View>
  );
}
