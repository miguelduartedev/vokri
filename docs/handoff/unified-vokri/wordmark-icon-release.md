# Wordmark icon release

## Artwork and archive

The source is the approved [App Icon / Wordmark / Final component](https://www.figma.com/design/vJPxcNnHyCOAp57MBh46O7/Vokri?node-id=635-961). Figma exported the component directly at native size. The export matched Figma’s reference pixel for pixel. The repository PNG keeps the same pixels as an opaque 1024 × 1024 RGB image. It uses Newsreader Regular 400 and Warm Ivory `#F5F1E8` on Deep Pine `#173D36`, with the original optical positioning.

The update replaces `assets/ios-icon.png` and advances the iOS build number in `app.json`. Expo regenerated the native AppIcon from the approved pixels. The compiled asset catalogue contains the new 1024-pixel rendition, and both archived launcher PNGs matched the master at their native sizes. Eight installation-tool tests passed. The archive contained production Hermes, all 124 Swedish and 46 Finnish lessons, 4,000 vocabulary identities and all checked English, Swedish and Finnish resources. The exact signed payload retained the verified Hermes and icon bytes. [Merged V13C verification](https://github.com/miguelduartedev/vokri/actions/runs/47130163085)

## Installation and learner data

**Vokri 0.1.0 build 13** installed in place over Wi‑Fi and cold-launched on the iPhone 14 Pro. The acknowledged installation and readback matched the existing bundle identifier, application identifier and Personal Team. SQLite remains at v9 and the backup envelope at v5. All 19 learner tables matched exactly, including their row IDs. Saved preferences also matched.

- Verified IPA `~/Desktop/Vokri.ipa`
- SHA-256 `364458879fd285ef40392cf1df76df043d9a2ec44b940859d94ea86004224d37`
- Importer-verified pre-update backup `~/Library/Application Support/Vokri Backups/Vokri-pre-wordmark-build-12.vokribackup`

A fresh snapshot immediately before installation matched the external backup. Both V13C backups were retained and their checksums matched.

## Renewal and manual check

`~/Desktop/renew-vokri.sh` now renews the pinned build 13 over the established wireless path. Provisioning expires **9 December 2026 at 20:04:08 EET in Helsinki** (18:04:08 UTC). The recommended next renewal is **8 December 2026 by 20:04 EET**.

Physical Home Screen appearance awaits owner confirmation. Return to the Home Screen and check that Vokri shows the lower-case ivory wordmark on deep green.
