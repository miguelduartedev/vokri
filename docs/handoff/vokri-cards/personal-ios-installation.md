# Install Vokri Cards on a personal iPhone

Use a **Release IPA for a physical iPhone**, built locally and signed by Sideloadly with your free Apple Account. The unsigned IPA is an input to Sideloadly. Apple provisioning is still required for installation and launch.

## Build or update the IPA

1. On the Mac, install full Xcode 26.4 or newer with the iOS platform. Open Xcode once and finish first-launch setup and licence acceptance. A simulator runtime is optional. If Command Line Tools is selected, run `sudo xcode-select --switch /Applications/Xcode.app/Contents/Developer`. Check `xcodebuild -version` and `xcrun --sdk iphoneos --show-sdk-path`. [Expo SDK requirements](https://docs.expo.dev/versions/latest/)
2. Use the Node version in `.nvmrc`, npm 11.19.1 and CocoaPods (`brew install cocoapods`). Allow enough free space for dependencies, Pods and Xcode intermediates. Dependency installation may need internet access. Signing takes place separately after the build.
3. From the checkout containing your current Vokri code, run:

   ```sh
   ./scripts/build-ios-ipa.sh
   ```

The script copies the current Git-visible sources into a temporary build directory, including local edits. It installs the locked npm dependencies, generates a fresh Expo iOS project, installs Pods and archives the Release scheme for ARM64 iPhoneOS. It packages the application under `Payload/VokriCards.app`, extracts and verifies the resulting IPA, and then replaces `~/Desktop/Vokri.ipa`. A failed build leaves the previous Desktop file intact. The printed SHA-256 identifies the new file. The generated workspace, archive and signing material do not belong in Git.

The first configured identity is **Vokri Cards**, `com.miguelduartedev.vokri.cards`, version `0.1.0`, build `1`. The icon reuses the My Words bookmark. Increment `expo.ios.buildNumber` in `app.json` when you want to distinguish a new build. Keep the bundle ID stable. The Release delegate loads the embedded Hermes bundle. Both language catalogues are compiled from JSON into that bundle. SQLite stores the learner’s changing data on the phone.

## Install with Sideloadly

1. Unlock the iPhone 14 Pro, connect it to the Mac via USB, and trust the Mac when prompted. Open Sideloadly, select the iPhone and drag in `~/Desktop/Vokri.ipa`.
2. Choose Apple ID sideload, using your own free Apple Account in Sideloadly. Keep the original app name, icon and identifier where provisioning allows. Leave optional injection, duplicate installation, file sharing and entitlement changes off. If Sideloadly chooses a unique bundle ID for your team, record the **effective installed bundle ID** and use the same setting for every build.
3. Start the installation. Complete any Apple authentication yourself. If prompted by iOS, trust the developer under **Settings → General → VPN & Device Management**. Enable **Settings → Privacy & Security → Developer Mode** if required, restart the phone and confirm. Complete initial signing and trust with network access. [Sideloadly installation](https://sideloadly.io/) · [Apple Developer Mode](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device)
4. Open **Vokri Cards** from the Home Screen once. Disconnect the cable, stop Metro if running, enable airplane mode with Wi-Fi off, force-close Vokri Cards and open it again. A successful cold launch here verifies the standalone runtime.

## Refresh, update and protect progress

Free provisioning expires after **seven days**. Refresh before expiry. For manual refresh, install over the existing copy using the same Apple Account, team and effective bundle ID. Sideloadly also offers automatic refresh while its daemon can reach the paired phone. For Wi-Fi refresh, first pair over USB and enable showing the device on Wi-Fi in Finder. The Mac is needed for refresh, even though everyday study runs on the phone. If signing expires, renew over the installed app. [Apple Personal Team limits](https://developer.apple.com/help/account/basics/about-your-developer-account) · [Sideloadly refresh and pairing](https://sideloadly.io/)

Before updating, renewing, or switching installation methods:

1. In **Settings → Backup & Restore**, create a complete `.vokribackup`. Use **Share backup → Save to Files**, choose a location outside Vokri’s private storage, and locate the saved file in Files. These backups contain personal notes and are unencrypted. Vocabulary JSON carries vocabulary and collections only.
2. For a new build, run the build command again. Install over the existing app, keeping the signing identity and effective bundle ID consistent. Compatible in-place updates normally preserve durable Documents and Library data. Uninstalling removes the app’s private data. If iOS refuses the update, keep the existing installation and the external backup while resolving the identity mismatch. [Apple update testing](https://developer.apple.com/library/archive/technotes/tn2285/)
3. Reopen and verify language, appearance, due dates, personal words, collections and the unfinished card. For a separate installation, including a move from Expo Go, explicitly restore the external full backup using the preview and replacement confirmation.

## Physical-device acceptance

Use disposable learner data for the first run. Record the iOS version, app build and effective bundle ID locally.

- Cold-launch in airplane mode. Enrol and rate a Finnish word and a Swedish word. Check independent schedules, preferences and a revealed but unfinished card across force-close and relaunch.
- Capture a Finnish phrase and a Swedish noun with its article. Add them to collections, enrol a member and study it.
- Save a vocabulary JSON file using the iOS share sheet. Find it in Files, cancel a picker once and reimport twice. Verify the preview and duplicate handling.
- Save a full external backup, verify its preview, make a recognizable change to the disposable inventory, then restore. Compare both languages, review dates and the frozen card after relaunch.
- Install a second build over the first with the same signing settings. Inspect the existing learner state **before** doing any restore. Also confirm it survives a provisioning refresh.
- Check keyboard access, native sheets, Dynamic Island and home-indicator clearance, dark appearance, larger text and VoiceOver. Record actual delays if launch, flashcards, file selection or restore feels slow.

Private installation and the previously tested 4,000-word catalogue do not establish public redistribution or comprehensive linguistic clearance. Keep the existing vocabulary attributions and bundled font notices. [Source audit](../../architecture/vocabulary-engine-validation.md)
