# L01–L02 multilingual foundations

## Architecture and coverage

Vokri now has independent App Language and Translation Language settings. The app defaults to English with Automatic translation. App Language changes React presentation immediately after the acknowledged preference write. English, Svenska and Suomi are visible as native names. Automatic follows the interface language when it differs from the active learning language. Both Automatic and explicit same-language selections resolve to English. Missing educational translations use a labelled English fallback.

The offline interface resources contain 993 keys for each locale. They cover navigation, onboarding, Home, Course controls, Cards and Word Match, Review, Library navigation and taxonomy, Settings, reminders, backup and accessibility controls. The static audit checks literal JSX copy and labels; computed diagnostics may still expose English, along with canonical educational material. Swedish and Finnish copy is pending independent linguistic review.

The pilot localises `lesson.hello.i-am-you-are` in Finnish Course and `lesson.belongings.declare-an-item` in Swedish Course. It covers titles and objectives, teaching blocks, grammar, examples, instructions, hints, feedback guidance and explicitly labelled canonical English cues across 14 exercises. Eight word IDs have pilot meanings, one has a translated catalogue example and one has a translated usage note. The other 145 lessons and 3,992 catalogue meanings retain canonical source copy as applicable. Target-language content, hidden facts, authored scenario values and assessment contracts keep their original language by design.

[Architecture and compatibility](../../architecture/localisation.md) · [Terminology](../../architecture/localisation-glossary.md) · [Course authoring guidance](../../curriculum/localisation-authoring.md)

## Learner state and reminders

SQLite stays at v8 and the backup envelope at v5. The reader accepts historical records without locale fields. New preferences use the existing serialised write queue and backup path. Canonical catalogue files and Course packages stay byte-identical to main.

Language changes affect presentation. Saved drills, Course drafts, checkpoint facts and routes, contextual Review prompts, schedules and receipts keep their existing content. Flashcards remain on their canonical counterpart for this milestone. Word Match can use a pilot translation at the start of a new eligible round and freezes that text with the board. Personal text remains as authored. Older apps with a strict v5 reader may reject backups from a newer build containing locale fields or translated Word Match labels.

Local reminders reconcile under the same identifier and local clock time when the App Language changes. Tests verify content replacement, duplicate cleanup and tap routing to Today. The OS owns permission-dialog text.

## Verification

- Ran vocabulary base checks, TypeScript, lint, hardcoded-copy audit, 913 Jest tests, 14 vocabulary pipeline tests and 21 Python tests. Validated the Expo config and locked SDK dependency compatibility.
- Verified both production Hermes bundles contain all 101 Swedish and 46 Finnish lessons, all 4,000 vocabulary IDs, and the bundled locale and pilot resources.
- Used disposable iOS simulator data. Captured Settings in all three App Languages in light and dark on the iPhone 15 simulator and checked Finnish at accessibility text size on the narrow simulator. Exercised the native language selector with Swedish learning selected. Automated route checks also cover changing the explicit counterpart and keeping the active learning language. The notification check uses mocked native scheduling. Keyboard, VoiceOver speech and offline cold launch in a standalone native build remain manual checks. No physical iPhone release was built or installed.
- Runtime verification covers the existing learner and backup fixtures plus failed and rapid locale writes, current and historical v5 preferences, frozen pilot and Word Match behaviour, and same-language English cues.

## Next milestones

- V13B.3 and V13B.4 should define stable presentation IDs for new authored blocks and distinguish instructions, assessed cues, supplied facts and evaluation material during manuscript review.
- L03 should extend the word-ID overlay with verified Swedish–Finnish meaning and example coverage, then adopt translated Flashcard snapshots at a new-session boundary.
- L04 and L05 should add Course overlays by stage, including Library references, assessment capabilities and writing checklists. Keep target-language text and canonical historical evidence available.
- L06 should audit rendered surfaces and fallback coverage, including computed diagnostics, screen readers and restored sessions.
