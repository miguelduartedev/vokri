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

const feedbackSettings = [
  { key: 'hapticFeedback', title: 'Haptic feedback', detail: 'Feel subtle taps on controls throughout Vokri.' },
  { key: 'soundEffects', title: 'Sound effects', detail: 'Play gentle sounds for ratings and completed sessions.' },
] as const;

const labels: Record<AppearancePreference, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};
export default function Settings() {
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
  const { name, nativeName } = languages[language];
  const direction = state.preferences.directions?.[language] ?? 'recognition';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: layout.margin, paddingBottom: 30 }}>
        <Control
          accessibilityLabel="Back"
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
          <Type variant="label">Settings</Type>
        </Control>
        <Type variant="eyebrow" color={colors.secondary} style={{ marginTop: 12 }}>
          YOUR FLASHCARDS
        </Type>
        <Type variant="display" accessibilityRole="header" style={{ marginTop: 5 }}>
          Settings.
        </Type>
        <View style={{ marginTop: 26 }}>
          <Type
            variant="eyebrow"
            color={colors.secondary}
            style={{ borderBottomWidth: 1, borderColor: colors.border, paddingBottom: 8 }}
          >
            PREFERENCES
          </Type>
          <SettingRow
            trigger={languageSheet.trigger}
            title="Learning language"
            detail={name + ' · ' + nativeName}
            onPress={languageSheet.show}
          />
          <SettingRow
            title="Default card direction"
            detail="Used in new flashcard sessions."
            value={directionLabel(language, direction)}
            trigger={directionSheet.trigger}
            onPress={directionSheet.show}
          />
          <SettingRow
            trigger={appearanceSheet.trigger}
            title="Appearance"
            detail="Follow your phone or choose a theme."
            value={labels[appearance]}
            onPress={appearanceSheet.show}
          />
        </View>
        <View style={{ marginTop: 24 }}>
          <Type variant="eyebrow" accessibilityRole="header" color={colors.secondary}>
            LEARNING GOALS
          </Type>
          <SettingRow
            title="Daily learning goal"
            detail="Per language"
            value={goal ? goal + ' min' : 'Off'}
            onPress={() => router.push('/daily-goal')}
          />
        </View>
        <View style={{ marginTop: 24 }}>
          <Type variant="eyebrow" accessibilityRole="header" color={colors.secondary}>
            STUDY EXPERIENCE
          </Type>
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
          <Type variant="eyebrow" color={colors.secondary}>
            VOCABULARY FILES
          </Type>
          <SettingRow
            title="Export vocabulary"
            detail="Save or share your words and collections."
            onPress={() => router.push('/portability/export')}
          />
          <SettingRow
            title="Import vocabulary"
            detail="Preview and add vocabulary from a JSON file."
            onPress={() => router.push('/portability/import')}
          />
        </View>
        <View style={{ marginTop: 24 }}>
          <Type variant="eyebrow" color={colors.secondary}>
            BACKUP &amp; RESTORE
          </Type>
          <SettingRow
            title="Create backup"
            detail="Protect both languages, study progress and preferences."
            onPress={() => router.push('/backup?mode=create')}
          />
          <SettingRow
            title="Restore from backup"
            detail="Replace this installation with a saved backup."
            onPress={() => router.push('/backup?mode=restore')}
          />
        </View>
        <View style={{ marginTop: 24, gap: 8 }}>
          <Type variant="eyebrow" accessibilityRole="header" color={colors.secondary}>
            VOCABULARY SOURCES
          </Type>
          <Type variant="caption" color={colors.secondary}>
            Finnish vocabulary draws on Daniel Radice’s Yle Uutisten taajuussanakirja, based on Yle
            news and Kotus headwords.
          </Type>
          <Type variant="caption" color={colors.secondary}>
            Swedish vocabulary draws on the Swedish Kelly List by Elena Volodina and Sofie Johansson
            Kokkinakis, Språkbanken Text, University of Gothenburg.
          </Type>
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
          title="Default card direction"
          description="Choose which side you usually see first."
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
          title="Appearance"
          description="Follow your phone or choose a theme."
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
