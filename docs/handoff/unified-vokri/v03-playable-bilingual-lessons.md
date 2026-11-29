# V03 · Playable bilingual opening lessons

Home and Course can start, resume and finish one A1 lesson in each language. Finnish **Hello** and Sweden-Swedish **Meet at the door** keep independent local attempts. Completion reopens a short recap of the expressions encountered and the number of exercises practised. Later lesson titles remain informational.

| Opening lesson | Ordered interaction | Formal introductions |
| --- | --- | --- |
| Finnish 1.1 | Five teaching steps, seven ordinary exercises and one two-child checkpoint. Five choices and four typed answers across 13 required steps. | Six lexical forms with their taught senses |
| Swedish 1.1 | Four required teaching steps, five choices, two typed answers and one skippable written pronunciation note across 12 steps. | Four lexical forms and two phrases. The wellbeing exchange introduces *bra* and *Hur mår du?*. Its component words remain support. |

## From teaching to feedback

Both revision-2 packages retain their semantic IDs, authored order, normalization, feedback keys and `needs_review` provenance. Finnish completion copy now describes the practice the learner finished. The registry imports the packages locally. The read-only preview and Library have no course write path. The active route renders one step or checkpoint child at a time. [Shared runner](../../../src/course/LessonRunner.tsx) · [Packaged content](../../../src/content/course)

Selecting a stable choice ID submits immediately. The persisted shuffle is reused after restart and retry. Typed answers require an explicit check. The evaluator uses NFC, case folding through lowercase, collapsed whitespace and the packages’ four sentence-punctuation boundaries. Internal hyphens and apostrophes, word boundaries, diacritics and doubled letters survive. Stored submissions retain the actual option ID or unmodified text, the displayed order, revision, feedback/model and scorer version. [Evaluator and checkpoint contract](../../../src/domain/course/interaction.ts)

| Learner response | Recorded interpretation |
| --- | --- |
| G8 `kitos`, then `Kiitos!` | Authored vowel-length correction, followed by supported success. Both responses survive. |
| G9 `anteksi` | Authored missing-letter feedback for *anteeksi*. G9 has a separate response history from G8. |
| Finnish `moi` at the h-cue | Valid greeting outside the requested form. A first-letter task can demonstrate cued retrieval. |
| Swedish `Hej då` on arrival or `Hej` to thank the organiser | Keyed contextual correction with the relevant answer model. |
| An unkeyed typed answer or Not sure | Unverified independent success. The learner can acknowledge the model and continue. |

Only explicitly scored targets receive observations. The evidence distinguishes written recognition, cued retrieval, independent written retrieval and practice after feedback. A reveal is committed before display. Retrying never replaces the original response. An all-reveals attempt can complete.

## Durable state and navigation

The additive SQLite v5 transaction preserves the eight Cards tables and views. It creates `course_progress`, `lesson_attempts`, `course_submissions`, `course_encounters` and `course_completions` empty. Explicit Start establishes the scoped course and revision-pinned attempt. Entering an authored introduction records the form, sense and role once. Repeated taps carry the attempt ID and expected sequence. A response, its outcome and the pending acknowledgement commit together through the existing learning-store write barrier. [Course transitions](../../../src/learning/course-store.ts) · [Schema](../../../src/learning/course-schema.ts)

The cursor holds the step, child, acknowledged/skipped steps, draft, choice order and pending feedback. Native text changes write synchronously. Save and leave retries any unsaved local draft before returning to the caller. Recovery covers committed edits. The final acknowledgement inserts one completion in the same transaction as the final cursor. A summary visit adds no evidence. An unavailable active revision requires explicit restart at the beginning. Earlier records remain available and previously answered stable exercise IDs carry support into the new attempt.

