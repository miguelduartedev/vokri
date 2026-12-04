# V15C — Finnish A1 Extension integration and iPhone release

## Release and integration

The release candidate starts at merged main `5478b91` (PR #81). The release branch reuses the exact opaque 1024 × 1024 wordmark PNG and its original release record from PR #76. This release supersedes that open PR’s build-13 change. The icon uses the approved Warm Ivory Newsreader wordmark on Deep Pine. The source PNG matches the PR #76 Git blob byte for byte. [Original wordmark release record](wordmark-icon-release.md)

| Inventory | Shipped |
| --- | ---: |
| Finnish A1 Foundations | 46 lessons |
| Finnish A1 Extension | 40 lessons |
| Finnish total | 86 lessons in 16 units |
| Swedish total | 124 lessons in 24 units |
| Combined | 210 playable lessons |
| Canonical catalogue identities | 4,000 |
| Formal Finnish Course identities | 337 |
| Productive / receptive only | 230 / 107 |
| Finnish package revision | 13 |
| SQLite / backup envelope | v9 / v5 |

The focal regression run passed 18 tests across Finnish completion, work and arrangements authoring, and Foundations localisation. Both full ten-turn Finnish exit routes passed, including draft and pending-feedback recovery, frozen Swedish cues, reply disclosure, separate eight- and eleven-observation reports, and alternate practice preserving original evidence. The Finnish lesson sequence stops at the completed written Extension stage. Localisation validation and eight release-tool tests passed. The merged baseline passed hosted CI and V15B.4’s full local verification of 993 Jest, 14 Node pipeline and 21 Python checks. [Merged baseline CI](https://github.com/miguelduartedev/vokri/actions/runs/47425563648) · [V15B.4 handoff](v15b4-finnish-a1-extension-completion.md)

## Physical installation and backup

**Vokri 0.1.0 build 14** installed in place over Xcode’s verified `localNetwork` connection to the iPhone 14 Pro. The acknowledged install, device readback and native cold process launch succeeded. Signing checks confirmed the same bundle identifier, application identifier prefix and Personal Team. The release archive is ARM64 iPhoneOS with production Hermes and contains every listed lesson and vocabulary ID, the Finnish report resources, and the expected native frameworks, fonts and sounds. Both launcher PNGs and the compiled AppIcon renditions matched the previous approved build.

- Verified IPA at `~/Desktop/Vokri.ipa`
- SHA-256 `b30b06ef5fbb67d5cb5af997fc9981fb60b2fd01702ca9bd9b6d4ef5fb221646`
- Pre-update backup at `~/Library/Application Support/Vokri Backups/Vokri-pre-V15C-build-13.vokribackup`
- Separate post-update backup at `~/Library/Application Support/Vokri Backups/Vokri-post-V15C-build-14.vokribackup`

Both external backups passed Vokri’s importer. Two matching captures immediately before installation established the pre-update state. The post-launch comparison matched every row and row ID in all 19 learner tables and all saved preferences. SQLite integrity and foreign-key validation passed for both snapshots. The resumed Finnish recommendation stayed the same. All six earlier external backups were retained with matching checksums.

## Renewal and manual acceptance

Run `~/Desktop/renew-vokri.sh` with the Mac online and the paired phone reachable. The existing launcher and signing tools now use the build-14 receipt and cached IPA. The cached digest matches the verified Desktop IPA. Wireless renewal remains available over Xcode’s local network connection.

- Provisioning expires **9 December 2026 at 18:04:08 UTC**, or **20:04:08 EET in Helsinki**.
- Recommended next renewal is **8 December 2026 by 20:04 EET in Helsinki**. The build-14 signing operation used the same expiration as build 13.

The physical process launch was verified over Xcode. For manual offline acceptance, close Vokri, enable Airplane Mode, turn Wi-Fi off, and launch from the Home Screen. Check the wordmark icon, open the current Finnish lesson, and check Course, Library, Cards, Review and language settings without submitting an answer. The airplane-mode launch and physical visual checks remain open.

Device Hub and Computer Use remained unavailable for disposable in-lesson interaction. V15C reused the registered runtime coverage for two-line writing, private model comparison, reply and revised-fact disclosure, and alternate-station evidence. Remaining simulator visual checks are keyboard and footer clearance, scrolling and model/checklist appearance after Compare, stepwise reply disclosure, and access to both reports from Home and Course including reopening the original after alternate practice.

## Release notes

The Finnish Course adds 40 lessons in eight units, about 9 hours 42 minutes of first-pass study. Topics include verb conjugation and consonant gradation, six local-case functions, noun stems and selected plurals, weather, dates and appointments, selected past forms, invitations and workplace communication, and introductory object-case contrasts. The completed written A1 pathway includes connected writing, a cumulative Finnish Extension assessment and an eleven-observation first-sitting report. Existing progress carries forward. The observations concern written tasks and carry no formal certification.
