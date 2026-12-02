# V12B.2 Swedish Extension Units 11–12

**Base `d663c2b` · Unit manuscript revisions 1.0 · `needs_review`**

The Swedish course now has **61 playable lessons in 12 units**. The first Unit 11 lesson requires `lesson.choosing-goods.choose-a-listing`, and the first Unit 12 lesson requires `lesson.sharing-experiences.exchange-a-memory`. Three Extension units are published. The stage remains in progress after Unit 12. Finnish retains 46 lessons across eight units.

## Inventory and scope

| Unit | Lessons | Minutes | Steps | Packaged exercises | Normal-route exercises | Normal-route responses |
|---|---:|---:|---:|---:|---:|---:|
| 11 Experiences and memories | 5 | 66 | 43 | 40 | 37 | 45 |
| 12 Weather and dates | 5 | 64 | 40 | 43 | 37 | 46 |
| **New** | **10** | **130** | **83** | **83** | **74** | **91** |

The authored records reconcile exactly against both static packages and the V12A ledger. Unit 11 adds four directly productive IDs and three receptive IDs, promotes `skriva`, and binds nine productive-form rows, one receptive-form row and the auxiliary sense of `har`. Its 23 lexical form encounters include 19 productive and four receptive encounters. Unit 12 adds 14 productive and four receptive IDs and the productive form `väntar`. Its 20 form encounters include 15 productive and five receptive encounters. Cumulative Swedish allocation is **222 distinct IDs, 147 productive and 75 receptive**. Both catalogues and all previous Course packages match main byte for byte. [Unit 11 manuscript](../../curriculum/swedish/authoring/unit-11-experiences-and-memories-complete-specification.md) · [Unit 12 manuscript](../../curriculum/swedish/authoring/unit-12-weather-and-dates-complete-specification.md)

## Assessment and recovery

- Unit 11 distinguishes actual events from plans, auxiliary `har` from possession, and open experience/current status from a specific dated event. The checkpoint locks Liv or Noor’s reply until the question’s feedback is acknowledged. Noor’s 3 June reply has an authored date gloss and gives supported reading. The report that follows uses a different actor and action. Its keys can preserve correct event, actor or date evidence after an error on another axis.
- Unit 12 tracks forecast interpretation, the feasible alternative and communicating the new date and place. A wrong slot is corrected on acknowledgement. The confirmation strip gives the agreed facts in English. A numeric date can be correct while ordinal recall remains unverified. A named destination can establish practical meaning without demonstrating `hit` or `dit`. The later vocabulary probes change the facts.
- Both units complete with their authored answers and with acknowledged reveals. The first route is pinned. Alternate-route practice appends evidence while retaining original completion and prior exposure. Unit 11 names the film *Kvällsljus* and Unit 12 locates the parallel meeting outside the community room. These authoring details preserve the V12A constraints. The checkpoint forecast and calendar are linear text. Wider dates are available in the after-lesson reference.
- Restore regression coverage retains a revision-10 Unit 10 draft, all Foundations evidence, and pending feedback on both new checkpoints across a backup import. It compares previously persisted Cards, Review, Word Match and Course data. SQLite remains at v8 and the backup envelope at v5. The Swedish course manifest is revision 11.

## Simulator and remaining checks

Expo Go on a disposable iPhone 15 used synthetic Course snapshots. On-screen tests covered a typed experience question, a dated follow-up question, a forecast choice, a numeric date, static location and a typed destination. Process termination and relaunch preserved the Unit 11 question model with the reply still hidden. Acknowledging the feedback displayed Liv’s reply. In Unit 12, relaunch kept the incorrect slot awaiting acknowledgement. Continuing identified 2 June at 18.00 and accepted the subsequently typed numeric confirmation. Evidence includes `01-experience-question.png`, `02-dated-follow-up.png`, `03-forecast.png`, `04-numeric-date.png`, `05-static-location.png`, `06-destination.png`, `07-memory-question-restored.png`, `08-memory-reply-disclosed.png`, `09-weather-selection-restored.png` and `10-confirmation-after-correction.png`. Both variants of each checkpoint also passed automated traversal.

Natural-answer breadth, wording in new conversational contexts and learner pacing remain editorial and learner-testing questions. This verification used the simulator and synthetic history.

## Verification

The full local workflow passed catalogue validation and base-identity checks, TypeScript, lint, 868 Jest tests, 14 vocabulary pipeline tests, 13 Python vocabulary checks, eight device-tool checks, Expo configuration and dependency checks and all 20 Expo Doctor checks. Both production Hermes exports include all 107 lesson IDs and every new step, exercise and variant ID.

## V12B.3 prerequisites

Start `lesson.transport-choices.choose-transport` after `lesson.weather-and-dates.move-a-meeting`. Teach vehicle travel with `åka` and the distinct scheduled-service sense of `går` before testing either. Promote `biljett` under its existing ID. Reuse 12.4’s location/destination distinction, 11.4’s dated-event evidence and the existing checkpoint transition. Teach `gå på/gå av` as bounded expressions. Follow Unit 13 with Unit 14’s two written directions, place-first order and delay message. Keep the existing stage bridge and recovery contracts.
