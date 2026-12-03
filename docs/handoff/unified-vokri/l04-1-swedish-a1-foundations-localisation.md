# L04.1 — Swedish A1 Foundations localisation

L04.1 localises the existing Swedish A1 Foundations pathway into Swedish and Finnish alongside canonical English. The stage still contains nine units and 46 lessons. The app still contains 124 Swedish and 46 Finnish lessons and both 2,000-entry vocabulary catalogues.

## Inventory

| Unit | Lessons | Teaching blocks | Exercises | Checkpoint sections |
| --- | ---: | ---: | ---: | ---: |
| 1 · Hello! | 5 | 21 | 51 | 1 |
| 2 · Who are you? | 5 | 16 | 45 | 1 |
| 3 · People and things | 5 | 17 | 48 | 1 |
| 4 · Your everyday life | 6 | 18 | 59 | 1 |
| 5 · Shopping and fika | 5 | 17 | 51 | 1 |
| 6 · Free time | 5 | 16 | 52 | 1 |
| 7 · What did you do? | 5 | 18 | 48 | 1 |
| 8 · Family and relationships | 5 | 16 | 44 | 1 |
| 9 · People, then and now | 5 | 11 | 53 | 4 |
| Total | 46 | 150 | 451 | 12 |

The resources include 287 scoped occurrence translations, 205 example glosses with independent counterpart selection, 186 translated choice labels, 48 matching labels, 1,317 explanatory feedback branches, and eight first-sitting report tasks. Most of the other feedback records are already Swedish model language or numeric facts. The canonical template has no standalone exercise-hint field populated in this stage. The valid pilot hint was retained and other hint-like prose stays with its original activity. The original Book-in-your-hands instruction, Unit 3 pilot title, objective and completion copy informed the replacement overlay. All 46 lessons now use the same presentation path.

The [coverage inventory](../../curriculum/swedish/swedish_a1_foundations_localisation_coverage.json) gives per-unit field totals, canonical package hashes, and the 56 inline cue exceptions. A retained English cue may be part of a supplied grammatical frame, contain several separately evaluated pieces, or sit inside an exact contextual instruction. These prompts identify the English cue when the interface uses another language. The 62 separated Finnish cues were checked individually against the Swedish response demand. Choice and matching meanings follow the frozen counterpart so that a Swedish option cannot echo a Swedish prompt merely because App Language is Swedish.

## Assessment and persistence

- Each original lesson, exercise, route, evidence and vocabulary ID is preserved. The ten canonical Foundations files gain 150 stable teaching-block presentation IDs. The validator removes those IDs and checks the remaining JSON against main after L03.
- App Language controls explanatory prose, feedback and report labels. Translation Language chooses the counterpart for a new Foundations attempt and for vocabulary meanings and available bilingual examples. Existing attempts default to their historical English cue. When an attempt starts with Finnish, its optional checkpoint marker selects the versioned Finnish cue set after restart, retry or route progression. The original response, committed outcome, reveal state and scoring contract are retained.
- Both cumulative routes use the original four stations and response order. Finnish fact cards retain the original people, dates, places, amounts and constraints. The report translates the eight original sample names by turn ID. It distinguishes written understanding, independent writing, supported practice, revisit recommendations and unverified tasks.
- SQLite remains v9 and backup envelope v5. The checkpoint marker and the optional contextual Flashcard cue fit inside the current JSON payloads. An older strict reader can reject a newly saved marker or contextual cue. Historical v8 and v9 backups remain covered.
- Library grammar, phrases, spoken notes and encountered vocabulary use authored references. Reached-unit Word Match uses the exact lesson, step, word, form and sense. The admitted Swedish contextual handover prompt stores the scoped Finnish cue `tässä` only for a new eligible Review session. Earlier snapshots retain their English wording, and contextual grading and scheduling keep their original inputs.

## Editorial and verification

Drafts used the pinned, offline English–Swedish and English–Finnish OPUS models from L03, followed by editorial review of separated cues, assessment constraints, report labels and representative grammar explanations. Exact model revisions are in the coverage inventory. Broader prose and hard-to-classify mixed-language records remain `needs_review` and have no independent bilingual review. The inventory distinguishes structural completeness, deliberately preserved Swedish and English cue exceptions. [L03 provenance](l03-multilingual-vocabulary.md).

Disposable iOS checks covered English reading, Finnish grammar at increased accessibility text size, Swedish instructions with a Finnish cue, explicit English counterpart, a matched bilingual pair, sentence construction, a Library grammar search, answer feedback, and both language changes during an active attempt. The Finnish cue survived termination. A withheld visitor reply stayed hidden across checkpoint recovery. The Swedish Foundations report opened and continued into Unit 10 with completed Foundations progress. No physical iPhone was used.

Both production Hermes exports retained all 170 lesson IDs, 4,000 vocabulary IDs, L03 counterpart resources, prior A2 presentation and the Foundations overlays. Compared with the L03 exports, iOS bytecode grew by 983,703 bytes and Android by 982,055 bytes. Local verification included vocabulary base-integrity checks, TypeScript, Expo lint, localisation validation, 943 Jest tests, 14 vocabulary pipeline tests and 21 Python tests. The delivery PR tracks the hosted check.

## For L04.2

Reuse stage-scoped overlays and give legacy teaching blocks stable presentation IDs before translation. Inventory actual option and cue language individually. Keep independently assessed counterpart wording behind a versioned attempt boundary, and keep staged facts tied to their original child exercise. Preserve the A1 Foundations report separately from the Extension report.
