# Localisation

Vokri bundles English, Swedish and Finnish resources. `AppLocale` describes presentation. `LearningLanguage` remains Swedish or Finnish and scopes Course, catalogue and learner state. English remains the canonical interface and educational source during the staged translation work.

## Preferences and fallback

`appLocale` and `translationLanguage` are optional on the existing acknowledged preference record. Old installations open in English with Automatic translation. An acknowledged write updates `LocaleProvider` without remounting navigation or changing the active course. The Settings selector always gives language options native names.

| App Language | Learning Swedish | Learning Finnish |
| --- | --- | --- |
| English | English | English |
| Svenska | English | Swedish |
| Suomi | Finnish | English |

This table shows Automatic. An explicit choice wins unless it equals the language being studied, in which case English is used. At an eligible surface, missing translations fall back to canonical English and are labelled. The Settings row shows the resolved preference for the current learning language and explains content availability.

The backup envelope stays at v5. Its reader accepts historical SQLite databases through v8 and current v9 databases. SQLite v9 adds the Flashcard snapshot table, and the restore journal distinguishes its schema from older interrupted restores. An earlier app version may reject a v5 file carrying SQLite v9 or Word Match deck v2. Retain the original pre-update backup for downgrade recovery.

## Presentation and state

- Interface copy uses typed semantic keys, whole-message interpolation, local cardinal plural forms and Intl number and date formatting. The cardinal categories needed by English, Swedish and Finnish are `one` and `other`; Hermes on the supported iOS simulator has no `Intl.PluralRules`.
- Course overlays apply to selected presentation fields by lesson, step, block and exercise ID. They never enter deterministic evaluation, Course progression, route selection or stored receipts. Alternate counterpart cues preserve the original scenario facts and evaluation keys. Authored presentation selects translated directions and feedback independently of the attempt cue. A language change keeps drafts, staged disclosure and saved canonical evidence.
- Catalogue overlays use the canonical word ID. Glosses and example translations follow the requested counterpart. Notes follow the App Language and fall back per field. Personal entries, examples, notes and collection names remain as supplied by the learner. Existing import and export formats retain their original semantics.
- New Flashcard sessions freeze the actual target form, counterpart text and locale, and any translated example. Both directions use the same snapshot. Review passes inherit the same content. Historical sessions retain their English cue and personal snapshots retain authored text with unknown language unless the contract explicitly identifies it. Changing a preference updates controls immediately and takes effect for cues when a new session starts.
- Word Match freezes labels and per-pair languages. New boards use the current counterpart and conservative collision checks for alternative glosses and Swedish articles. Refill and revisit retain the deck's safety rules. Scoped Course encounters use a corresponding authored translation where available and otherwise retain the narrower canonical cue. Personal text remains as authored. A new round may use the current preference.
- Seven exercises are admitted to Contextual Review. Four Finnish exercises share the frozen Cards dictionary counterpart. Two other Finnish exercises and one Swedish exercise freeze authored scoped cues. Authored facts, accepted responses, scheduling and historical receipts keep their existing contracts.
- A locale change reconciles the already-owned daily-study notification using its existing identifier and configured local hour and minute. The tap still goes to Today. Apple and Android system permission wording follows the operating system.

## Coverage

Interface tuples supply each inventoried key in all three languages. The static audit catches hardcoded visible JSX text and literal application-owned labels. Tests validate slot count, nonblank messages, placeholder parity, plural variants and pilot references. The audit is deliberately scoped. It cannot infer whether a computed string is a learner string, pedagogical material or interface prose.

All 170 playable lessons have Swedish and Finnish teaching presentation alongside canonical English. The [consolidated coverage inventory](../curriculum/multilingual-localisation-coverage.json) is calculated from shipped overlays and canonical inventories by `npm run localisation:check`. It counts explicit counterpart cues, scoped meanings and protected source fields separately. Localised directions and feedback follow App Language. Glosses and answer-bearing translation cues follow the saved or resolved counterpart. Target-language words, inflections, dialogues, examples and accepted responses keep their original language.

L03 supplies 2,000 Finnish meanings and translated examples for Swedish, and 2,000 Swedish meanings and translated examples for Finnish. All 550 canonical vocabulary notes have Swedish and Finnish versions. One overlay per catalogue replaces the former global pilot and authored vocabulary overlay precedence. Course-specific encounter prose still uses its own stable occurrence identity. The [machine-readable vocabulary coverage ledger](../curriculum/vocabulary/multilingual-coverage.json) records source revisions, editorial decisions and the prioritised review queue.

