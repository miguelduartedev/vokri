# Vokri Cards on a personal iPhone

The weekly command is `~/Desktop/renew-vokri.sh`. Run it with the Mac online and the paired iPhone unlocked and reachable on Wi-Fi or USB. It signs the installed Release payload again through Xcode and prints both provisioning expiration dates. The app itself runs offline.

## First installation

1. Install full Xcode with iPhoneOS platform support. The release was tested with Xcode 27.2. Open Xcode, finish first-launch setup, and sign in under **Settings → Accounts**. Select your free Personal Team. The command uses Xcode's existing session and macOS Keychain.
2. Connect the iPhone by USB, unlock it, trust the Mac, and confirm it appears under **Available** in Xcode Device Hub. Enable **Settings → Privacy & Security → Developer Mode** if prompted, restart and confirm. [Apple device setup](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices)
3. In a checkout with the Node version from `.nvmrc`, the npm version from `package.json` and CocoaPods, run the following command. It builds the Git-visible working tree, including local edits, in temporary storage. Review the changes you intend to install first.

   ```sh
   ./scripts/build-ios-ipa.sh
   ```

   This creates `~/Desktop/Vokri.ipa`. Before publishing, the build extracts the archive and checks the ARM64 iPhoneOS executable and frameworks, Hermes bytecode, both catalogues, bundled fonts, icons and offline native dependencies. Keep the SHA-256 printed at the end.
4. Install with the printed digest and your Personal Team ID. If the generated VokriCards target already has your Personal Team selected under **Signing & Capabilities**, you can omit `--team`. If several iPhones are paired, add `--device` with the intended phone's identifier from Xcode. Keep identifiers local.

   ```sh
   ./scripts/ios-device/device_release.py install ~/Desktop/Vokri.ipa <verified-sha256> --team <team-id>
   ./scripts/ios-device/install-launcher.sh
   ```

   Replace the angle-bracket placeholders with the actual values. Initial setup expects an iPhone without Vokri installed and without an earlier receipt. If it finds an existing installation, preserve it and its external backup while reconciling the identity.
5. If macOS asks for Keychain authorization, approve the Apple signing tool for your Apple Development key in the macOS dialog. On the iPhone, trust your own developer under **Settings → General → VPN & Device Management** if prompted. Keep internet access for initial trust. Open **Vokri Cards** from the Home Screen.

## Weekly renewal

```sh
~/Desktop/renew-vokri.sh
```

Try around day six. Apple issues free Personal Team profiles with a seven-day lifetime measured from issuance. The new period starts when Apple issues the profile, so an early renewal adds only the difference between the two deadlines. The exact UTC timestamp printed by the command determines the deadline. The paired device and a Mac able to reach Apple's provisioning service are needed for renewal. [Apple Personal Team limits](https://developer.apple.com/help/account/basics/about-your-developer-account/)

The command reads the previous expiry from the signed product's recorded installation receipt. It checks the phone, installed version/build and bundle URL, and verifies the cached IPA's SHA-256. A small Release-only Xcode target stages that exact executable, Hermes bundle, resources and native frameworks for automatic development signing. Xcode supplies the profile and signing identity. The stage signs the nested frameworks and Xcode signs the outer application. No npm, Metro, Pods or native source compilation runs during renewal.

