# Study feedback

Settings → Study Experience controls audio for study and tactile feedback across the app, in both Finnish and Swedish. Each defaults to on. Visual rating confirmations, accessible progress and session navigation remain available with either switch off.

| Action | Bundled sound | iPhone | Android |
| --- | --- | --- | --- |
| Other app control | Silent | Selection | Virtual key |
| Reveal | Silent | Selection | Keyboard tap |
| Knew It | 572 ms F–A upright piano with a light wooden attack | Medium impact | Context click |
| Almost | 365 ms soft marimba with a quiet balafon strike | Light impact | Segment tick |
| Again | 310 ms damped low A on upright piano | Soft impact | Frequent segment tick |
| Complete | 1.11 s A–C–F piano resolution with a soft mallet tail | Success notification | Confirm |
| Save an entry or enrol vocabulary | Silent | Light impact | Segment tick |

**Sound provenance.** The four cues are original Vokri arrangements of CC0 acoustic recordings from the Versilian Community Sample Library. They use the quietest recorded dynamic of the Knight upright, a soft marimba recorded with room microphones, and a soft-mallet balafon. Natural hammer, bar and room resonance supply the texture. The renderer trims the lead-in, softens the brightest transients, narrows the stereo image for phone speakers and shapes each note's release. [Versilian Studios source recordings](https://github.com/sgossner/VCSL/tree/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e) · [CC0 dedication](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/LICENSE)

Run `python3 scripts/generate-study-sounds.py` to reproduce all four 44.1 kHz stereo PCM files. The renderer downloads six source notes from the pinned upstream commit. For offline regeneration, pass `--source-dir` with those original files under their upstream basenames. The application bundles only the four finished sounds, about 406 KiB in total.

**Tap feedback.** Buttons, tabs, chips, switches, text-field taps, sheet dismissal and choices in app confirmation dialogs use a single light pulse. Reveal, rating, completion and save controls delegate their pulse to the accepted action. Scrolling, typing and restoring a screen do not emit app haptics. The OS governs its keyboard, document picker and share sheet.

**When feedback plays.** The action handler receives the result of the SQLite transaction. A new reveal records exposure and gives one haptic pulse. Both reveal controls stay silent even with sound enabled, and an accepted rating produces its own cue. Next card or Finish session can then confirm completion. A reminder to revisit, an automatic skip, an already-rated card and an undismissed summary stay quiet. Batch enrolment pulses once when it inserts entries. Save and add to study pulses once for the combined save.

**Playback.** The focused study screen prepares four players for local assets. Other screens can confirm saves haptically without opening an audio session. A new sound replaces its predecessor. A seek that finishes after blur, backgrounding, another cue or disposal cannot start playback. The system mixes effects with other audio, observes silent mode and controls which native haptics are available. A missed or unavailable cue leaves the learner's transaction intact.

**Compatibility.** The two optional booleans, `soundEffects` and `hapticFeedback`, use the existing preference v1 record. Loading an older record or backup leaves missing values at their effective default. Backups retain explicit switch values and validate them strictly. An older app's strict backup reader rejects a backup containing the new fields. Restore such files with build 3 or later. SQLite stays at v4.

## Release verification

- Xcode 27.2 produced an ARM64 iPhoneOS Release with standalone Hermes bytecode. Archive verification matched the sound assets by SHA-256 and checked the packaged fonts, icon and all 4,000 vocabulary IDs. The app declares no microphone usage or audio background mode.
- Apple's device tools installed build 3 over build 2 on the paired iPhone 14 Pro via Wi-Fi. The app cold-launched with Metro stopped. Before and after launch, the SQLite integrity check passed and the per-table learner record fingerprints and stored preference file matched the pre-update installation.
- On an Android API 34 emulator running the SDK 58 Expo client, Learn New accepted all three ratings, resumed a rated card, and completed both a first pass and an optional revisit phase. Android reported 44.1 kHz PCM playback for repeated interactions. All four switch combinations were reachable, and the disabled switches persisted after force-stop and relaunch.
- The Android Release manifest merger completed with the Expo SDK 58 native dependencies. It included the audio-settings permission and omitted microphone, vibrator and foreground audio service permissions. Android tactile quality requires physical hardware.
- The local regression suite passed 177 tests, up from 166. Strict TypeScript, ESLint, vocabulary integrity and reproduction, Expo dependency checks, Expo Doctor (20/20), and both production exports passed.
- The iPhone owner exercised the independent switches and restart, Silent Mode, concurrent music, airplane mode and rated-card resume on build 3. Their listening feedback led to the acoustic recordings in build 4. Each revised sound reproduced byte-for-byte from the source recordings, has an onset within 5 ms and retains its level within 1.6 dB when folded to mono.
- Xcode installed the acoustic build 4 over build 3 via Wi-Fi. After a cold launch, all SQLite table fingerprints and the preference file again matched the installation immediately before the update. Android played the revised stereo assets during a five-card session. A system WebView update interrupted the client after its first rating. The session resumed at the acknowledged card and finished with five ratings.
- Build 5 extended the haptic switch to app controls. On Android, the native vibration service recorded onboarding, tab and search taps, stayed constant through appearance selection while haptics were disabled and resumed when re-enabled. The iPhone auditions settled on silent reveal for build 6. The three ratings and completion retain the same audio hashes as build 4.
