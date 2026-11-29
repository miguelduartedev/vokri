# Study feedback

Both switches in Settings → Study Experience apply to Finnish and Swedish. Each defaults to on. Visual rating confirmations, accessible progress and session navigation remain available with either switch off.

| Action | Bundled sound | iPhone | Android |
| --- | --- | --- | --- |
| Reveal | 71 ms dry wooden tick | Selection | Keyboard tap |
| Knew It | 236 ms rising D–A pluck | Medium impact | Context click |
| Almost | 152 ms muted A | Light impact | Segment tick |
| Again | 187 ms lower, rounded D | Soft impact | Frequent segment tick |
| Complete | 535 ms B–D–G phrase resolving over G | Success notification | Confirm |
| Save an entry or enrol vocabulary | Silent | Light impact | Segment tick |

**Sound provenance.** Run `python3 scripts/generate-study-sounds.py` to regenerate the five mono 44.1 kHz, 16-bit WAVs in `assets/sounds`. Each note combines a fundamental, a shorter octave and a brief inharmonic strike with a soft attack. A quiet early reflection, individually weighted strikes and short fades keep the attacks clear on a phone speaker. All notes and waveforms were authored for Vokri. No samples or external recordings are used.

**When feedback plays.** The action handler receives the result of the SQLite transaction. A new reveal records exposure, and an accepted rating produces its own cue. Next card or Finish session can then confirm completion. A reminder to revisit, an automatic skip, an already-rated card and an undismissed summary stay quiet. Batch enrolment pulses once when it inserts entries. Save and add to study pulses once for the combined save.

**Playback.** The focused study screen prepares five players for local assets. Other screens can confirm saves haptically without opening an audio session. A new sound replaces its predecessor. A seek that finishes after blur, backgrounding, another cue or disposal cannot start playback. The system mixes effects with other audio, observes silent mode and controls which native haptics are available. A missed or unavailable cue leaves the learner's transaction intact.

**Compatibility.** The two optional booleans, `soundEffects` and `hapticFeedback`, use the existing preference v1 record. Loading an older record or backup leaves missing values at their effective default. Backups retain explicit switch values and validate them strictly. An older app's strict backup reader rejects a backup containing the new fields. Restore such files with build 3 or later. SQLite stays at v4.
