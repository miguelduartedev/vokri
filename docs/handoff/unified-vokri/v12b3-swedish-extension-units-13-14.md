# V12B.3 Swedish Extension Units 13–14

**Base `15ba929` · Unit manuscript revisions 1.0 · `needs_review`**

Swedish has **71 playable lessons across 14 units**. The first Unit 13 lesson requires `lesson.weather-and-dates.move-a-meeting`. The first Unit 14 lesson requires `lesson.transport-choices.pick-a-journey`. Five Extension units are playable. Foundations retains its own completion and capability evidence, and Extension remains in progress after Unit 14. Finnish retains 46 lessons across eight units.

## Inventory

| Unit | Lessons | Minutes | Steps | Packaged exercises | Normal-route exercises | Normal-route responses |
|---|---:|---:|---:|---:|---:|---:|
| 13 Getting around | 5 | 66 | 39 | 40 | 36 | 42 |
| 14 Directions and travel planning | 5 | 66 | 39 | 43 | 37 | 41 |
| **New** | **10** | **132** | **78** | **83** | **73** | **83** |

## Vocabulary and authoring

Record-level parity checks compare every step and exercise key with the manuscripts and reconcile entries, roles, forms and senses against the V12A occurrence ledger. Unit 13 adds nine productive and six receptive IDs, promotes `biljett`, binds three productive-form rows and adds the scheduled-service sense of `gå`. That is 21 productive and seven receptive form/sense encounters. Unit 14 adds 13 productive and six receptive IDs and the productive form `gatan`, for 17 productive and six receptive form encounters. The cumulative allocation is **256 distinct IDs, 170 productive and 86 receptive**. Both catalogues and all previous Course packages match main. [Unit 13 manuscript](../../curriculum/swedish/authoring/unit-13-getting-around-complete-specification.md) · [Unit 14 manuscript](../../curriculum/swedish/authoring/unit-14-directions-and-travel-planning-complete-specification.md)

## Assessment and recovery

- Unit 13 separates the traveller's intended means from the verb used, and a service's departure from arrival or an actual completed trip. The two checkpoint routes identify line 4 to the station or line 2 to the park. Acknowledging a wrong selection re-establishes the feasible route before the handover. The line, stop and verb groups have separate checks. Copied clock and line figures carry no independent number-word credit.
- Unit 14 withholds the local's reply through question feedback. The two final routes require a right turn at the park and arrival at 18.40, or a left turn at the station and arrival at 10.55. A correct clock time communicates the delay without showing `om`. The waiting-point turn has separate support, and the interval and place-first probes change the facts.
- Both variants of each final checkpoint complete through authored keys and through reveals. The first route is pinned. Alternate-route practice appends evidence while retaining original completion and prior exposure. Unit 13 fills in the later alternatives' departures at 18.15 and 09.50 without changing the route decision. Unit 14 splits the delay and waiting point into two consecutive messages to scope reveals. The hall label is supplied. No other V12A sequence, lexical allocation or scenario facts change.
- Backup coverage restores a revision-11 weather draft and both new final checkpoints at pending feedback. It also checks the draft and disclosure boundary of the staged direction exchange, earlier Course evidence, and unchanged Cards, Review and Word Match records. SQLite remains at v8 and the backup envelope at v5. The Swedish course manifest is revision 12.

## Simulator

On a disposable iPhone 15 simulator with Expo Go, a walk-through covered travel choice, departure-board reading, a guided place-first sentence, ordered written directions and a typed delay interval. After the process was terminated and relaunched, Unit 13 retained the pending line-7 feedback and led to the corrected line-4 handover. Unit 14 retained the typed 18.40 arrival and its pending feedback. The waiting-point prompt appeared on acknowledgement. The directions lesson also kept the local's reply hidden until the question model was acknowledged. Simulator captures include `03-place-first.png`, `06-transport-feedback-restored.png`, `08-direction-reply-disclosed.png`, `09-delay-feedback-restored.png` and `10-waiting-point-after-feedback.png`.

Wording and acceptance of natural alternatives beyond the deterministic keys, independent linguistic review and learner pacing remain open. The simulator used synthetic history.

## Local verification

The local workflow passed catalogue validation and base-identity checks, TypeScript, lint, 874 Jest tests, 14 vocabulary pipeline tests, 13 Python vocabulary checks, eight device-tool checks and public Expo configuration. Both production Hermes exports include all 117 playable lesson IDs and every new step, exercise and variant ID.

Expo's online version check began recommending four newer patches. Expo Doctor passed 19 of 20 checks and reported the same patch differences. The existing CI compatibility step now checks the map shipped with the locked Expo SDK. That check and both exports passed on the locked dependencies.

## V12B.4 prerequisites

Gate `lesson.public-notices.read-a-notice` on `lesson.route-changes.guide-someone-to-the-meeting`. Reuse landmark phrasing, timetable reading and delay facts in Unit 15 alongside Unit 10 comparison, Unit 11 status and Unit 12 dates. Unit 16 starts with `lesson.keeping-in-touch.identify-the-right-link` after `lesson.public-notices.plan-a-visit` and culminates in `lesson.keeping-in-touch.settle-a-changed-plan`. Reuse the published V12A exit variants and stage-scoped completion. Preserve the earlier Foundations and Extension history. Require all seven Extension units and the cumulative assessment before marking the stage complete.
