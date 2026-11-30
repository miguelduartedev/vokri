# V06A.1 · Finnish People & Things

Finishing Finnish Hello unlocks **This, that, it** on the next visit to Home or Course. Learners can also enter it directly from the Hello completion screen. Finnish now has ten playable lessons across two Foundations units. Swedish has five in Hello. The two courses contain 211 ordered steps and 160 exercises, including the alternate Swedish checkpoint.

## Playable inventory

| Lesson | Required steps | Optional notes | Exercises | First responses | Estimated minutes |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2.1 This, that, it | 17 | 1 | 11 | 13 | 6–9 |
| 2.2 Who is that? | 19 | 1 | 13 | 19 | 9–13 |
| 2.3 Finnish and English | 20 | 0 | 13 | 16 | 9–13 |
| 2.4 Where you live | 13 | 0 | 9 | 9 | 5–8 |
| 2.5 Questions and no | 16 | 0 | 16 | 16 | 12–18 |
| **People & Things** | **85** | **2** | **62** | **73** | **41–61** |

The route contains 19 multiple-choice, 29 text-input, six construction, three transformation and five matching records. Matching accounts for 3, 4, 4, 3 and 2 first decisions respectively. E09–E16 are the final eight children of 2.5. R01–R09 have separate IDs, originating lessons and future eligibility conditions. They bring the Finnish unscheduled Review bank to 15. The package retains the manuscript's `needs_review` status. The time estimates are editorial. [Manuscript](../../curriculum/authoring/unit-02-people-and-things-complete-specification.md) · [Playable package](../../../src/content/course/fi-people-and-things.json) · [Record-level parity tests](../../../tests/people-and-things-content.test.ts)

## What the learner encounters

| Allocation | New items |
| --- | --- |
| Productive vocabulary · 17 | ei, se, hän, tämä, tuo, mikä, kuka, puhua, asua, ihminen, mies, nainen, lapsi, suomalainen, kieli, suomi, englanti |
| Recognition vocabulary · 7 | me, te, he, ystävä, miten, hyvin, maa |
| Expressions · 6 | `phrase.mika-tama-on`, `phrase.kuka-han-on`, `phrase.puhun-language`, `phrase.puhutko-suomea`, `phrase.asun-suomessa`, `phrase.en-puhu-language` |
| Grammar · 5 | Demonstratives, kuka/mikä, hän for a person, three -ko/-kö questions, first-person negatives with en |
| Spoken awareness · 2 optional steps | tää/tämä and toi/tuo after the reference examples, colloquial se/hän after B02 |

All 24 new lemmas resolve to the Finnish Cards registry. Course encounters record a form, sense, role and teaching step. For example, 2.3 introduces *suomi* as a language and *Suomi* as a country. The speaking and living expressions subsequently introduce *suomea* and *Suomessa*. The fixed *Puhutko suomea?* in 2.3 gets a productive occurrence in 2.5 with the same phrase ID. The pronoun *et* appears for recognition. Library vocabulary and unit-scoped Discover use actual encounters. The Cards catalogue gloss appears alongside the taught senses, including the broader catalogue gloss for *englanti*. Adding a word is an explicit, idempotent enrolment.

Grammar and expression details can be read ahead. Source lessons remain visible across units. Reading a detail accrues Library time and leaves the course cursor and encounters intact. Active lessons use the existing Course timer. Completion screens, browsing and Progress retain their existing timing boundaries.

## Answers and evidence

Finnish N1 and the manuscript's finite answer sets apply. *Tama* gets the authored letter correction for *tämä*. *Puhun suomi*, *asun suomea*, *puhunko suomea* and *en puhun suomea* receive the task-specific corrections. The productive speaking and negative tasks accept the listed alternatives with *Minä*. Unlisted text remains unverified and gets the authored example. The first response, raw answer and assistance on a retry survive recovery.

B04 records cued retrieval. The same distinction applies when C09 supplies *puhun*, E02 supplies *olet*, and E03 supplies *puhutko*. E14 asks for the question without that cue. D07 records writing two personal facts. E16 records arranging four intact supplied sentences. Both carry capability evidence with an empty scored-target set. E05, E06 and E15 score the negative construction while retaining the supplied language or location. Practical Progress describes the actual response and whether the learner used support.

