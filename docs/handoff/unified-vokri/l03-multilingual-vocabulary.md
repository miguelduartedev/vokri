# L03 — Swedish–Finnish vocabulary localisation

## Coverage

| Inventory | Swedish studied through Finnish | Finnish studied through Swedish |
| --- | ---: | ---: |
| Canonical identities and English meanings retained | 2,000 | 2,000 |
| Counterpart meanings | 2,000 / 2,000 | 2,000 / 2,000 |
| Existing meanings reused / corrected | 61 / 4 | 3 / 0 |
| New counterpart meanings, including AI-assisted drafts | 1,935 | 1,997 |
| Localised existing examples | 2,000 / 2,000 | 2,000 / 2,000 |
| Vocabulary notes in Swedish | 277 / 277 | 273 / 273 |
| Vocabulary notes in Finnish | 277 / 277 | 273 / 273 |
| Entries prioritised for further linguistic review | 983 | 1,167 |

All catalogued examples have a target sentence. The source and generated catalogues retain the original English, target-language forms and examples, morphology, spoken forms, articles, ranks and provenance. The two Course manifests still supply 124 Swedish and 46 Finnish lessons. The [coverage ledger](../../curriculum/vocabulary/multilingual-coverage.json) records the inventory, weights and revision hashes, targeted editorial edits, tier samples, and review reasons by ID. The review queue includes automated uncertainty signals as well as editorial concerns. A queued entry may still be correct.

## Method and review

The drafts use the native meaning, part of speech, example, usage note and relevant Course context alongside canonical English. Where the catalogues have a sense-compatible counterpart, the drafting pass checks part of speech and gloss overlap. The offline baseline uses pinned OPUS models, with English used as a comparison when the native input leaves a sense ambiguous. The shipped resources contain the edited text only. Model weights and external lexica stay outside the app. [Swedish to Finnish model](https://huggingface.co/Helsinki-NLP/opus-mt-sv-fi) · [Finnish to Swedish model](https://huggingface.co/Helsinki-NLP/opus-mt-fi-sv) · [English to Swedish model](https://huggingface.co/Helsinki-NLP/opus-mt-en-sv) · [English to Finnish model](https://huggingface.co/Helsinki-NLP/opus-mt-en-fi).

Editorial checks covered frequent and Course-critical senses, selected uncertainty flags, pronouns and particles, sense-dependent examples, usage notes, and samples from each frequency tier. For example, the marriage sense of Swedish `gift` keeps `naimisissa`, and the Swedish verb `få` keeps the receiving and permission senses. The quantifier remains a separate Course construction. Canonical example issues are tracked in the review queue. Morphology cross-checks used the existing V10/V11 source methodology. Dictionary lookups informed specific decisions and no dictionary definitions or examples were imported. [Svenska Akademien, gift](https://www.svenska.se/?activeTab=alla&exactMatch=true&homografNr=2&id=169520&q=gift) · [V10](v10-swedish-vocabulary-enrichment.md) · [V11](v11-finnish-vocabulary-enrichment.md).

Coverage is complete at the field level. The translations are AI-assisted with targeted editorial intervention, retain `needs_review`, and have no independent bilingual review. Give priority to queued Course and Core vocabulary, conflicting source examples, grammatical-government notes and sense-sensitive function words. Structural checks validate keys, exact inventory, locale and data shape, and catch common blanks or placeholders. They cannot establish semantic accuracy.

## Learning integration

- App Language controls explanatory notes and interface labels. Translation Language controls counterpart meanings and example translations. Automatic uses the interface language when it differs from the studied language. Same-language choices resolve to English. Settings explains current catalogue coverage and remaining Course fallbacks.
- Recognition, production and mixed Flashcards freeze the actual meaning, locale, target form and example when a session starts. App Language can update controls while the cue stays frozen. Historical English cards and learner-authored personal content retain their saved cues. Personal meanings with unknown language remain labelled as authored.
- Word Match uses the selected counterpart for new rounds from the catalogue, Course, personal entries and collections. Collision checks cover displayed target and counterpart labels, overlapping alternatives and Swedish article variants. The board and its displayed languages survive language changes and interruption. Course occurrences keep their narrower authored sense and display English where that exact sense has no localised cue.
- Contextual Review uses the saved counterpart for standalone recalls of `vesi`, `maito`, `leipä` and `omena`. Other contextual tasks keep exact authored cues and facts with an English label where appropriate. Assessment and scheduling continue to use their existing contracts.
- Discover, decks, Library, collections and detail sheets use counterpart meanings. Vocabulary search indexes target forms, English and the new counterpart simultaneously. A 240-query local Node/Jest sample per catalogue measured first searches at 32 ms for Swedish and 24 ms for Finnish, with steady-state medians under 1 ms. These timings exclude native rendering.
- SQLite v9 adds a Flashcard snapshot side table for atomically saved multilingual cues. The v5 backup envelope and historical readers remain supported. An older build may reject backups containing SQLite v9 or Word Match deck v2. Learner IDs, enrolments, ratings, schedules, Course assessments and personal content keep their existing meaning. No physical device was updated.

## Preparing L04–L05

Translate instructions, educational prose and any exact answer-bearing bilingual cues by stable exercise or occurrence identity. Keep Course-specific senses and disclose scenario facts at their original boundary. Use the catalogue meaning for a dictionary surface only. Retain the language and wording of active and historical cues, and validate both English fallback and new-session behaviour for scoped translations.

## Verification

- Vocabulary regeneration was byte-identical to main and the base-revision checks passed. TypeScript, Expo lint, localisation validation, 936 Jest tests, 14 vocabulary pipeline tests and 21 Python tests passed. The backup tests restore historical English state and round-trip current multilingual snapshots, and the course tests cover frozen routes, assessments and writing recovery.
- Disposable iOS simulator checks covered all four learning combinations, both Flashcard directions, mixed direction, light and dark appearance, and Finnish detail text at increased accessibility size. A Finnish search returned Swedish results, and the Finnish usage note and Settings availability copy were visible. After changing Translation Language to English, the active Finnish cue and saved-language caption survived process termination. The Word Match board retained its Finnish and personal labels and the selected tile after a second termination.
- Both offline production exports contain Hermes bytecode, all 170 lesson IDs, all 4,000 vocabulary IDs, all new counterpart strings and existing multilingual Course presentation. They retain the original catalogue assets and add 458,602 bytes of source text overlays. Compared with the V13B.4 exports, the final iOS bytecode grew by 586,222 bytes (7.7%) and Android by 588,544 bytes (7.8%).
- Hosted status is tracked on the delivery PR. Simulator interaction evidence came from Expo Go. A running session still displayed and revealed Finnish through Swedish while Metro was paused. Standalone offline launch was outside that simulator run.
