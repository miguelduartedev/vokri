# V13C — Integration and personal iPhone release

## Candidate and integration

The Release is based on merged main `aa7898d` (L06, PR #74). The release changes bump the iOS build to 12 and repair the archive verifier’s stale 46-lesson Swedish limit. The curriculum, grading, scheduling and localisation runtime are unchanged.

| Inventory | Swedish | Finnish |
| --- | ---: | ---: |
| Units | 24 | 8 |
| Playable lessons | 124 | 46 |
| Vocabulary identities | 2,000 | 2,000 |
| Counterpart meanings and translated examples | 2,000 each | 2,000 each |

All 170 lessons have English, Swedish and Finnish presentation. The three Swedish stages have 46, 34 and 44 lessons respectively. The audit checked the prerequisite graph in both languages and the Unit 22-to-Unit 23 recommendation. The A2 exit required all 44 lessons and every final acknowledgement. Alternate stations preserved the original Swedish reports. The Finnish eight-observation summary retained its original progression. Future stages remain unavailable. [Localisation coverage](../../curriculum/multilingual-localisation-coverage.json)

Focused verification passed 164 Jest tests across progression, original reports, localisation, frozen session recovery, contextual Review, Word Match and backup restoration. Local localisation validation and all eight installation-tool tests passed. The full L06 baseline passed 961 Jest tests and ten standalone simulator scenarios across all four language pairings, including writing drafts and staged reply recovery. Hosted verification passed for the exact merged commit. [Merged main CI](https://github.com/miguelduartedev/vokri/actions/runs/47126087644)

## iPhone installation and learner data

**Vokri 0.1.0 build 12** installed in place over Wi-Fi on the paired iPhone 14 Pro. The previous installation reported build 11 and SQLite v8. The installation acknowledgement, device readback and native cold process launch confirmed build 12 with the same bundle identifier, application identifier and Personal Team.

- Release IPA `~/Desktop/Vokri.ipa`
- SHA-256 `13933eb4ab4aa404ef962165f44df639e11c8e237e3629dc4e5b176eb4205239`
- Original external backup `~/Library/Application Support/Vokri Backups/Vokri-pre-V13C-build-11.vokribackup`
- Separate post-update backup `~/Library/Application Support/Vokri Backups/Vokri-post-V13C-build-12.vokribackup`

The archive is standalone ARM64 iPhoneOS with production Hermes. Inspection found all 170 lessons, 4,000 vocabulary identities and all 36,728 inventoried Course, interface and vocabulary strings and identities. The archive checks verified the native modules, fonts, icon and sounds. Signature, development entitlements, device eligibility and embedded provisioning were verified on the exact signed payload. Its Hermes bytecode and 48 other bundled resource files matched the inspected archive.

Both external files passed the release importer and retain backup envelope v5. The pre-install capture matched the already verified v8 backup, and the original backup retained its SHA-256 after publishing the separate v9 backup. The disposable v8 fixture passed both rollback-on-interruption and successful migration checks. After physical launch, database integrity and foreign keys passed. All 18 original learner tables matched exactly, including row IDs, and all saved preferences matched. The only new table was the empty multilingual Flashcard snapshot table, preserving the existing English presentation contract.

## Renewal and remaining physical checks

Run `~/Desktop/renew-vokri.sh` with the Mac online and the paired iPhone reachable. The launcher and cached signing tools match the established versions. The acknowledged installation receipt now pins build 12 and the verified IPA digest. Xcode confirmed the wireless path.

- Provisioning expires **9 December 2026 at 18:04:08 UTC**, or **20:04:08 EET in Helsinki**.
- Recommended next renewal is **8 December 2026 by 20:04 EET in Helsinki**.

The physical cold launch was confirmed over Xcode with network connectivity. Physical airplane-mode launch and visible Course, Library, Cards and settings checks await owner confirmation. With Vokri closed, enable Airplane Mode, switch Wi-Fi off, and launch from the Home Screen. Open Library and the current lesson without submitting a response. Mixed-language VoiceOver speech and status indicators when device and app appearance differ remain manual checks.

## Release notes

Vokri now includes the full written Swedish A2 Foundations course, longer Swedish readings and connected-writing practice. Its interface and Course presentation are available in English, Swedish and Finnish. Both vocabulary catalogues include counterpart meanings and example translations. Flashcards and Word Match use the selected counterpart for new sessions. Improved grammar explanations and vocabulary notes support both courses. Learner progress and settings carry forward. The educational resources remain under editorial review, with independent bilingual and pacing review still open.
