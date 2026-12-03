# L04.2 — Swedish A1 Extension localisation

## Coverage

All seven Extension units and 34 lessons have Swedish and Finnish overlays alongside canonical English. The stage still uses the original 270 step and 292 exercise identities. The seven canonical packages gained stable presentation IDs on 184 teaching blocks. Removing only those IDs restores the original package hashes from main at `79a3982`. Finnish Course, later Swedish content, Foundations and both vocabulary catalogues retain their source files.

| Checkpoint | Units | Lessons | Exercise instructions | Finnish cues | Scoped forms and senses |
| --- | --- | ---: | ---: | ---: | ---: |
| A | 10–12 | 15 | 130 | 52 | 83 |
| B | 13–14 | 10 | 83 | 39 | 60 |
| C | 15–16 | 9 | 79 | 18 | 49 |
| Total | 10–16 | 34 | 292 | 109 | 192 |

The overlays cover 45 teaching and grammar explanations, 139 example glosses, 64 stimulus presentations, 158 option labels, 1,011 exercise feedback fields and 148 matching fields. The [coverage inventory](../../curriculum/swedish/swedish_a1_extension_localisation_coverage.json) records per-unit denominators. Swedish source text remains in 39 unmodified stimuli and 92 option labels. Accepted responses, models, sentence tiles and the corresponding Swedish-only feedback remain canonical. The 109 separate Finnish cue records include quoted cues and longer English prompts that cannot safely be rendered as Swedish instructions. English remains available when selected and for legacy attempts. No separated cue requires an English-only exception.

Library includes 18 grammar concepts and two spoken-language references. Scoped vocabulary uses the exact occurrence form and sense in the Library and in reached-unit Word Match. The existing contextual Review admission list has no Extension exercises. Existing Review cues and scheduling keep their original contracts.

## Assessment and learner state

The seven unit checkpoints, the Unit 14 direction exchange and all three exit stations have localised instructions, route labels, and available repair text. Five Swedish replies retain their original wording. Their captions and the 14 repair messages follow the current App Language. The exit learns the meeting location only after the question is acknowledged. The two-line update and the time-first task keep their own facts and evidence. Both original routes pass the existing evaluator checks for feasibility, supported responses, independent responses and partial evidence.

The Extension report renders all ten first-sitting capability rows by exercise and dimension. A new Finnish-counterpart attempt records `extension-fi-v1`. Attempts with no marker continue to use English, and switching App Language can render new instructions and feedback around the same frozen cue. Alternate practice adds receipts while the original report continues to use first-sitting outcomes. The SQLite v9 and backup v5 contracts are retained. Historical SQLite v8 restore, current backup validation, draft and pending-feedback recovery, and existing Cards, Review and Word Match tests are part of local verification.

## Editorial status and L04.3

Offline OPUS drafts used the model editions recorded in the [L04.1 handoff](l04-1-swedish-a1-foundations-localisation.md). The editorial pass covered titles, objectives, teaching explanations, scoped senses, grammar references, counterpart cues, checkpoint captions and repairs, cumulative assessment feedback and completion copy. General exercise prose and example glosses need further bilingual review. The inventory remains `needs_review` and records that no independent bilingual review took place.

For L04.3, reuse the canonical-package hash check, stable block IDs and scoped sense keys. Split answer-bearing prompts and assessable source text before translation. Bind first-sitting report copy to evidence IDs, keep existing counterpart revisions readable and verify old attempts at disclosure boundaries before enabling any new cues.

## Verification

- All three targeted localisation and assessment groups passed. The full local workflow passed with 946 Jest tests in 49 suites, 14 vocabulary pipeline tests and 21 Python tests. TypeScript, lint, the localisation check, vocabulary generation and base-revision comparison, and Expo configuration and installed dependency checks passed.
- A disposable iOS simulator exercised all three App Languages, both appearances and increased text size. It displayed comparison, perfect and preterite explanations, dates, timetable, directions, notices, chat, and a scoped Library lookup. The comparison cue remained Finnish after the Translation Language was switched to English. The cumulative meeting reply was hidden before acknowledgement, stayed hidden after process termination and recovery, then appeared in Swedish. The final confirmation time remained withheld. The completed Extension report was readable in Swedish and continued to lesson 17.1. The simulator used synthetic learner state.
- Both production Hermes exports include 124 Swedish and 46 Finnish lessons, 4,000 vocabulary IDs, the existing localisation resources and the new Extension overlays. iOS bytecode grew from 9,154,373 to 9,539,746 bytes (+385,373 bytes). Android grew from 9,158,233 to 9,544,506 bytes (+386,273 bytes).
- Hosted verification is attached to the pull request. The independent language-review queue remains open.
