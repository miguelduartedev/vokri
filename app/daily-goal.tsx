import { useLocale } from '@/i18n/context';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { languageIds } from '@/domain/languages';
import { useLearning } from '@/learning/provider';
import { localDay, parseGoal } from '@/learning/time/calendar';
import { useDailyGoal } from '@/learning/time/Today';
import { Button, Control, Icon, Type } from '@/ui/primitives';
import { useTheme } from '@/ui/theme';

const presets = [5, 10, 15, 20, 30, 45, 60] as const;
export default function DailyGoal() {
  const { t, languageName } = useLocale();
  const store = useLearning(),
    saved = useDailyGoal();
  const [minutes, setMinutes] = useState(saved ?? 20);
  const [custom, setCustom] = useState(false),
    [raw, setRaw] = useState('');
  const [error, setError] = useState('');
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { width, fontScale } = useWindowDimensions();
  const { colors, fonts } = useTheme();
  const valid = parseGoal(raw);
  const exit = useCallback(() => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  }, []);
  const cancel = useCallback(() => {
    if (custom) {
      Keyboard.dismiss();
      setCustom(false);
      setError('');
    } else exit();
    return true;
  }, [custom, exit]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', cancel);
      return () => sub.remove();
    }, [cancel]),
  );
  function save(value: number | null) {
    try {
      store.time.setGoal(localDay(new Date(store.now())), value);
      exit();
    } catch {
      setError(t('time.yourGoalCouldNotBeSavedTry'));
    }
  }
  function acceptCustom() {
    if (valid === null) {
      setError(t('time.enterAWholeNumberFrom1To'));
      input.current?.focus();
      return;
    }
    setMinutes(valid);
    setCustom(false);
    setError('');
    Keyboard.dismiss();
  }
  const columns = width / fontScale < 330 ? 2 : 4;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 36, gap: 24 }}
        >
          <Control
            onPress={cancel}
            accessibilityLabel={custom ? t('time.backToDailyLearningGoal') : t('myWords.cancel')}
            style={{
              alignSelf: 'flex-start',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              minHeight: 58,
              paddingHorizontal: 8,
            }}
          >
            <Icon name="back" tint={colors.ink} />
            <Type>{custom ? t('time.dailyLearningGoal') : t('myWords.cancel')}</Type>
          </Control>
          <View style={{ gap: 12 }}>
            <Type variant="display" accessibilityRole="header">
              {custom ? t('time.customDuration') : t('time.dailyLearningGoal2')}
            </Type>
            <Type color={colors.secondary}>
              {custom
                ? t('time.enterTheTimeYouWantToSpend')
                : t('time.chooseADailyStudyTimeForEach')}
            </Type>
          </View>
          {custom ? (
            <>
              <View style={{ gap: 8 }}>
                <Type variant="label">{t('time.minutesPerLanguage')}</Type>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    minHeight: 56,
                    paddingHorizontal: 14,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.fieldBorder,
                    backgroundColor: colors.surface,
                  }}
                >
                  <TextInput
                    ref={input}
                    autoFocus
                    selectTextOnFocus
                    keyboardType="number-pad"
                    returnKeyType="done"
                    onSubmitEditing={acceptCustom}
                    accessibilityLabel={t('time.minutesPerLanguage')}
                    accessibilityHint={error || t('time.1180WholeMinutesPerLanguage')}
                    value={raw}
                    onChangeText={(value) => {
                      setRaw(value);
                      setError('');
                    }}
                    style={{
                      flex: 1,
                      minHeight: 52,
                      color: colors.ink,
                      fontSize: 22,
                      fontFamily: fonts ? 'Inter' : undefined,
                    }}
                  />
                  <Type color={colors.secondary}>{t('time.min')}</Type>
                </View>
                <Type variant="caption" color={colors.secondary}>{t('time.1180WholeMinutesPerLanguage')}</Type>
                {!!error && (
                  <Type accessibilityRole="alert" accessibilityLiveRegion="polite">
                    {error}
                  </Type>
                )}
              </View>
              {valid !== null && (
                <Type color={colors.secondary}>
                  {valid} {valid === 1 ? 'minute' : 'minutes'}{" " + t('time.ofFinnishAnd') + " "}{valid}{' '}
                  {valid === 1 ? 'minute' : 'minutes'}{" " + t('time.ofSwedishEachDay')}</Type>
              )}
              <Button label={t('time.useDuration')} onPress={acceptCustom} />
            </>
          ) : (
            <>
              <View style={{ gap: 10 }}>
                <Type variant="label">{t('time.minutesPerLanguage')}</Type>
                <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
                  {Array.from({ length: 8 / columns }, (_, row) => (
                    <View key={row} style={{ flexDirection: 'row', gap: 8 }}>
                      {([...presets, 'Custom'] as const)
                        .slice(row * columns, (row + 1) * columns)
                        .map((value) => {
                          const selected =
                            value === 'Custom'
                              ? !presets.some((p) => p === minutes)
                              : minutes === value;
                          return (
                            <Control
                              key={value}
                              accessibilityRole="radio"
                              accessibilityState={{ checked: selected }}
                              accessibilityLabel={
                                value === 'Custom' ? t('time.customDuration2') : t('time.minutesSpoken', { count: value })
                              }
                              onPress={() => {
                                setError('');
                                if (value === 'Custom') {
                                  setRaw(String(minutes));
                                  setCustom(true);
                                } else setMinutes(value);
                              }}
                              style={{
                                flex: 1,
                                alignItems: 'center',
                                paddingVertical: 10,
                                minHeight: 48,
                                borderWidth: 1,
                                borderRadius: 10,
                                borderColor: selected ? colors.action : colors.border,
                                backgroundColor: selected ? colors.action : colors.surface,
                              }}
                            >
                              <Type variant="label" color={selected ? colors.onAction : colors.ink}>
                                {value}
                              </Type>
                            </Control>
                          );
                        })}
                    </View>
                  ))}
                </View>
              </View>
              <View style={{ gap: 8 }}>
                <View
                  style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border }}
                >
                  {languageIds.map((id) => (
                    <View
                      key={id}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        paddingVertical: 12,
                        gap: 8,
                      }}
                    >
                      <Type>{languageName(id)}</Type>
                      <Type>{minutes}{" " + t('time.min')}</Type>
                    </View>
                  ))}
                </View>
                <Type variant="caption" color={colors.secondary}>{t('time.timeIsEstimatedWhileYouReActively')}</Type>
              </View>
              {!!error && <Type accessibilityRole="alert">{error}</Type>}
              <Button label={t('time.saveGoal')} onPress={() => save(minutes)} />
              {saved !== null && (
                <Control onPress={() => save(null)} style={{ alignItems: 'center' }}>
                  <Type variant="label">{t('time.turnOffDailyGoal')}</Type>
                </Control>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