Matching gives feedback on the selected pair. Reveals use the relevant part of the authored answer key. Board-wide explanations can appear when the board is complete. This preserves the evidence for a later independent pair. The last forced match and a corrected mismatch retain their support flags. Visiting the required teaching and responding to every required task, including explicit reveals, completes the unit. The five completion passages now describe practice and point to available learning opportunities. The authoritative manuscript carries the same copy corrections.

## Progression, storage and the next unit

Each language manifest orders its playable units. Each unit owns its lessons, completion copy and bank. The full-course lookup resolves recommendations, routes, receipt validation, Library sources and practical evidence. The unit lookup supplies the local lesson number, completion count and reached vocabulary. Both the entry route and the transactional start check prerequisites. A completed Hello summary remains accessible after starting People & Things. [Registry](../../../src/domain/course/index.ts) · [Learner store](../../../src/learning/course-store.ts)

The Finnish package revision is 4 and Swedish remains at 3. Each original opening retains recovery revision 2. The other Hello lessons and the five new lessons use their individual revision 1 contracts. SQLite v6, its 16 learner tables and full backup envelope v3 continue in service. Restoration replays responses against the resolved lesson within its language and unit. File-backed tests include v1/v2 imports, a V05 v3 Hello-only snapshot and current snapshots containing a typed draft, a partial construction, a matching board, pending transformation feedback or a partially completed checkpoint. The restored inventories include existing Swedish attempts, Cards schedules, study-time receipts and historical goals. [Restore tests](../../../tests/backup.test.ts)

For V06A.2, encode **Swedish Unit 2 only** from its Swedish manuscript and allocation ledger. Append its package to the Swedish manifest, reference previous targets by ID, and set its first lesson prerequisite to Swedish Hello's final lesson. Check each occurrence, answer contract and checkpoint against that manuscript. The shared runner, database and timers already handle a second unit.

## Verification

A native accessibility harness played all five lessons on a disposable 375-point iPhone SE running iOS 17. It responded to every exercise through the app controls, read both optional notes and completed the eight-child checkpoint. The 73 first-response opportunities produced **75 submissions** with two retries. Receipts contained 67 accepted responses, five reveals, two authored near misses and one matching mismatch. Terminating Expo Go and relaunching restored the exact cursor, draft, presentation, assistance and response count for a typed answer, partial board, partial construction, pending negative-transformation feedback and the fourth checkpoint child. The captures show native light and dark appearance and Accessibility Large. This was an automated native walkthrough. Human screen-reader and novice pacing trials remain open.

The upgrade used disposable V05 databases. One contained an unfinished Finnish opening attempt. A second combined completed Hello attempts from the earlier native walkthrough with V05 Cards and measured-time data, then V05 opened it and committed a Library reading interval. The update preserved the original course rows, Swedish state, Cards data and schedules. The new route accrued 326,455 ms of Finnish Course time. A subsequent reference read accrued 4,374 ms of Finnish Library time. Course browsing and viewing Progress added no Course time during that check. A separate V05 calendar fixture retained 167 historical day targets, 388 duration rows and its 20-minute goal. The strict staging validator accepted the final native database and all three V05 fixtures. With Metro stopped, the already-loaded app started 2.1, graded its first exercise locally and advanced.

Node 24.22.2 and npm 11.19.1 passed clean installation, TypeScript, lint, 389 Jest tests, 14 vocabulary pipeline tests and seven Python installer guards. Course validation includes the manuscript audit. The vocabulary validator and both ordinary and historical identity checks passed for all 4,000 catalogue entries. Expo public config, SDK dependency checks, all 20 Doctor checks and both production Hermes exports passed. Both exports contained 2,240 distinct content strings and identifiers across all five course JSON files, including all 15 lessons, 211 steps, 160 exercises and 15 bank IDs. Android verification used its production export. No personal-device build or installation was performed.

![Six native views from the 375-point iPhone SE walkthrough](v06a1-simulator.jpg)