Vocabulary translations are AI-assisted with targeted editorial corrections and structural validation. They remain marked `needs_review` and await independent bilingual review. The [L03 handoff](../handoff/unified-vokri/l03-multilingual-vocabulary.md) records verification and the L04–L05 boundary.

## Swedish A1 Foundations presentation

The [L04.1 handoff](../handoff/unified-vokri/l04-1-swedish-a1-foundations-localisation.md) documents presentation coverage for all 46 lessons. The authored overlay identifies lessons, reading blocks, exercises, checkpoint facts and report tasks by stable IDs. Scoped vocabulary additionally identifies the taught form and sense. Existing answer keys, scenario disclosure boundaries and stored learning evidence keep their original contracts.

New Finnish-counterpart Foundations attempts store `fi-v2`. This adds separately authored Finnish cues for 56 former inline English tasks. Attempts saved under `fi-v1` keep those 56 inline cues in English while retaining their previously available Finnish cues. A missing marker keeps the original English counterpart. App Language changes surrounding directions and feedback. The existing cue marker and contextual Review snapshot fields stay within SQLite v9 and backup envelope v5.

## Swedish A1 Extension presentation

L04.2 extends the Swedish A1 overlay to all 34 Extension lessons. The [coverage inventory](../curriculum/swedish/swedish_a1_extension_localisation_coverage.json) records the source revision, original package hashes, translated fields, preserved Swedish sources and editorial status. A Swedish or Finnish interface presents directions and feedback in its own language. English and Finnish counterparts are selected independently, including mixed stimulus sheets whose Swedish source lines are preserved.

New Swedish Extension attempts that use the Finnish counterpart store `extension-fi-v1` in the same optional checkpoint field used for the Foundations cue-set revision. A checkpoint without a marker keeps the original English counterpart. Report text uses the exercise and evidence dimension to present first-sitting observations in the current App Language. Both cue-set values work with SQLite v9 and backup envelope v5.

## Swedish A2 Foundations presentation

L04.3 completes authored Swedish and Finnish presentation for all 124 Swedish lessons, including the 44 A2 Foundations lessons. The [coverage inventory](../curriculum/swedish/swedish_a2_foundations_localisation_coverage.json) records the newly localised and reused material, canonical hashes, protected Swedish source blocks, and presentation counts for A2.

A new Swedish A2 attempt with a Finnish counterpart stores `confidence-fi-v1` in the same optional checkpoint field used for Swedish A1 cue sets. New English-counterpart attempts store `confidence-en-v1`. Earlier attempts keep the original English fact cues and the five existing choice translations in their former display mode. App Language still selects instructional copy and feedback. The attempt's marker selects counterpart text for exercises, including English fact cards that already had stable exercise IDs. Swedish source documents, models and target-language options remain in their authored language. SQLite v9 and backup envelope v5 retain their existing structure.

Independent writing uses the existing comparison action and shows checklist translations by stable item ID after comparison opens. A2 report copy uses the same 17 capability IDs and first-sitting evidence. Alternate-station receipts continue to be recorded separately.

## Finnish A1 Foundations presentation

The [Finnish coverage inventory](../curriculum/finnish_a1_foundations_localisation_coverage.json) records eight units and 46 lessons. The authoring overlay uses the same lesson, step, exercise, block and occurrence keys as Swedish. The Finnish-only overlay lives under `src/i18n/course/finnish/`. Each separated in-lesson example has its original Finnish text and independently selectable English and Swedish glosses. Teaching prose, feedback and reference labels follow App Language. Swedish scoped meanings for reached vocabulary also appear in Library and eligible Word Match pools.

New Finnish attempts that use Swedish store `finnish-a1-sv-v1` in the optional checkpoint marker. Attempts without a marker keep their English counterpart. Locale changes use the saved marker for prompts, choice labels, matching meanings and factual stimuli. The original Finnish completion summary uses its eight existing written observations. The two scoped contextual Review prompts freeze their exact Swedish text through the existing v9 snapshot contract. Four other admitted Finnish prompts use their dictionary snapshot. Backup envelope v5 reads the original Swedish markers and the new Finnish marker.

## Native accessibility

Course examples, counterpart cues and Word Match label text carry the language of the actual string where the native text API can use it. App-language controls and headings use the current interface language. Mixed cues may mark an authored target-language span separately when it has an explicit boundary. Screen-reader pronunciation still requires native speech testing.
