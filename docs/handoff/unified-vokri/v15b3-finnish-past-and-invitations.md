# V15B.3 — Finnish past events and invitations

**Baseline** Main at `e3251ad`, including PRs #79 and #78. Finnish package revision 12 publishes ten more lessons in the existing language-scoped Extension stage. The app now has **76 Finnish lessons across 14 units, 124 Swedish lessons, and 200 playable lessons**. Finnish Extension remains incomplete through Unit 14.

| Unit | Lessons in order | Minutes | Steps / exercises | Main Finnish readings by lesson |
| --- | --- | ---: | ---: | --- |
| 13 · What happened yesterday? | Say what happened, tell a short sequence, fill in a past report, say what did not happen, send a weekend report | 74 | 23 / 19 | 49, 54, 56, 53, then 45 primary / 46 parallel |
| 14 · Food, celebrations and invitations | Choose what to bring, find a place by landmark, answer an invitation, offer another plan, settle a visit | 73 | 23 / 19 | 52, 49, 53, 58, then 43 per route |

The 147-minute estimate covers the first pass. Word counts include timestamps and speaker labels. Unit 13 teaches selected first- and third-singular forms, visited-place contrasts, chronology and three bounded negative past groups. Unit 14 retrieves quantity and partitive frames, adds genitive landmarks and selected postpositions, and progresses from giving a reason to proposing a workable alternative. `takana` and `alla` remain recognition only. [Unit 13 manuscript](../../curriculum/authoring/finnish-extension/unit-13-fi-ext-past-complete-specification.md) · [Unit 14 manuscript](../../curriculum/authoring/finnish-extension/unit-14-fi-ext-visits-complete-specification.md)

## Coverage and assessment

- The ledger adds **17 productive and 15 receptive identities**, promotes `eilen` and `pöytä`, and reserves 16 newly taught forms across 15 added-form rows. The promotion of `pöytä` also teaches `pöydän`. The shipped Finnish inventory now holds **303 identities, 209 productive and 94 receptive only**. All forms resolve to the existing catalogue. Checkpoint lessons introduce zero formal vocabulary.
- All ten lessons have English, Swedish and Finnish presentation. The packages add 118 teaching blocks including 96 example or form glosses, 69 scoped vocabulary form/sense entries, eight Library references, 38 translated exercise instructions and 15 bilingual production cue sets. The Finnish source readings, replies, choices and comparison model stay canonical. [Coverage inventory](../../curriculum/finnish_a1_extension_localisation_coverage.json)
- All four checkpoint variants were exercised. Weekend responses separate event, time, past form, polarity and destination. Visit responses separate item, amount, reason, day, time and reply comprehension. The host’s reply stays on its own turn after proposal feedback acknowledgement. Alternate practice preserves original receipts.
- Lesson 14.4 requires a submitted draft before comparison, with translated checklist items for time, reason, proposal and readable form. It reuses model comparison and records participation. The opt-in `requireDraft` flag affects this lesson only. Tests verify model disclosure, frozen cue and draft recovery, pending feedback and independent reply comprehension after supported writing. [Route QA](../../curriculum/authoring/finnish-extension/units-13-14-finnish-coverage-and-qa.md)

## Verification and limitations

- The registered-lesson tests traverse the full Finnish chain, check the exact lemma/surface/sense allocations, and validate both new checkpoint boundaries. The full local workflow passed with 982 Jest tests in 54 suites, 14 Node pipeline checks and 21 Python checks. Type checking, lint, localisation, vocabulary base-revision checks, Expo configuration and locked dependency validation passed. The backup suite retains its historical fixtures, previous timeouts, integrity assertions and exclusive-operation guard. SQLite v9 and backup envelope v5 are unchanged.
- Both production Hermes v99 bundles contain all 200 lesson IDs and 4,000 canonical vocabulary IDs. iOS is 11,369,747 bytes, up 161,547. Android is 11,373,369 bytes, up 160,986. Both comparisons use the verified V15B.2 release exports.
- The production iOS payload ran in the existing native Release shell on a dedicated iPhone 15 Pro simulator. Home showed the Unit 13 unlock and resumed Unit 14 writing and visit work in all three App Languages. Synthetic SQLite readback after process termination and a preference change preserved the draft, Swedish cue marker, pending feedback and visit checkpoint position. Device Hub interaction was denied. V15C should visually check the multiline keyboard and footer, model/checklist appearance after submission, and the reply on the screen after acknowledging a supported proposal.
- Hosted verification is attached to the implementation PR. The publication report records its observed status.

The owner's V15A approval applies to personal use of these units. The package editorial flag tracks independent verification. Further review can focus on the pacing of the affirmative-to-negative past contrast and useful informal variants beyond the checked invitation keys. [Aalto’s notes on visited places](https://openlearning.aalto.fi/course/section.php?id=1589) · [Kotus guide to postpositions](https://kielitoimistonohjepankki.fi/ohje/post-ja-prepositiot-mista-niita-tulee/)

## V15B.4 integration

Rebase the Units 15–16 worktree onto merged V15B.3. Make `lesson.fi-ext-work.read-a-shift-board` depend on `lesson.fi-ext-visits.settle-a-visit`. Append the reserved work and arrangements packages and overlays, advance the Finnish package revision to 13, and preserve the revisions of all shipped lessons. Retrieve Unit 13’s selected past forms and Unit 14’s reasons, alternatives and landmark forms before independent use. The `fi-work-primary/parallel` and `fi-extension-primary/parallel` route IDs and `finnish-extension-sv-v1` cue marker are already available.

V15B.4 owns the final Finnish exit and first-sitting report. Register them only after the whole 40-lesson Extension and its assessment are playable. Refresh coverage and reconcile to **86 Finnish lessons, 210 total lessons, and 337 formal Finnish identities**. Keep the Finnish Foundations report separately available. [Implementation contract](../../curriculum/finnish_a1_extension_implementation_contract.md)
