# V05 · Review, Library, practical Progress and Learning time

## From due vocabulary to the next batch

Review reads the active language’s Cards queue on commit, return to focus, foreground and due deadlines. A learner sees a first-review invitation, a caught-up message with the next deadline when known, or the current distinct word count. Session details distinguish directional obligations, the frozen batch, first-pass ratings and optional revisits. A held Review or Learn New session opens with its own mode and phase. Completing a batch displays the words studied, directional ratings, revisits and live outstanding word count. Continue reviewing closes the matching completed summary and creates the next batch in one SQLite transaction. Home, Review and Cards Today retain their own return destinations. [Study and summary](../../../src/cards/Study.tsx) · [Session transaction](../../../src/learning/store.ts)

In the disposable review fixture, three words were due in both directions when the batch froze. Another thirteen reached their deadlines before resumption. The landing showed 16 words and 32 directional cards. Six first-pass ratings completed the original three words. Both the summary and returning landing showed 13 outstanding. Continuing opened one new ten-card batch. A transaction failure and replayed Continue are covered by regression tests. [Regression cases](../../../tests/unified-reference.test.ts)

## Reached vocabulary and reference

Course opens a unit-scoped list inside Cards Discover. Rows match the exact recorded lesson, introduction step, canonical ID, form and sense against the bundled package. Discover groups by language and canonical ID, displays both the catalogue gloss and each taught occurrence, and opens the existing word detail. Add to Cards uses the existing idempotent enrolment. On a fresh Finnish simulator the list moved from zero words to precisely *hei* and *moi* on their introduction. Adding *hei* created one enrolment with zero ratings.

| Hello reference inventory | Finnish | Swedish |
| --- | ---: | ---: |
| Grammar | 5 | 0 |
| Useful expressions | 3 | 6 |
| Spoken-language notes | 1 | 4 |
| Vocabulary after every introduction, in taught forms and senses | 25 | 17 |
| Corresponding canonical Cards items | 24 | 17 |

Library reads definitions and teaching blocks across all ten lessons. Concepts retain their authored identity and source lessons. Vocabulary retains distinct occurrences, including *olen* and *olet* under *olla*, and *heter* under *heta*. Complete explanations can be read ahead. Encountered references appear first. Optional spoken notes count as met after acknowledgement. Search includes target text, meanings and explanations with NFC normalization and meaningful letters preserved. Opening a detail pushes a focused route above the originating screen. Back restores its query and scroll. On the scrolled Finnish vocabulary search the selected result returned at the same 151.7 pt offset. Invalid categories, unknown IDs and stale language routes return to a relevant listing. [Reference projection](../../../src/domain/course/references.ts) · [Native Library](../../../src/course/Library.tsx)

Only a focused eligible reference registers a Library reading interval. The existing tracker owns focus, background transitions, meaningful scroll, 12-second heartbeats and the 180-second inactivity limit. Real simulator reads credited **15,580 ms Finnish** and **3,039 ms Swedish**. The Finnish total held steady while back on the search listing. History browsing also leaves the study clock without a study owner. These measurements are separate from the historical fixtures below.

## What practical Progress can say

Progress uses the scoped manifest, completions, encounters and recorded submissions from lesson attempts. Responses are ordered by time with SQLite insertion order breaking ties. Each exercise or matching pair retains a representative receipt for each classification, modality and assistance combination. Earlier independent work remains available through Show more. Worth revisiting considers the latest observation for each exercise or pair. A reveal, assisted answer or unresolved response can appear there. The wording distinguishes the model, a known mismatch and an unverified answer. Explicit transformation dimensions retain their individual results. [Evidence projection](../../../src/domain/course/progress.ts)

The walkthrough used genuine saved simulator lesson submissions. For example, a Swedish learner wrote *vad heter du* without a hint. A Finnish learner constructed *Sinä olet Leo.* from supplied words. A forced final pair is described as the last available pair. Reveals show the example the learner saw. The unrecognised response *sinua olet leo* remains unverified. The distinction applies even when the lesson has been completed entirely using reveals.

## Historical reading

Course → Your progress → Learning time opens the current local Monday–Sunday week, with Both selected. Week, Month and All time use the existing historical query. Each language column has visible durations and shares a scale based on the largest language bucket in view. Date rows announce their calendar date, scoped durations and goal status. Month weeks clip to the month, tracking coverage and elapsed days. All time uses months through 12 months, quarters through 48 months and years beyond that, initially rendering up to 24 group controls. Groups drill into bounded dates and days. Back preserves the parent period, anchor and filter. [History presentation](../../../src/learning/time/History.tsx)

Daily targets come from the applicable historical period. Goal-off days, untracked days, future days and the current day are outside the completed goal-enabled denominator. A day with zero recorded time inside coverage remains inspectable. A new tracker with no measured time explains when history begins.

| Disposable design fixture through Sunday 29 November 2026 | Finnish | Swedish | Combined | Both goals on completed enabled days |
| --- | ---: | ---: | ---: | ---: |
| 23–29 November | 107 min | 82 min | 3 h 9 min | 3 / 5 |
| November | 528 min | 309 min | 13 h 57 min | 6 / 20 |
| Since 15 June | 73 h 37 min | 51 h 43 min | 125 h 20 min | 65 / 139 |

In the fixture week Finnish reached 4/5 and Swedish 3/5. Course, Cards, Review and Library sum to 91, 51, 20 and 27 minutes. Tuesday totals 48 minutes. Wednesday’s goal is off, Thursday retains its earlier 15-minute target, and Sunday is still in progress. Test-only daily allocations reproduce the published margins. A separate disposable preview fixed the reporting date to Sunday for native acceptance. Production uses the device clock. [Fixture assertions](../../../tests/history-presentation.test.ts)

## Verification and next content

Disposable iOS 17 simulators covered 375, 393 and 430 pt layouts, light and dark appearance, Accessibility Large, native search, category and detail returns, Review resumption and continuation, and period, language and day navigation. The contact sheet includes the native screens. Expo Go supplies the floating tools control. Android verification covered the production bundle. VoiceOver and TalkBack interaction remain unverified. [Simulator contact sheet](v05-simulator.jpg)

With both preview servers stopped, the simulator opened an encountered reference, returned to its filtered vocabulary listing, and navigated from Course through Progress to All time.

SQLite remains at v6 and full backups at envelope v3. The v1, v2 and v3 restoration suites continue to exercise older Cards data, course attempts and measured time. V05 adds no tables, backup fields or scheduled course prompts. The six Finnish Review-bank records remain unscheduled. Verification uses the pinned Node and npm versions, clean install, TypeScript, lint, Jest, vocabulary pipeline and historical identity checks, course validation, Expo config/dependency checks, Expo Doctor, both release exports and seven Python installer guard tests. All 304 Jest tests, 14 vocabulary pipeline tests, seven installer guards and 20 Expo Doctor checks passed locally. Both Hermes bundles contain the ten lesson IDs, 98 exercises and 1,271 distinct authored strings and identifiers.

V06 starts with a complete authored Unit 2 for each language in reviewable unit-sized changes, followed by Units 3–5, Finnish 6–8 and Swedish 6–9. Each batch needs manuscript and allocation parity, stable scoped references, eligible successor navigation, offline play and resume, and assessment evidence checks. Finish with both Foundations exits and their isolated retakes. Later-stage authoring, audio and contextual scheduling remain separate milestones.
