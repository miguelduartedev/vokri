# V15B.2 — Finnish shopping, weather and dates

**Units 11 and 12 are playable in Finnish package revision 11.** Phase A began at PR #77. Phase B rebased the same worktree and draft PR onto V15B.1 at `d8d6cac`, the merge of PR #79, and registered both canonical packages and their multilingual overlays.

## Content inventory

| Unit | Lessons | Minutes | Steps | Exercises across both routes | Teaching blocks | Example translations | Swedish exercise cues | Scoped forms and senses |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 11 Shopping and belongings | 5 | 69 | 23 | 21 | 22 | 8 | 3 | 29 |
| 12 Weather, dates and plans | 5 | 71 | 29 | 20 | 33 | 11 | 8 | 57 |
| Total | 10 | 140 | 52 | 41 | 55 | 19 | 11 | 86 |

The packages have 17 typed exercises, including both routes. Main teaching readings range from 40 to 50 words. Separate checkpoint route cards contain 23 words in shopping and 34 in scheduling, including labels and numbers. The study time is an editorial estimate.

Unit 11 moves from singular clothing labels to counted quantities, known plural agreement, genitive price modifiers and a shop exchange. Unit 12 moves from forecasts and weather negation to day-first written dates, two ordinal patterns, future plans with present forms, and fixed duration expressions. The manuscripts preserve Finnish reading texts, choices, tiles and responses, with canonical English teaching copy and separate Finnish and Swedish overlays. Examples and scoped vocabulary glosses follow the counterpart. Bilingual writing cues have English and Swedish wording. Unit 12 also includes optional recognition of a casual chat form.

The packages reconcile exactly against the approved ledger. Unit 11 adds nine productive and eight receptive IDs and promotes `kuitti`. Unit 12 adds 13 productive and 15 receptive IDs and promotes `tunti`, `minuutti` and `myöhässä`. Five additional-form rows teach seven forms. Two of the six form/sense entries on promotion rows are additional spellings. Runtime introductions confirm 66 Finnish lessons across 12 units and 271 Finnish lexical identities, with 190 productive and 81 receptive only. The bilingual Course contains 190 lessons, including the existing 124 Swedish lessons.

## Assessment and verification

Both shopping routes separate fit from price, the fitting request from its size, and adjective agreement from noun form. The correction shown before the request supports the affected size observation. The garment phrase is supplied and the later stock probe has new facts. The 11.4 shop reply is an exercise child after the question's feedback.

Both date routes compare an indoor and outdoor slot under the exact weather, duration and cutoff constraints. The proposal and fresh date-in-words probe have separate observations. The latter distinguishes ordinal from month form. The answer keys accept bounded natural alternatives and preserve Finnish vowel distinctions under N1. Unkeyed writing is unverified. Guards and answer fixtures cover route order, cue safety, partial and supported evidence, optional alternate routes and the reply boundary. [Unit QA and route fixtures](../../curriculum/authoring/finnish-extension/units-11-12-finnish-coverage-and-qa.md)

The registered runtime uses the existing `finnish-extension-sv-v1` marker. The regression fixtures traverse the complete Finnish prerequisite chain, reopen a SQLite database with active Swedish-cued drafts and pending feedback, and check original completion receipts after alternate practice. The Finnish Foundations summary remains available. Finnish A1 Extension remains incomplete through Unit 12. Earlier lesson revisions, Swedish content, SQLite v9 and backup envelope v5 were preserved. Current backup header assertions follow the manifest revision. Historical snapshot restore retains the original frozen cue and evidence.

### Local and native verification

- The full local workflow covers TypeScript, lint, localisation, vocabulary base-revision checks, Jest, the Node vocabulary pipeline, Python tooling, and Expo configuration and locked dependency validation. The registered-package localisation check includes all four available Finnish Extension units. [Coverage inventory](../../curriculum/finnish_a1_extension_localisation_coverage.json)
- Both production exports directly contain all 190 playable lesson IDs and 4,000 vocabulary IDs in Hermes bytecode v99. iOS is 11,208,200 bytes, up 109,844 from V15B.1. Android is 11,212,383 bytes, up 111,424.
- The production iOS bundle launched on a dedicated iPhone 15 Pro simulator using the V15B.1 native Release shell and synthetic learner state. Home showed the new shopping and appointment lessons and the separate Foundations summary. SQLite readback confirmed pending shopper feedback, the Swedish marker, and the original appointment route and draft after process termination and a counterpart preference change. The simulator asked for confirmation on the lesson deep link and Computer Use access to Xcode was denied. The in-lesson tap-through and keyboard layout remain unverified. The automated registered-runtime tests exercised those lesson transitions and checked the frozen Swedish cue and shop reply boundary.
- Hosted verification is attached to PR #78. The completion report records its observed status.

The curriculum owner's V15A approval applies to these lessons. The package editorial flag continues to track independent review. The date notation and taught noun-case contrasts were checked against public references. Useful follow-up checks are the naturalness of less common typed alternatives and the pacing of the two ordinal and month-name panels. [Kotus date notation](https://kielitoimistonohjepankki.fi/ohje/ajanilmaukset-paivays-ja-vuosiluku/) · [Aalto Finnish course grammar](https://openlearning.aalto.fi/mod/book/tool/print/index.php?id=12556)

## V15B.3 integration

Start on merged V15B.2. Unit 13 begins with `lesson.fi-ext-past.say-what-happened`, following `lesson.fi-ext-dates.choose-an-appointment`. Keep the taught calendar anchors, quantity stems and earlier housing location forms available for retrieval. Append the two reserved units through the existing Finnish stage and overlay registries, reuse the reserved variants and Swedish marker, and advance the Finnish package revision from 11 to 12. Keep Unit 16's cumulative exit and stage report for V15B.4.