Home uses actual Course and Cards interaction times when both can resume. A tie selects Course and leaves Cards accessible. An undismissed Cards summary is resumable. Review continues to read Cards deadlines. Cards remembers Today, Discover or My Words for each language, while reminder navigation explicitly opens Today. Library marks formal introductions as they are reached. Course activity has no scheduler writes.

## Backup and upgrade

| Imported file | Verified restore |
| --- | --- |
| v1 / SQLite v4 / preferences v1, build-6 shape | Original checksum and v4 schema verified. Private copy migrated to v5. All legacy rowids and values compared. Five empty course tables. |
| v1 / SQLite v4 / preferences v1, build-7 reminder | Same verified path, including the enabled setting and local reminder time. |
| v2 / SQLite v5 / preferences v1 | Both languages, all 13 tables and per-language preferences restored. Fixtures include a Finnish G9 draft after G8, Swedish pending feedback, a completed lesson and concurrent Cards sessions. |
| Invalid or unsupported file | Staging rejects malformed framing, hashes, schema, relationships or course state before live replacement. |

Fixtures use populated, disposable SQLite files with bilingual personal entries, edits, collections, archived words, ratings, directional deadlines, a revealed Finnish card and an undismissed Swedish summary. Tests compare actual values and rowids across migration and round trips. Separate failure cases cover cancellation, staged migration, changed staged bytes, storage errors and failed live replacement. Prepared, committed and rolled-back journals from the previous reader resolve against v4 before ordinary migration. Any retained old journal must clear before that migration. [Backup framing and installation recovery](../vokri-cards/full-local-backup.md) · [File-backed restoration tests](../../../tests/backup.test.ts)

## Native and automated verification

Two disposable iOS 17 simulators ran the app in Expo Go. On the 393-point iPhone 15 Pro, Finnish finished 13 steps and nine distinct exercises in 11 submissions. Swedish finished all seven exercises in eight submissions and skipped the optional written note. The database contained one revision-2 completion and six formal encounters per language, with zero Cards ratings. On the 375-point SE, Swedish acknowledged the note, both lessons completed again and each recap showed its actual exercise count.

On the Pro, terminating Expo Go and relaunching from Home restored the same SQLite cursor after a selected choice, a revealed model, a partially typed answer and G8 feedback. Keep learning, Save and leave, and a further process restart all preserved the G9 boundary. On the SE, the software keyboard left Check answer reachable. At accessibility-extra-large in dark appearance, feedback wrapped and a scroll brought Continue into view. The blue gear visible on SE captures belongs to Expo Go. Native QA covered iOS touch and software-keyboard interaction. Android coverage is the production export. VoiceOver, TalkBack and a signed personal-device release are outside the observed runs. [Approved interaction frames](https://www.figma.com/design/vJPxcNnHyCOAp57MBh46O7/Finnish-Learning-App?node-id=550-1605)

![Native simulator captures of teaching, choices, keyboard entry, checkpoint feedback, pause, accessibility text and both recaps](v03-simulator.jpg)

Verification used Node 24.22.2 and npm 11.19.1. Checks cover the Jest learner, navigation and backup suites, Node vocabulary pipeline, historical identities against main, course/vocabulary validation, TypeScript, lint, seven personal-installer guard tests, Expo config, dependency alignment and Expo Doctor. Both Hermes exports include the two lesson IDs, 25 step IDs, 16 exercise IDs, every exercise prompt, teaching paragraph and the shared runner controls. All study data, scoring, fonts and persistence are local. Simulator development loads use Metro. [Course state tests](../../../tests/course-learning.test.ts) · [Navigation tests](../../../tests/navigation.test.tsx)

## V04 boundary

Encode Finnish and Swedish Lessons 1.2–1.5. Add the authored token construction, transformations, variable-size matching and optional practice or parallel variants where specified. Extend the checkpoint compatibly for partial construction, first pair responses and assistance. Implement reached-lesson navigation and Hello unit completion. The wider Library, Foundations exit, scheduled course review, audio and a personal-device update belong to later milestones.
