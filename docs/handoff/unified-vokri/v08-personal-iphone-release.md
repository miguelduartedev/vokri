# V08 Personal iPhone release

## Installed Release

Vokri 0.1.0 build 8 replaced Vokri Cards build 7 in place on the paired physical iPhone 14 Pro. The bundle identifier remains `com.miguelduartedev.vokri.cards`. The update used the same Personal Team and application identifier prefix and retained the approved icon. Vokri uses an iOS display-name override. The native product and renewal paths retain their existing names. Xcode acknowledged installation and read back the matching app, version and build before the launcher adopted the new pinned payload.

- Verified reusable IPA at `~/Desktop/Vokri.ipa`.
- SHA-256 `365a76f43326c5425bb3d9e4029689d839ed9d13f29e2e3c20638e9e4d5b66c9`.
- Local ARM64 iPhoneOS Release built on the M1 Pro with Xcode 27.2 and the pinned repository toolchain. The verifier checked the executable and native frameworks, Hermes bytecode, 2,000 vocabulary IDs per language, 46 lesson IDs per language, compiled app icon, native dependencies and 25 bundled font, icon and sound files.
- The established installer staged Personal Team signing, verified the development signature and provisioning for the target device, and wrote the receipt after readback. The reusable IPA is the verified unsigned release that the weekly launcher stages and signs.

## Physical acceptance

Xcode cold-launched the installed Release on the iPhone. The phone owner confirmed a Home Screen cold launch with Airplane Mode enabled and Wi-Fi off. Xcode then confirmed the Vokri process was running over USB. The physical app database opened at SQLite v7 with the contextual Review table present, both before and after the live renewal. This was an in-place database upgrade. Fresh database creation, course and scheduled Review recovery, and backup v4 round-trips are covered by V07 verification.

Computer Use approval denied iPhone Mirroring access. Physical interactive checks beyond the confirmed offline launch remain unverified, including language switching, the five tabs, a lesson response in each language, ordinary Cards and Review, an eligible contextual response, learner progress across a relaunch, and the settings and backup export screens. The V07 disposable simulator exercised mixed Review, supported retries, restored drafts and pending feedback, and graded a Finnish answer with Metro stopped. All 92 lessons and both catalogue inventories were separately verified inside the shipped IPA. [V07 verification](v07-contextual-vocabulary-review.md)

## Weekly renewal

Continue using `~/Desktop/renew-vokri.sh`. A live run over USB re-signed and reinstalled the same pinned build 8 IPA. The verified Desktop IPA and cached IPA both match the new receipt. The run extended provisioning by 2 days and 39 minutes.

- Exact expiry is **Tuesday 8 December 2026 at 15:41:47 Helsinki time (EET, UTC+2)**.
- Renew on **Monday 7 December 2026**, around 15:42 Helsinki time. Keep the Mac online and the paired phone unlocked and reachable by USB or Wi-Fi.
- The launcher stages and signs the pinned Release without recompiling JavaScript or native source. Keep future releases in place under the same signing identity. [Installation and renewal workflow](../vokri-cards/personal-ios-installation.md)

Eight device-tool tests passed. The release retained the V07 curriculum and application behavior baseline.
