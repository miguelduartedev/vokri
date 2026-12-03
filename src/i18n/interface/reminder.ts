import type { Translations } from '../messages';

export const reminder = {
  'reminder.aSmallReminderToPractise': ["A small reminder to practise.","En liten påminnelse om att öva.","Pieni muistutus harjoittelusta."],
  'reminder.allowDailyReminder': ["Allow daily reminder","Tillåt daglig påminnelse","Salli päivittäinen muistutus"],
  'reminder.allowNotificationsOnThisDeviceToReceive': ["Allow notifications on this device to receive your reminder.","Tillåt aviseringar på enheten för att få påminnelsen.","Salli laitteen ilmoitukset, jotta saat muistutuksen."],
  'reminder.chooseATimeForYourDailyReminder': ["Choose a time for your daily reminder.","Välj tid för den dagliga påminnelsen.","Valitse päivittäisen muistutuksen aika."],
  'reminder.dailyReminder': ["Daily reminder","Daglig påminnelse","Päivittäinen muistutus"],
  'reminder.everyDayInYourLocalTime': ["Every day, in your local time.","Varje dag, lokal tid.","Päivittäin paikallista aikaa."],
  'reminder.notificationsAreDisabledForVokriYouCan': ["Notifications are disabled for Vokri. You can enable them in your device settings.","Aviseringar för Vokri är avstängda. Du kan slå på dem i enhetens inställningar.","Vokrin ilmoitukset on poistettu käytöstä. Voit ottaa ne käyttöön laitteen asetuksista."],
  'reminder.openDeviceSettings': ["Open device settings","Öppna enhetens inställningar","Avaa laitteen asetukset"],
  'reminder.openYourDeviceSettingsAndChooseNotifications': ["Open your device Settings and choose Notifications for Vokri Cards.","Öppna enhetens inställningar och välj Vokris aviseringar.","Avaa laitteen asetukset ja valitse Vokrin ilmoitukset."],
  'reminder.reminderTime': ["Reminder time","Tid för påminnelse","Muistutusaika"],
  'reminder.reminders': ["REMINDERS","PÅMINNELSER","MUISTUTUKSET"],
  'reminder.retryReminder': ["Retry reminder","Försök ställa in påminnelsen igen","Yritä asettaa muistutus uudelleen"],
  'reminder.saveTime': ["Save time","Spara tiden","Tallenna aika"],
  'reminder.vokriCouldNotConfirmThatRemindersAre': ["Vokri could not confirm that reminders are off.","Vokri kunde inte kontrollera att påminnelserna är avstängda.","Vokri ei voinut varmistaa, että muistutukset ovat pois käytöstä."],
  'reminder.vokriCouldNotConfirmTheDailyReminder': ["Vokri could not confirm the daily reminder.","Vokri kunde inte bekräfta den dagliga påminnelsen.","Vokri ei voinut vahvistaa päivittäistä muistutusta."],
} as const satisfies Record<string, Translations>;
