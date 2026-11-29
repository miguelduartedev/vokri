# V04 · The Finnish and Swedish Hello units

Home and Course now open ten offline lessons. Both languages use the same runner, checkpoint store and evaluator. Finnish ends with a seven-response practical checkpoint. Swedish ends with a seven-turn written meeting and offers a second meeting for later practice. The stage continues beyond these units.

## Playable inventory

Each row follows the order of the language's manuscript. MC means multiple choice. Matching counts one authored exercise per board. The final column counts a separate opportunity for each pair. Optional teaching notes and private practice count as steps and require no submitted answer.

| Finnish lesson | Steps | MC | Typed | Tokens | Transform | Match | Exercises | Opportunities |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.1 · Hello | 13 | 5 | 4 | 0 | 0 | 0 | 9 | 9 |
| 1.2 · I am, you are | 14 | 1 | 5 | 1 | 0 | 1 | 8 | 9 |
| 1.3 · Your name | 12 | 4 | 3 | 0 | 0 | 0 | 7 | 7 |
| 1.4 · Yes, and a few numbers | 17 | 2 | 7 | 0 | 0 | 2 | 11 | 19 |
| 1.5 · First review | 9 | 3 | 7 | 0 | 1 | 1 | 12 | 19 |
| **Finnish unit** | **65** | **15** | **26** | **1** | **1** | **4** | **47** | **63** |

| Swedish lesson | Steps | MC | Typed | Tokens | Transform | Match | Exercises | Opportunities |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.1 · Meet at the door | 12 | 5 | 2 | 0 | 0 | 0 | 7 | 7 |
| 1.2 · Give your name | 11 | 2 | 2 | 1 | 0 | 1 | 6 | 8 |
| 1.3 · Find out who someone is | 14 | 2 | 5 | 2 | 0 | 1 | 10 | 12 |
| 1.4 · Ask for a repeat or spelling | 15 | 3 | 5 | 1 | 0 | 1 | 10 | 12 |
| 1.5 · Meet a new partner, Workshop | 7 | 3 | 7 | 0 | 0 | 1 | 11 | 13 |
| **Swedish first route** | **59** | **15** | **21** | **4** | **0** | **4** | **44** | **52** |
| Later Library checkpoint | Same final step | 3 | 4 | 0 | 0 | 0 | 7 | 7 |

Together the units contain 124 ordered steps and 98 exercise records. A learner completing each unit once meets 91 exercises with 115 response opportunities. The Swedish bank contains 51 records across both scenarios. Finnish also carries six independent, unscheduled Review choices. Each retains its source lesson, target, recognition demand and future eligibility conditions. The shared editorial state remains `needs_review`. [Finnish source](../../curriculum/authoring/unit-01-hello-complete-specification.md) · [Swedish source](../../curriculum/swedish/authoring/unit-01-hello-complete-specification.md) · [Swedish allocation](../../curriculum/swedish/vocabulary/a1_foundations_lexical_targets.csv)

## Content and navigation

The registry loads ordered language-specific JSON through Zod. Each lesson has a stable parent, prerequisites, ordered steps, scoped exercises and its own recovery revision. Package revision 3 includes both original revision-2 openings and four additional revision-1 lessons per language. Introducing more lessons leaves an existing opening draft, feedback or completion eligible for normal recovery. A reached introduction writes its exact target, form, sense and role. Finnish *olen* and *olet* share *olla*. Swedish *heter* belongs to *heta*, and the later wellbeing step records the productive promotion of *bra*. Incidental words in examples stay outside the encounter table. [Registry](../../../src/domain/course/index.ts) · [Structural and manuscript checks](../../../tests/course-content.test.ts)

Home gives resumable Cards and Course work priority by most recent interaction, with Course winning a tie. A started course can offer its next eligible lesson before due review. Course shows each lesson's state in a compact list. A completed lesson opens its recap. A locked, foreign or unknown URL creates no attempt. One unfinished attempt per language can coexist with a frozen Cards session. The next-lesson action opens the actual successor. Five durable lesson completions establish unit completion, and Back to Course remains available at the boundary.

## Interactions and observations

- **Choice and typing.** Stable choice IDs identify shuffled options. Text receipts retain the original input alongside the deterministic outcome. Comparison preserves word boundaries, significant letters and doubled spelling. Swedish badge greetings and polite repair combinations use finite accepted lists. An unlisted natural reply receives the teaching model and leaves independent evidence unverified.
- **Construction.** The bank gives each occurrence its own identity. Adding, removing and moving occurrences updates the saved construction immediately. Earlier and Later controls work without dragging. A multiword constituent stays intact. The shortest authored sequence enables checking, so the Finnish distractor *olen* may remain in the bank. A successful first construction records guided evidence for the scored target.
- **Transformation.** The source stays visible beside the requested change. Finnish C9 preserves *Leo* and checks the requested second-person pronoun and verb. *Olet Leo* communicates the meaning and leaves the explicit pronoun unobserved. *Sina olet Leo* receives the authored spelling correction. Exact response-specific dimensions can retain partial evidence alongside the overall result. The supplied name earns no recall observation.
- **Matching.** Finnish board sizes are 2, 5, 5 and 8. All four Swedish boards contain three pairs. Each visible page shuffles its columns independently and freezes the presentation. The eight-pair activity uses two groups of four. The learner can start in either column, change selection, deselect, retry or reveal a single relation. Each receipt preserves the initiating side, attempted endpoints, target and sense where scored, response order, assistance and classification. A mismatch concerns the initiating relation. Showing its model can expose the other relation when two remain. A final choice made by elimination records supported recognition. Earlier independent matches keep their original evidence.
- **Participation.** Acknowledged models, optional written pronunciation notes and ungraded private practice can all lead to completion. Finnish C1/C2 record written awareness. C6 and C12 record practical outcomes without crediting every greeting or affirmative synonym. The final checkpoint samples an introduction, two polite functions, person distinction, comprehension of a name question, one number and one affirmative response. The five separate number retrievals in 1.4 provide the broader number evidence. [Evaluator](../../../src/domain/course/interaction.ts) · [Interaction tests](../../../tests/hello-unit.test.ts)