To request a fresh profile, the tool temporarily sets aside the exact Vokri-specific cached profile used for the verified installation. If signing fails, it restores the previous cached file. A later invocation recovers a move interrupted by process termination. After a verified replacement it can retain one superseded profile privately outside Xcode's active cache. Other applications' profiles and signing certificates stay in place. Apple documents requesting a new automatically managed profile by clearing a satisfying cached profile and performing another build. The service determines the actual expiration. [Apple profile management](https://developer.apple.com/help/account/provisioning-profiles/edit-download-or-delete-profiles/)

Before installing, the tool verifies the signature, development entitlements, device eligibility, team, exact application identifier and expiry. Renewal installs only when the profile extends the last acknowledged deadline. It pairs Apple's successful installation result with a device readback of the installed app before recording the new deadline. The supported device query exposes the installation identity, version and bundle URL. The expiration is read from the embedded profile of the exact signed product sent to the device.

| Exit | Meaning and action |
| --- | --- |
| 0 | The requested operation completed. A renewal extended the verified expiry. |
| 3 | Apple provided the same or an earlier expiration. The current installation remains in place. Retry closer to expiry. |
| 1 | A device, identity, cache, authentication or signing check failed. Follow the terminal message. |
| 2 | Check the command arguments. |

After expiry, leave Vokri installed. Connect the phone and rerun the same renewal command with internet access. If Xcode asks you to reauthenticate, do that in Xcode. If iOS requests developer trust again, use the trust step above. Installing over the same identity retains its app data. The app may be unable to launch during the gap.

## Update to a new Release

Increment `expo.ios.buildNumber` in `app.json` for each new iPhone build, review the working tree and run its regression checks. From the intended checkout run:

```sh
./scripts/update-ios-device.sh
```

This explicitly builds and verifies a new standalone IPA, then signs it and installs in place. It checks for a higher build number and verifies the same device, team and application identifier. To install an already built and verified update, use `./scripts/ios-device/device_release.py update ~/Desktop/Vokri.ipa <verified-sha256>`. The cached renewal payload advances only after installation is acknowledged. Rerun `./scripts/ios-device/install-launcher.sh` after pulling changes to the Mac-side signing tools.

## Connectivity and local records

- **Wi-Fi.** Keep the Mac and unlocked phone on the same Wi-Fi, with local IPv6 connectivity. Device Hub should show the phone as Available. The script prints `localNetwork` for the verified wireless path. An isolated guest network may prevent discovery. Plug in USB, trust the Mac and rerun the same command to use the wired path. [Apple Device Hub pairing](https://developer.apple.com/documentation/xcode/managing-your-simulated-and-physical-devices-in-device-hub)
- **Identity.** Use the same Apple Account, Personal Team, and bundle ID `com.miguelduartedev.vokri.cards`. The app identifier prefix must also remain the same. A replacement Apple Development certificate from the same team can work if Xcode provides a matching valid profile. Signing errors are available in the private `last-sign.log`.
- **Receipts.** Keep `~/Library/Application Support/Vokri Cards/Personal Device/` on the Mac. It contains the pinned IPAs, installation receipt and standalone renewal tools. The Desktop launcher survives moving the checkout. If you lose the cache, restore it from your Mac backup. If a device readback is ambiguous, keep the installation and receipts and resolve the mismatch before installing. An in-place installation performed separately in Xcode can invalidate the recorded bundle URL.
- **Learner backup.** Periodically use **Settings → Backup & Restore** to create a full `.vokribackup`. Share it to Files outside Vokri's private storage and verify it is available there. It includes private notes and is unencrypted. Vocabulary JSON carries vocabulary and collections. A full backup also carries learning history, schedules, unfinished sessions and preferences. Keep an external full backup before a major update, device migration or deletion. Deleting Vokri removes its private on-device data. [Apple update and data testing](https://developer.apple.com/library/archive/technotes/tn2285/)

## Daily reminders

Build 7 adds a native time picker and local notifications. Install this Release in place using the update workflow above. The verified installation receipt pins it for subsequent `~/Desktop/renew-vokri.sh` runs. The existing Personal Team identity is sufficient. Enable delivery from **Settings → Reminders** in Vokri. [Daily reminder behaviour](daily-reminders.md)

## Verification

For the host-side guard tests, run `python3 -B -m unittest discover -s scripts/ios-device`. Physical acceptance covers a Home Screen cold launch with airplane mode on and Wi-Fi off, vocabulary in each language, a recorded rating surviving a restart, a wireless update, a genuine increase in provisioning expiration, and import/export and full-backup file selection. Exercise destructive restoration with a disposable inventory.

On 29 November 2026, Xcode 27.2 installed Release 0.1.0 build 1 by USB on an iPhone 14 Pro running iOS 27.2.1. Build 2 installed over Wi-Fi with the same app and team identity. Two early renewals of build 2 moved the profile expiry on 6 December from 12:51:18 UTC to 13:02:32 UTC, then to 13:02:34 UTC. All three in-place installations retained the learner rows and preferences checked before each installation. Both versions cold-launched. The phone owner verified Swedish study and progress across an airplane-mode restart, Finnish Discover, saving both export formats to Files, opening both import previews and cancelling. Physical restoration over the learner database and renewal after actual expiry were outside these checks.

The [catalogue source audit](../../architecture/vocabulary-engine-validation.md) and bundled font notices continue to apply to this private installation.
