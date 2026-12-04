# V15B.2 — Finnish shopping, weather and dates

**Phase A complete. Phase B requires merged V15B.1.** Authored from `b9e0645`, the merge of PR #77. Units 11 and 12 are encoded and verified with local fixtures. Their production registration, package revision and shared stage/cue integration follow V15B.1.

## Content inventory

| Unit | Lessons | Minutes | Steps | Exercises across both routes | Teaching blocks | Example translations | Swedish exercise cues | Scoped forms and senses |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 11 Shopping and belongings | 5 | 69 | 23 | 21 | 22 | 8 | 3 | 29 |
| 12 Weather, dates and plans | 5 | 71 | 29 | 20 | 33 | 11 | 8 | 57 |
| Total | 10 | 140 | 52 | 41 | 55 | 19 | 11 | 86 |

The packages have 17 typed exercises, including both routes. Main teaching readings range from 40 to 50 words. Separate checkpoint route cards contain 23 words in shopping and 34 in scheduling, including labels and numbers. Measured study time remains an editorial estimate.

Unit 11 moves from singular clothing labels to counted quantities, known plural agreement, genitive price modifiers and a shop exchange. Unit 12 moves from forecasts and weather negation to day-first written dates, two ordinal patterns, future plans with present forms, and fixed duration expressions. The manuscripts preserve Finnish reading texts, choices, tiles and responses, with canonical English teaching copy and separate Finnish and Swedish overlays. Examples and scoped vocabulary glosses follow the counterpart. Bilingual writing cues have English and Swedish wording. Unit 12 also includes optional recognition of a casual chat form.

The packages reconcile exactly against the approved ledger. Unit 11 adds nine productive and eight receptive IDs and promotes `kuitti`. Unit 12 adds 13 productive and 15 receptive IDs and promotes `tunti`, `minuutti` and `myöhässä`. Five additional-form rows teach seven forms. Two of the six form/sense entries on promotion rows are additional spellings. After registration on B.1, the expected inventory is 66 Finnish lessons across 12 units and 271 Finnish lexical identities, with 190 productive and 81 receptive only. The bilingual course will contain 190 lessons, including the existing 124 Swedish lessons.

## Assessment and verification

Both shopping routes separate fit from price, the fitting request from its size, and adjective agreement from noun form. The correction shown before the request supports the affected size observation. The garment phrase is supplied and the later stock probe has new facts. The 11.4 shop reply is an exercise child after the question's feedback.

Both date routes compare an indoor and outdoor slot under the exact weather, duration and cutoff constraints. The proposal and fresh date-in-words probe have separate observations. The latter distinguishes ordinal from month form. The answer keys accept bounded natural alternatives and preserve Finnish vowel distinctions under N1. Unkeyed writing is unverified. Guards and answer fixtures cover route order, cue safety, partial and supported evidence, optional alternate routes and the reply boundary. [Unit QA and route fixtures](../../curriculum/authoring/units-11-12-finnish-coverage-and-qa.md)

Phase A passed manuscript/package parity, type checking, `npm run localisation:check` and 35 targeted Jest tests across the new authoring fixtures and the existing Finnish Foundations and Course suites. The existing localisation command checks the registered baseline. The new suite checks the unregistered overlays directly across locales. Hosted verification runs on the draft. Production, simulator and stored-attempt integration acceptance belong to Phase B. No learner database, shared approval documents or runtime registry changes are part of Phase A.

The curriculum owner's V15A approval applies to these lessons. The package editorial flag continues to track independent review. The date notation and taught noun-case contrasts were checked against public references. Useful follow-up checks are the naturalness of less common typed alternatives and the pacing of the two ordinal and month-name panels. [Kotus date notation](https://kielitoimistonohjepankki.fi/ohje/ajanilmaukset-paivays-ja-vuosiluku/) · [Aalto Finnish course grammar](https://openlearning.aalto.fi/mod/book/tool/print/index.php?id=12556)

## Phase B resume point

1. Rebase `codex/v15b2-finnish-shopping-weather-and-dates` on latest main after V15B.1 merges. Read its implementation handoff and reconcile the four promotions and earlier forms against real introductions. Check the first prerequisite is still `lesson.fi-ext-housing.check-the-key-collection`.
2. Append `fi-ext-shopping.json` and `fi-ext-dates.json` to the existing Finnish Course manifest. Register the matching overlay modules through B.1's Finnish Extension registry and advance the Finnish package revision from 10 to 11. Keep existing lesson revisions. Reuse `finnish-extension-sv-v1` and the four already reserved checkpoint variants.
3. Switch the integration tests to the shipped registry and verify release inventories, unlock order, Foundation history, route/cue recovery, original completion evidence, and SQLite v9 / backup v5 compatibility. Run the full local workflow and both production Hermes exports, and complete native checks with disposable simulator data. Mark the PR ready only after this verification.