## The Swedish checkpoint

First entry uses Workshop. The learner's badge says Ida. The visitor gives the name Tove, then a clearer note distinguishes Hallin from Hall. After completion, **Practise Library checkpoint** begins a new seven-turn attempt with Olle, Nils and the Lind/Lund distinction. Only acknowledged turns supply their facts to later prompts. The name question precedes the visitor's reply, and the request for help precedes the full clarification.

Each turn has its own practical observation. Giving a bare badge name establishes identity. Reading the clarified badge tests reception. Producing the repair request tests written communication. The stronger unit statement requires seven first-response successes without assistance on one fresh form. Feedback and retries remain separate, and a later practice attempt retains both histories and the original completion row.

## Persistence, restoration and isolation

SQLite remains at v5 and the backup envelope at v2. Original opening cursors keep payload v1. The newer v2 cursors add frozen presentations, occurrence order, partial matching, selected endpoint, per-pair help, checkpoint variant and disclosed turns. Expected attempt, sequence and edit checks reject stale actions. Receipt, cursor, encounter and completion changes commit together through the existing write barrier. Drafts and selector edits save before navigation.

The verifier checks prerequisite ownership, acknowledged optional and required steps, route-specific children and ordered submissions. For a compatible revision it replays presentations and receipts, checks that saved evidence and pair state agree, and verifies the legal disclosure boundary. Historical records retain their pinned outcomes. The reader continues to accept build-6 and build-7 v1/v4 snapshots, V03 v2/v5 snapshots and current v2/v5 snapshots. Restoring content introduced in V04 requires a reader that understands those lessons. Existing checksum, transactional swap and startup journal paths remain in use. [Backup matrix](../vokri-cards/full-local-backup.md) · [Verifier](../../../src/backup/course-validation.ts)

Populated fixtures round-tripped all thirteen tables, including rowids, with a partial construction, transformation draft, partial board, pending mismatch, revealed pair, Workshop, Library and completed units. Damaged token IDs, pair state, variants and disclosure prefixes failed staging. Completing both units on both independent and reveal-only routes preserved all eight populated Cards tables. Course participation schedules no reviews. The existing notification and frozen-session routes remain covered by the navigation suite.

## Native acceptance and verification

A disposable 375-point iPhone SE (3rd generation) running iOS 17.0 completed the five Finnish lessons, five Swedish lessons and later Library practice through the native controls. Both Swedish scenarios recorded seven independent first-response successes in the first walkthrough. In a second walkthrough, the software-keyboard driver entered *en gang till tack* without the Swedish *å*. The saved raw response remained unresolved, the subsequent badge choice retained independent reading evidence, and the recap offered further practice. The strict course-backup verifier accepted the final native database. Database inspection found five completion rows per language, two final Swedish attempts and zero Cards ratings or enrolments in the clean walkthrough.

Expo Go was terminated and reopened with a partial token answer, a transformation draft, a partial board, mismatch feedback, a revealed answer, the name question awaiting acknowledgement, the newly visible visitor reply and a completed-lesson boundary. The saved cursor, sequence and payload were compared across the process boundary. A separate disposable database written by the merged V03 code included bilingual Cards data, an unfinished Finnish opening with the draft *antee*, and a completed Swedish opening. V04 opened it with all thirteen tables and rowids intact. Swedish 1.2 was available and Finnish resumed the same draft.

On the simulator, moving a selected token earlier and later preserved its occurrence ID. Removing and adding it restored the same sequence. At the large accessibility size in dark appearance, the matching board stacked its columns and included the highlighted word in its accessibility label. The software keyboard left the transformation draft and Check answer visible together. The blue gear in the captures belongs to Expo Go. Android verification covers the offline production export. The runs provide no oral-performance or human screen-reader assessment. [Approved interaction frames](https://www.figma.com/design/vJPxcNnHyCOAp57MBh46O7/Finnish-Learning-App?node-id=550-1605) · [Completion reference](https://www.figma.com/design/vJPxcNnHyCOAp57MBh46O7/Finnish-Learning-App?node-id=574-3263)

![Six native screens from the Finnish and Swedish Hello units](v04-simulator.jpg)

Local verification used pinned Node 24.22.2 and npm 11.19.1. The 257 Jest tests include the 232-test baseline, with the Course recap navigation expectation updated for the multi-lesson list. The separate suites cover 14 vocabulary pipeline tests, seven installer guard tests and 20 curriculum checks within Jest. The checks also cover TypeScript, lint, both 2,000-item vocabulary catalogues, historical identities, public Expo config, SDK dependencies, Expo Doctor and both Hermes exports. Both exported bundles contained all ten lesson IDs, 124 step IDs, 98 exercise IDs, six bank IDs and all 1,271 distinct checked content strings. The small Swedish purchase fixture exercises correction and delayed price disclosure using a test-only scenario.

## V05 handoff

Build the unified Review landing with real distinct due counts, partial-batch returns, summary and empty states. Add Course access to reached vocabulary in Discover and an explicit Add to Cards action. Extend reference search and detail with preserved query and return position. Project simple practical progress from first responses, assistance, direction, taught form and capability turn. Keep independent retrieval distinguishable from construction, recognition and supported practice. Contextual scheduling remains a later V07 integration. [Unified delivery roadmap](../../architecture/unified-vokri-architecture-reconciliation.md)
