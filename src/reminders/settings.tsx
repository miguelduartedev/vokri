import { useLocale } from '../i18n/context';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useCalendars } from 'expo-localization';
import { useState, useSyncExternalStore } from 'react';
import { Linking, Platform, Switch, View } from 'react-native';
import { useHapticFeedback } from '../feedback/haptics';
import { usePreferences } from '../preferences/context';
import { defaultReminder } from '../preferences/store';
import { SettingRow, Sheet, usePreferenceAction } from '../ui/preferences';
import { Button, Type } from '../ui/primitives';
import { useTheme } from '../ui/theme';
import { reminders } from './service';

export function ReminderSettings() {
  const { t } = useLocale();
  const { state, store } = usePreferences();
  const status = useSyncExternalStore(reminders.subscribe, reminders.snapshot);
  const { colors, dark } = useTheme();
  const tap = useHapticFeedback();
  const action = usePreferenceAction();
  const [draft, setDraft] = useState<Date | null>(null);
  const [settingsError, setSettingsError] = useState(false);
  const { locale } = useLocale();
  const clock = useCalendars()[0]?.uses24hourClock;
  if (state.status !== 'ready') return null;
  const desired = state.preferences.dailyReminder ?? defaultReminder;
  const time = new Date(2024, 0, 15, desired.hour, desired.minute);
  const formatted = time.toLocaleTimeString(locale, {
    hour: 'numeric', minute: '2-digit', hourCycle: clock == null ? undefined : clock ? 'h23' : 'h12',
  });
  function saveTime(value: Date) {
    void action.save(() => store.setReminder({ hour: value.getHours(), minute: value.getMinutes() }), () => setDraft(null));
  }
  function editTime() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ mode: 'time', value: time, is24Hour: clock ?? undefined,
        onValueChange: (_, value) => saveTime(value) });
    } else setDraft(time);
  }
  return (
    <View style={{ marginTop: 24, gap: 8 }}>
      <Type variant="eyebrow" accessibilityRole="header" color={colors.secondary}>{t('reminder.reminders')}</Type>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60,
        paddingVertical: 9, borderBottomWidth: 1, borderColor: colors.border }}>
        <View style={{ flex: 1 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Type variant="label">{t('reminder.dailyReminder')}</Type>
          <Type variant="caption" color={colors.secondary}>{t('reminder.aSmallReminderToPractise')}</Type>
        </View>
        <Switch accessibilityLabel={t('reminder.dailyReminder')} accessibilityHint={t('reminder.aSmallReminderToPractise')}
          hitSlop={8} disabled={action.saving} value={desired.enabled}
          trackColor={{ true: colors.focus, false: colors.fieldBorder }}
          onValueChange={enabled => void action.save(async () => {
            await store.setReminder({ enabled });
            tap();
            if (enabled) await reminders.refresh({ ...desired, enabled }, true, locale);
          })} />
      </View>
      {desired.enabled && <SettingRow title={t('reminder.reminderTime')} detail={t('reminder.everyDayInYourLocalTime')}
        value={formatted} onPress={editTime} />}
      {desired.enabled && (status === 'scheduled' || status === 'quiet') &&
        <Type variant="caption" color={colors.secondary} accessibilityLiveRegion="polite">
          {status === 'quiet' ? `Your quiet daily reminder is scheduled for ${formatted}.` :
            `Your daily reminder is scheduled for ${formatted}.`}
        </Type>}
      {desired.enabled && status === 'denied' && <>
        <Type variant="caption">{t('reminder.notificationsAreDisabledForVokriYouCan')}</Type>
        <Button variant="secondary" label={t('reminder.openDeviceSettings')} onPress={() => {
          void Linking.openSettings().catch(() => setSettingsError(true));
        }} />
        {settingsError && <Type accessibilityRole="alert">{t('reminder.openYourDeviceSettingsAndChooseNotifications')}</Type>}
      </>}
      {desired.enabled && status === 'unrequested' && <>
        <Type variant="caption">{t('reminder.allowNotificationsOnThisDeviceToReceive')}</Type>
        <Button variant="secondary" label={t('reminder.allowDailyReminder')} onPress={() => void reminders.refresh(desired, true, locale)} />
      </>}
      {status === 'failed' && <>
        <Type variant="caption" accessibilityLiveRegion="polite">{desired.enabled ?
          t('reminder.vokriCouldNotConfirmTheDailyReminder') : t('reminder.vokriCouldNotConfirmThatRemindersAre')}</Type>
        <Button variant="secondary" label={t('reminder.retryReminder')} onPress={() => void reminders.refresh(desired, false, locale)} />
      </>}
      {!!action.error && <Type accessibilityRole="alert">{action.error}</Type>}
      {draft && <Sheet title={t('reminder.reminderTime')} description={t('reminder.chooseATimeForYourDailyReminder')} onClose={() => setDraft(null)}>
        <DateTimePicker accessibilityLabel={t('reminder.reminderTime')} mode="time" display="spinner" value={draft}
          locale={locale} themeVariant={dark ? 'dark' : 'light'} textColor={colors.ink} onValueChange={(_, date) => setDraft(date)} />
        {!!action.error && <Type accessibilityRole="alert">{action.error}</Type>}
        <Button label={t('reminder.saveTime')} disabled={action.saving} onPress={() => saveTime(draft)} />
      </Sheet>}
    </View>
  );
}
