# V06B · Everyday Actions and People and things

Finishing the second unit in either course unlocks its third unit from Home, Course or the preceding lesson summary. Finnish continues from **Questions and no**. Swedish continues from **Introduce a classmate**. Both manifests advance from revision 4 to 5. Individual recovery revisions remain 2 for the opening lesson and 1 for all subsequent lessons.

| Content | Lessons | Ordered steps | Optional notes | Packaged exercises | Exercises per route | First responses per route | Estimated minutes |
|---|---:|---:|---:|---:|---:|---:|---:|
| Finnish Unit 3 | 6 | 114 | 4 | 81 | 81 | 91 | 55–77 |
| Swedish Unit 3 | 5 | 56 | 1 | 48 | 43 | 45 | 34–49 |
| Finnish through Unit 3 | 16 | 266 | | 190 | 190 | 227 | |
| Swedish through Unit 3 | 15 | 167 | | 144 | 127 | 143 | |
| **Combined** | **31** | **433** | | **334** | **317** | **370** | |

The new Finnish and Swedish exercise counts, in choice, text input, token, transformation and matching order, are **27/16, 32/23, 10/4, 4/4 and 8/1**. Finnish boards contain 18 pairs and the Swedish board contains three. Five separate Finnish records bring the unscheduled Review bank to 20. Swedish retains the nominated *här* and *saknar* prompts within the course package. [Finnish package](../../../src/content/course/fi-everyday-actions.json) · [Swedish package](../../../src/content/course/sv-people-and-things.json)

## Teaching and assessment

The parity tests read the two manuscripts and the Swedish allocation CSVs. They compare lesson steps, teaching text, feedback, responses, choice IDs, matching endpoints, intact tiles and target references against the records that ship. The Finnish manuscript and package now give participation-based recap copy in all six lessons. The final recap directs learners to the Library. Both manuscripts retain their editorial status of `needs_review`. [Parity and allocation tests](../../../tests/unit-three-content.test.ts)

Finnish teaches 17 productive and five receptive roles. Each of the 14 I-forms enters alongside its dictionary verb. *Nyt* and *ehkä* acquire their first formal encounters at **now-maybe** in 3.4 under their original identities. Seven phrase families and three grammar concepts enter the Library. Negation and yes/no questions link back to Unit 2. The optional notes cover five casual forms. Supplied *apua* and *ruokaa* stay outside independent lexical assessment.

The nine ordered turns F11–F19 sample not knowing, wanting to go, permission, needing help, coming towards a friend, a negative language statement, studying Finnish, recognising ability and connecting ideas. Each turn retains its actual response mode. Arranging *En tiedä,* / *mutta* / *voin kysyä.* records one guided capability with zero lexical observations. Participation can complete through acknowledged reveals.

The 61 Swedish ledger rows comprise 19 introductions, two promotions, 39 reinforcements and one supplied book label. Of the reinforcements, 29 link directly to a manuscript target and ten belong to the available pool. The four definite forms enter under their existing noun IDs at the two teaching steps in 3.3. The stock through Unit 3 is 63 distinct words, 39 productive and 24 receptive. *Här* becomes productive at the handover in 3.1. The separate verb form *har* enters receptively there and becomes productive in 3.2. The 23 newly taught forms include the four definite nouns. The final lesson introduces zero forms.

*Kortet. Rumet.* gives a positive observation for *kortet* and leaves *rummet* unverified. A full stop or line break separates the ordered labels. Raw input survives a retry or restore. A wrong article can still identify the object. A correct known noun can still locate it at the wrong desk. Only the receptive turn with a neuter antecedent scores referring *det*. Referring *den* remains a grammar target.

At the concert hall, Bo needs the key at the learner’s desk. At the swimming pool, Mira needs the payment card at the other desk. Claim slips first appear after both typed noun turns. All five turns contribute to the stronger handover statement on one fresh attempt. Reading, recipient and location evidence remain distinct from noun-form assistance. Two accurate statements communicate availability. A task that asks for *men* also checks the connective.

## Persistence and verification

The application uses the existing SQLite v6 schema, 16 learner tables and v3 backup envelope. Staging replays the selected route and compares each saved outcome, including the two labels and dimension-specific assistance. The restoration fixtures cover partial construction and matching, Finnish negative feedback and checkpoint boundaries, partial labels, claim-slip disclosure, the pool route and completed units. Explicit Cards enrolment and rating remain separate. [File-backed restore tests](../../../tests/backup.test.ts)

Two disposable iOS 17 simulators started from a populated V06A.2 database with 22 attempts, 254 submissions, 20 lesson completions and 142 encounters. Home recommended Unit 3 in the selected language. Strict staging accepted the original database and both post-walkthrough databases. Earlier history, Cards schedules and goals survived.

| Automated native walkthrough | Observed result |
|---|---|
| Finnish, iPhone 15 (393 pt) | 93 submissions across all 91 decisions. The runner corrected *en tiedän* and *Menen nyt* in the waiting-friend scenario. Process termination preserved an unfinished board, a token draft, pending negative feedback and the first checkpoint answer. All nine checkpoint turns completed with four independently typed answers, three recognition answers, one transformation and one guided construction. |
| Swedish, iPhone SE (375 pt) | 52 submissions across 50 distinct decisions on both routes. The concert hall earned the full written-handover statement. At the pool, revealing the first noun supported the later known form while location and recipient remained independent. Restart preserved partial two-label feedback, the typed mentions, the pre-disclosure boundary and the alternate route. With Metro stopped, the app graded another known-key and location response. |
| Projections and time | Progress showed 6/6 Finnish and 5/5 Swedish lessons complete. The units showed 22 and 20 reached words respectively. Reading the authored grammar pages accrued Library time. The two runs recorded 454,605 ms of Finnish Course time and 863,112 ms of Swedish Course time. These timings reflect automated input. |

![Six simulator captures showing Finnish correction, guided construction and completion, and Swedish larger text, partial label feedback and parallel-route completion](v06b-simulator.jpg)

Local verification passed with the pinned toolchain and a clean install: 551 Jest tests, including 229 in the course validation command, plus 14 vocabulary pipeline tests and seven Python installer guards. TypeScript, lint, vocabulary reproducibility and identity checks, Expo configuration, SDK compatibility and all 20 Expo Doctor checks passed. Both production Hermes exports contained the 31 lesson IDs, 433 step IDs, 334 exercise IDs, 20 Finnish Review-bank IDs and all 4,723 distinct strings and keys from the eight course assets. Native interaction was tested on iOS. Android verification covered the production export. Human usability, accessibility and first-pass duration trials remain open.

## Next milestone

V06C can encode Finnish **Where Are You?** and Swedish **Your everyday life** from their respective Unit 4 manuscripts. Preserve exact teaching forms and earlier lesson recovery revisions, and verify each unit’s actual retrieval and checkpoint contracts. [Finnish Unit 4](../../curriculum/authoring/unit-04-where-are-you-complete-specification.md) · [Swedish Unit 4](../../curriculum/swedish/authoring/unit-04-your-everyday-life-complete-specification.md)
