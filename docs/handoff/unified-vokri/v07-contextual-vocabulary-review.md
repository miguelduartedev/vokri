# V07 Contextual Scheduled Vocabulary Review

## Admission and fallback

Review still selects up to ten existing directional obligations in the existing due order. The initial admission manifest contains six Finnish production prompts and one Swedish production prompt. Recognition remains ordinary Cards in both languages. These are individually validated personal-use admissions with the original `needs_review` provenance.

| Language | Production target | Authored exercise |
| --- | --- | --- |
| Finnish | vesi | `ex.food-and-quantities.coffee-tea-water.recall-vesi` |
| Finnish | maito | `ex.food-and-quantities.coffee-tea-water.recall-maito` |
| Finnish | leipä | `ex.food-and-quantities.food-you-use.recall-leipa` |
| Finnish | omena | `ex.food-and-quantities.food-you-use.recall-omena` |
| Finnish | maanantai | `ex.daily-life.monday-thursday.write-monday` |
| Finnish | ystävä | `ex.people-and-descriptions.people-close-to-you.write-ystava` |
| Swedish | här | `ex.belongings.offer-at-the-door` |

Each prompt elicits the canonical display and dictionary form with a compatible meaning, using an English cue and no supplied target. A matching production encounter and source lesson attempt, explicit enrolment and a due production obligation are required. Finnish *ystävä* needs the nominative production receipt from Lesson 7.2 revision 2. Earlier attempts, previous recognition and the later genitive do not establish that receipt. Swedish *här* needs the taught production promotion. The matching English sense of the handed-over *Här!* remains within canonical “here.”

The Finnish standalone bank offers recognition choices, where the answer is supplied in the options. All 67 records remain available as candidate inventory. Swedish *namn* was excluded because the bare heading omits the canonical article in *ett namn*. *Rätt* has a broader catalogue meaning and the *saknar* sentence assesses a specific inflected form. Other non-admitted records, legacy encounters and changed authored contracts use ordinary Cards when due. [Admission snapshots](../../../src/content/review/contextual-v1.json)

## Mixed Review and recovery

The existing scheduled session reserves both kinds of presentation in one batch. The contextual row stores the exact authored exercise and lesson revision, evaluator version, target and direction, normalisation, source encounter and schedule baseline. The same row retains the draft, first response and feedback, and one optional supported retry. A frozen occurrence uses its immutable admission snapshot after navigation, process relaunch or restore. Future admission revisions should append snapshots and preserve the original keys.

The first objective response and the schedule transition commit together. Correct unaided retrieval invokes Knew It. An explicit keyed miss, including a keyed spelling diagnostic, or a model reveal invokes Again. The original course modality stays in the receipt. An English meaning cue at these individually admitted prompts still requires independent retrieval of the entire target. Unkeyed alternatives leave the obligation due. The next selection of that direction uses a flashcard until an ordinary first-pass rating changes the schedule. The retry retains its supported evidence and leaves the schedule alone. No Almost rule was admitted. Opposite-direction pending behavior comes from the existing scheduler. Course attempts and Cards self-rating records remain independent.

The mixed summary counts first-pass directions, distinct words, objective outcomes, Cards self-ratings, supported retries, ordinary revisits and outstanding distinct due words. Review still uses its existing activity timer and shares the existing Cards session slot with Learn New. Course and Review can remain open independently.

## Persistence and verification

SQLite v7 adds the contextual occurrence table transactionally. Backup envelope v4 carries it alongside all existing learner tables. Versions 1–3 are validated against their original schemas before staging, and v3 migration preserves learner rows without creating historical contextual receipts. Strict validation checks the frozen prompt, attempt and occurrence ownership, original raw answer, assisted practice, scheduler inputs and result, and the final directional projection when no later rating supersedes it. The tests reject changed prompts, changed objective actions and wrong due times. An injected schedule-write failure rolls back the objective receipt and preserves the draft. [Store checks](../../../tests/contextual-review.test.ts) · [Backup checks](../../../tests/backup.test.ts)

On the disposable iPhone 15 simulator, the Finnish batch restored a partial `lei` draft after process termination. The running app graded `leipä` with Metro stopped. After Metro was restarted for the development bundle, another process relaunch restored the same objective receipt and schedule, and the final summary showed one objective success and three Cards self-ratings. The Swedish batch restored a keyed miss for `har`, then recorded `här` as supported practice. Its summary showed one objective miss and one Cards self-rating. Both resulting simulator snapshots passed strict validation.

Local verification covered 837 Jest tests, 14 vocabulary pipeline tests, course inventory validation, TypeScript, lint, seven mocked device-tool tests, Expo config, dependency parity and all 20 Expo Doctor checks. Both production Hermes exports include the 92 lessons, 1,352 steps, 1,092 packaged exercises and 67 Finnish Review variants. [Hosted Mobile foundation verification](https://github.com/miguelduartedev/vokri/actions/workflows/mobile.yml?query=branch%3Acodex%2Fv07-contextual-vocabulary-review)

The admission set is intentionally small. Recognition continues through ordinary Cards, and unresolved natural answers remain due. A standalone physical iPhone cold launch and restore with this build are V08 checks.

## V08 personal iPhone release

1. Start from the merged, green V07 commit. Rehearse the v6-to-v7 migration and v3-to-v4 backup workflow on disposable data before working with the phone. Preserve an external full pre-update backup from **Settings → Backup & Restore** and verify the exported file outside the app. Retain the current installation, cached Release and receipt until the in-place update is acknowledged.
2. Select the intended phone in Xcode. Use the existing Personal Team, Apple Account, bundle ID and application identifier prefix. Set the iOS build number above the installed and receipted build. Build and verify the standalone ARM64 iPhoneOS Release and its Hermes bundle, both catalogues and all 92 lessons. Use the established in-place update workflow from the installation runbook. Advance the pinned renewal payload and receipt only after device acknowledgement and identity readback.
3. On the authorised device, compare the pre-update learner inventory with the upgraded install, including schedules, both languages, active attempts, personal words, collections and study goals. Verify a standalone cold launch in airplane mode, an ordinary Card and a contextual prompt when eligible, saved pending feedback after relaunch, and an external v4 backup. Use disposable inventory for restoration checks. Verify the receipted Release digest and actual provisioning expiry, then retain the existing weekly renewal workflow. [Personal iPhone installation runbook](../vokri-cards/personal-ios-installation.md)
