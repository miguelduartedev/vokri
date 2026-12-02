# V12B.4 Swedish A1 Extension completion

**Base `3034501` · Unit manuscript revisions 1.0 · `needs_review`**

Swedish now has **80 playable lessons in 16 units**. A1 Extension contains 34 lessons in seven units, with 451 estimated study minutes. Finnish retains 46 lessons in eight units. Swedish Course package revision is 13.

## Inventory and allocation

| Unit | Lessons | Minutes | Steps | Packaged exercises | First-route exercises | First-route responses |
|---|---:|---:|---:|---:|---:|---:|
| 15 Sweden in everyday notices | 4 | 53 | 25 | 31 | 26 | 28 |
| 16 Friends and digital life | 5 | 69 | 37 | 48 | 38 | 41 |
| **New** | **9** | **122** | **62** | **79** | **64** | **69** |

Unit 15 requires the final Unit 14 lesson. Unit 16 requires the final Unit 15 lesson. All nine use the approved semantic IDs. Record-level parity tests check ordered steps, exercise records and all teaching forms against V12A. Unit 15 adds six productive IDs and six receptive IDs, and promotes `plats`. Its forms account for 11 productive and seven receptive form/sense encounters. Unit 16 adds 11 productive IDs and nine receptive IDs, promotes `ändra` and teaches the positive-agreement sense of `också`. Its forms account for 21 productive and ten receptive form/sense encounters. Final Swedish allocation is **288 canonical IDs, 189 productive and 99 receptive**. Both catalogue packages and all earlier Course packages match main. [Unit 15 manuscript](../../curriculum/swedish/authoring/unit-15-sweden-in-everyday-notices-complete-specification.md) · [Unit 16 manuscript](../../curriculum/swedish/authoring/unit-16-friends-and-digital-life-complete-specification.md)

## Checkpoint and exit assessment

- Both Unit 15 routes and their exact notices are implemented. The closing-time turn independently samples opening-hours reading so a correct venue selection alone cannot establish that fact. Cost, booking requirement and independent confirmation are separate. A wrong selection is corrected before continuing. Booking or date/time help is scoped to the affected parts of the later confirmation.
- The Unit 16 micro-chat uses its own facts and reply. Saturday at 16.00 is confirmed in the primary variant. Friday at 18.00 remains tentative in the alternate. The reply is gated through proposal feedback.
- Three exit stations use eight responses after the opener. The visit is corrected before reading its booking rule. The service is corrected before the location question. The friend’s answer stays hidden until that question is acknowledged. A learner can use the question model and still interpret the new reply independently. The final English fact strip opens after the reply-reading feedback is acknowledged. The two-line update checks booking, place and time separately. Known responses with the wrong venue preserve the correct time. A separate time-first probe changes the person and time. The existing per-line key support now accepts a two-line answer and retains evidence for a keyed line when the other line is unverified.
- The first sitting retains `extension-primary` across the opener and all stations. Individual practice supplies all four `extension-parallel` containers with changed facts, then alternates on further practice of that station. Ledger and backup coverage preserve the original completion, existing receipts, route, drafts, disclosures, feedback and unrelated learner data. SQLite remains at version 8 and the backup envelope at 5.

## Completion and capability report

Extension participation requires every one of the 34 lessons, the opener and all three exit station acknowledgements. Reveals permit completion. The original exit report shows separately what the learner understood in writing, wrote independently, practised with support, should revisit or has yet to verify. Later practice appends receipts. Foundations completion and first-sitting evidence retain their original scope. The final Course screen identifies both completed stages and offers the Extension summary. A2 lessons are not available. The report samples written tasks and excludes oral ability, pronunciation and later retention.

## Simulator and local verification

On a disposable iPhone 15 simulator with Expo Go and synthetic history, read a notice’s intended group, typed a completed reservation, identified a tentative reply, corrected a late service and sent a two-line update. Actual app termination and relaunch preserved pending question feedback with the meeting reply still withheld. The reply opened on acknowledgement, and the English summary remained hidden through reply-reading feedback. A second termination and relaunch preserved pending final word-order feedback. Finishing displayed the original written exit report and the Course screen showed both stages complete. Captures include `04-withheld-reply-restored.png`, `06-two-line-update.png`, `07-final-feedback-restored.png`, `08-completed-extension-report.png` and `09-course-stage-complete.png`.

The full local workflow passed catalogue and base-identity checks, TypeScript, lint, 883 Jest tests, 14 vocabulary pipeline tests, 13 Python vocabulary checks, eight device-tool checks, public Expo configuration and the locked Expo SDK compatibility check. Both production Hermes exports include all 126 playable lesson IDs and every new step, exercise and variant ID. The checkpoint backup test also imports a revision-12 Unit 14 draft and compares Cards, Review, Word Match, study-time and Course data across current restores.

## V12C checks

Review the complete Swedish sequence, especially the Foundations-to-Extension handoff and the transition from Unit 14 into public notices. Walk the exit from an existing learner backup with a mixture of independent work and reveals. Confirm the original stage report after alternate practice and verify that the Course and Home cards offer the correct summary. Review natural Swedish alternatives and timing across both routes with a learner. Editorial review and real learner pacing remain open.
