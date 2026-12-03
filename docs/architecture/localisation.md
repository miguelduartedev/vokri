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

The v5 backup reader accepts pre-localisation files and the two new optional fields. Earlier envelope readers remain available. SQLite remains at v8. An older build with the previous strict v5 reader may reject a newly created backup carrying locale fields or translated Word Match labels. Keep the older backup if downgrade compatibility is required.

## Presentation and state

- Interface copy uses typed semantic keys, whole-message interpolation, local cardinal plural forms and Intl number and date formatting. The cardinal categories needed by English, Swedish and Finnish are `one` and `other`; Hermes on the supported iOS simulator has no `Intl.PluralRules`.
- Course overlays apply to selected presentation fields by lesson, step, block and exercise ID. They never enter deterministic evaluation, Course progression, route selection or stored receipts. The existing scored cues, options, facts and accepted keys are reused. The pilot separates English cues from translated directions and displays optional translated teaching guidance alongside canonical feedback. A language change keeps drafts, staged disclosure and saved canonical evidence.
- Catalogue overlays use the canonical word ID. Glosses and example translations follow the requested counterpart. Notes follow the App Language and fall back per field. Personal entries, examples, notes and collection names remain as supplied by the learner. Existing import and export formats retain their original semantics.
- Flashcards and contextual Review keep their canonical counterpart in L01–L02. New Word Match rounds can freeze an available pilot meaning for an eligible catalogue pair reached through Cards. Course encounter senses and personal text stay canonical. Collision checks use the displayed gloss and persisted labels survive language changes and restarts. A new round can use the current preference.
- A locale change reconciles the already-owned daily-study notification using its existing identifier and configured local hour and minute. The tap still goes to Today. Apple and Android system permission wording follows the operating system.

## Coverage

Interface tuples supply each inventoried key in all three languages. The static audit catches hardcoded visible JSX text and literal application-owned labels. Tests validate slot count, nonblank messages, placeholder parity, plural variants and pilot references. The audit is deliberately scoped. It cannot infer whether a computed string is a learner string, pedagogical material or interface prose.

The pilot covers the Finnish lesson `lesson.hello.i-am-you-are` and the Swedish lesson `lesson.belongings.declare-an-item`, including 14 exercise instructions and feedback guides across both. It translates eight catalogue meanings, one catalogue example and one usage note. The other 145 lessons and 3,992 catalogue meanings retain English where they use English source prose. Target-language words, inflections, dialogues, examples and keyed responses remain in the studied language by design. Unit descriptions, Library references and capability narratives supplied by canonical lesson packages remain in their authored languages except for the pilot fields.

Translations and instructional adaptations are editor-authored and need independent linguistic review. Future work priorities are described in the milestone handoff.
