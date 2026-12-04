# V15B.4 — Finnish A1 Extension completion

## Authoring checkpoint

Units 15 and 16 are authored and encoded on the V15B.2 baseline from PR #78. V15B.3 is the merge dependency for runtime registration. The packages, coverage checks and report resources in this draft are ready for reconciliation. The app still exposes the merged Unit 1–12 inventory. The curriculum owner's approval covers personal use, including the bounded person-role and object-case teaching. Independent bilingual and teacher certification has not been performed.

| Unit | Authored lessons in sequence | Minutes | Steps | Exercises across routes | Main reading by lesson, words |
| --- | --- | ---: | ---: | ---: | --- |
| 15 · Work and professions | Read a workplace schedule, Ask who gets an item, Say who sent an item, Write a clear handover, Arrange a shift change | 74 | 24 | 22 | 58, 58, 61, 69, 46 per route |
| 16 · Everyday tasks and arrangements | Choose a way to finish an errand, Say whether you will finish reading, Send a two-part update, Check missing details before a handoff, Complete an everyday arrangement | 81 | 27 | 37 | 66, 52, 67, 68, 77 across the two main cards per route |

Reading counts use distinct main Finnish stimuli and include numeric times and headings. Short embedded replies are separate. The completed Extension plan has 40 lessons and an estimated 582 minutes. [Work manuscript](../../curriculum/authoring/finnish-extension/unit-15-fi-ext-work-complete-specification.md) · [Arrangements manuscript](../../curriculum/authoring/finnish-extension/unit-16-fi-ext-arrangements-complete-specification.md)

Unit 15 progresses from shifts and breaks through recipient and source contrasts, the receive sense of saada and its past form sain, and clear requests using vaihtaa vuoroa. Unit 16 progresses from booking notices to bounded active singular object choices and a coordinated past/next-step update. In the taught reading examples the whole-object form can convey a planned endpoint in the future. Partitive is used with ongoing reading without a stated endpoint, under negation and in the retrieved quantity expressions. Broader case and verb-governance rules remain outside this milestone.

The two packages add 19 productive and 15 receptive catalogue IDs, promote saada and kesken, teach ten additional-form entries and two additional spellings in promotion rows, and include the approved workplace sense of vaihtaa. Kesken was first taught for recognition in Unit 9. After integration, the planned total is **86 Finnish lessons in 16 units, 337 formal identities (230 productive and 107 receptive only), and 210 bilingual lessons**, including 124 Swedish. All IDs resolve to the existing catalogues.

All authored material has English, Swedish and Finnish presentation. There are 102 teaching blocks, 30 Swedish counterpart exercise cues, 63 scoped word/form senses and nine Library references. Finnish sources, replies, target forms and model answers stay Finnish. Lessons 15.4 and 16.3 use private model comparison with translated checklists. They record participation without automatic correctness or mastery claims.

## Assessment and first-sitting report

Both Unit 15 routes have four turns. The later shift fits the schedule, the request has its own counterpart fact, and the reply binds actual approval and the recipient independently. The final source probe uses a separate message and distinguishes the intended person from its case marking.

The two cumulative routes each have ten turns across the reserved opener, choose, ask and confirm containers. Only the reply-reading exercise contains the Finnish meeting reply. The confirmation card is available in the next container after reply feedback is acknowledged. The two final probes use fresh source and reading facts. The eleven report rows have stable observation IDs and specific revisit lesson IDs. These rows cover slot, intention, booking time, past event, past form, missing-place inquiry, reply comprehension, confirmed place, revised time, source form and bounded object form. Use the existing written-evidence labels and original completion-attempt receipt. [Route and disclosure QA](../../curriculum/authoring/finnish-extension/units-15-16-finnish-coverage-and-qa.md) · [Multilingual report resource](../../../src/i18n/course/finnish/extension/report.json)

## Authoring verification

TypeScript, lint and the existing localisation validator passed. The focused run passed 29 tests across the new authoring packages, earlier Finnish Extension units, Foundations readiness and Swedish Extension. A separate run passed the eight authoring tests plus all 103 backup tests. The draft's hosted check covers the current registry and the isolated authoring tests. Integrated production exports, on-device interaction and first-sitting receipt recovery are pending registration after V15B.3.

## Resume after V15B.3 merges

1. Rebase this worktree onto the merged V15B.3 main and read its handoff. Reconcile the end prerequisite, menin and eilen, because and invitation practice, and both spatial postpositions against the actual Unit 13–14 teaching. The entry remains **lesson.fi-ext-visits.settle-a-visit**.
2. Append the two unit packages to the Finnish manifest and their overlays to the authored registry. Advance the Finnish package revision from 12 to 13. Update structural coverage to eight Extension units and 40 lessons and overall coverage to 210. Adapt previous inventory tests to assert their historical milestone scope.
3. Configure the Finnish assessment in the existing language-scoped Extension plan. Use the reserved step IDs and eleven sample rows. Build the report from the original completion attempt, reuse the existing status labels, and make the specific revisit destinations available in the report. Link the Finnish Extension and Foundations summaries separately from Home and Course. Permit alternate practice on choose, ask and confirm only. Keep the primary route across the original sitting. Where necessary, update stage-practice routing and backup validation together, retaining all legacy markers and Swedish original receipt behaviour.
4. Verify the actual registered runtime with synthetic state. Check the original report with partial and supported evidence, repeated alternate practice, and a separate Finnish Foundations summary. Reopen SQLite mid-question, with question feedback pending, at the exposed reply and at the final probes, preserving the original cue language throughout. Verify historical backup readers and monitor the original bounded backup timeout. Run the full local workflow, check both Hermes exports and capture actual in-lesson simulator acceptance where available. Update this document with measured integrated results before making the PR ready.

## Release boundary

V15C should start after all four increments merge. Verify all 210 lesson IDs and 4,000 vocabulary IDs in the release payload and complete physical-device release steps separately under the established receipt and renewal workflow. Confirm real installed build and identity, retain a verified external pre-update backup and compare actual learner data after the in-place update. Check that the Finnish first-sitting report and independent Foundations summary are accessible, and that both exit routes, keyboard, reply disclosure and offline cold launch work with disposable data before real learner acceptance.

Pacing of longer handover messages and natural alternatives outside the bounded keys remain editorial review topics. The material uses original scenarios and the scoped reading contrasts were checked against Kotus. [Kotus object-case guidance](https://kielitoimistonohjepankki.fi/ohje/objekti-han-luki-kirjaa-kirjan-milloin-partitiivi-milloin-ei/)
