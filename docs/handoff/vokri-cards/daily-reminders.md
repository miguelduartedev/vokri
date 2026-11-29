# Daily study reminders

Settings → Reminders controls one daily notification for both learning languages. It starts off, with 19:00 selected. Turning it off preserves the chosen hour and minute. The native time picker and displayed time use the device clock preferences. A tap on the notification opens Today, where an unfinished study session can be resumed.

## Delivery

The app submits one recurring DAILY trigger to the operating system. On iOS, Expo creates a repeating `UNCalendarNotificationTrigger` with an hour and minute and no fixed time zone. This follows the local clock. The operating system determines how to match a skipped or repeated wall time during a clock change. A pending trigger can be delivered with the app closed, the Mac disconnected and the phone offline. Focus, Scheduled Summary, sound settings and the device being powered off can affect presentation. There is no catch-up queue. [Apple local notification scheduling](https://developer.apple.com/documentation/usernotifications/scheduling-a-notification-locally-from-your-app)

On Android, Expo schedules the next local calendar occurrence with AlarmManager and rearms it after delivery, boot and package replacement. The app uses a normal notification channel and requests no exact-alarm access. Delivery can be deferred. An alarm already armed during a time-zone change can follow its previous deadline until Vokri next opens or the alarm fires. Foreground reconciliation replaces a request carrying an earlier time zone. An Android system force-stop prevents delivery until the app is reopened. On Android 14 it clears AlarmManager while Expo retains its request record. The first authorized reconciliation in each new Android process rearms the stable ID. Subsequent foreground checks reuse the matching schedule. In-app sound and haptic switches control study interactions independently of system notification preferences. [Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)

## Ownership and recovery

The stable request identifier and content tag are `vokri.daily-study`. The service serializes changes, checks the actual recurring trigger and repairs extra owned requests. Updating the same identifier replaces its pending schedule. Disabling reminders or losing authorization cancels owned requests. A scheduled confirmation requires native readback. If an operation fails, Settings shows a retry action and retains the desired preference.

The normal runtime reconciles after preferences, learner storage and startup recovery open, after preference changes and when the app becomes active. Finalized restore and rollback also reconcile the recovered record while the result panel is visible. Only an explicit enabling or permission action can request permission. A restored enabled preference with no authorization offers that action. System Settings handles denial, and iOS provisional authorization supports quiet delivery.

Foreground study reminders suppress banners, list entries, badges and sounds. Once protected navigation is ready, the handler listens for taps and reads the retained cold-start response. It clears the consumed response and recognizes repeated callbacks for that occurrence. Navigation opens Today without changing the selected language or writing to the study store.

## Native signing and data

The SDK 58 notifications plugin accepts `enableRemoteNotifications: false`. The Release verifier checks the generated entitlements and background modes. The Personal Team installer independently checks the signed entitlements. The Android notifications library includes remote messaging code in its distribution. Vokri supplies no Firebase project, push token, remote registration call or notification server.

The optional preference v1 field `dailyReminder` contains `enabled`, `hour` (0–23) and `minute` (0–59). Legacy records use the effective defaults. New full backups carry explicit choices and omit native permission state, scheduled requests and channel identifiers. Older strict backup readers reject files containing the new field. Use build 7 or later for those files. SQLite stays at v4.

## Verification

The merged baseline had 177 passing checks across Jest, the vocabulary pipeline and the personal-device installer. The reminder branch has 187 (166 Jest, 14 pipeline and 7 installer). Tests include a cold tap held during preference hydration, a warm tap with a revealed flashcard, duplicate native responses, channel denial, quiet permission, a failed write or cancellation, both native trigger shapes and reconciliation at the finalized recovery panel. SDK dependency checks and Expo Doctor passed all 20 Doctor checks. Both platforms exported production Hermes bundles.

Android API 34 emulator checks used the SDK 58 Expo client. The native Settings switch, 12-hour clock, time picker, dark appearance and a narrow screen at 130% font size were exercised. This client rejected its native notification channel calls. The UI retained the desired time and offered Retry. The separately built standalone ARM64 Release on this emulator granted notification permission, confirmed a native daily schedule at 19:00, changed to 08:00 with the native picker, persisted that choice across restart and cancelled it. Android AlarmManager showed exactly one RTC wakeup, zero during an Android system force-stop, exactly one at the original wall-clock deadline after relaunch, and zero after disabling the reminder. The merged manifest contains boot and notification permissions and requests no exact-alarm access. An Android timed delivery has not been observed.

[Scheduled on standalone Android](screenshots/reminders/android-scheduled.png) · [Disabled reminder](screenshots/reminders/disabled.png) · [Dark appearance and large text](screenshots/reminders/dark-large-text.png) · [Native time picker](screenshots/reminders/time-picker.png)

On the iPhone 14 Pro, Xcode installed standalone ARM64 Release 0.1.0 build 7 over build 6 via Wi-Fi using the existing free Personal Team. IPA verification checked Hermes, 4,000 vocabulary IDs, bundled assets, native pods, generated entitlements and background modes. The installer verified the signed entitlement allowlist, app identity, provisioning profile and device acknowledgement. After a cold launch, all eight learner-table fingerprints and the preference file matched the immediate pre-update inventory, including 70 ratings. The weekly renewal receipt pins the same SHA-256 as the verified installed Release. The real iPhone Settings screen showed the reminder disabled.

[Settings on iPhone 14 Pro](screenshots/reminders/iphone-settings.png)

The iPhone owner confirmed that enabling the switch and granting permission delivered the scheduled reminder from the Home Screen and that tapping opened Today. They repeated the journey with the app force-closed, Wi-Fi off and Airplane Mode on. They reported the language-switch, toggle and system-permission sequence worked and chose **enabled at 19:00** for daily use. The final time is owner-confirmed. The physical test used the recurring reminder with the time picker. Long-term delivery across travel, DST and reboot was not physically exercised.
