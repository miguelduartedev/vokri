# Finnish A1 Extension assessment

**Status** `approved` · Design contract for V15B

The curriculum owner approved this design for personal use at the start of V15B.1, including morphology pacing, ordinal practice, recipient/source alternatives and the bounded object-case contrasts. Independent native-speaker and teacher verification remains separate.

Each unit closes with two matched routes. Use the same response demands and evidence dimensions in both routes. The approved facts below are the authoring constraints. Model strings specify intended meaning and form. V15B owns the complete canonical keys, natural alternatives, distractors, hints, feedback and translation overlays. Finnish sources and replies stay in Finnish. Give a separately labelled English or Swedish fact card for production where appropriate. Deliver all surrounding instructions in English, Swedish and Finnish.

## Evidence and route rules

- A reading selection identifies a fact or practical constraint. It does not show production. For the unassisted label, the learner needs the intended observation on the original turn without answer-bearing help. Answers with appropriate assisted support are recorded as supported. A mismatched response that resolves an intended dimension incorrectly can trigger a targeted revisit. Missing or unkeyed but potentially valid answers remain unverified where semantic equivalence cannot be established.
- Use selection exercises for reading, exact intentional alternatives for bounded writing, and existing per-line or scoped `dimensionsByAnswer` keys for known partial patterns. Score accepted meaning and case/form independently where the response warrants both. Do not rank arbitrary free text with substring rules. Generic `answerParts` may help when the slot itself already has the desired form. Use separate turns where a composite response cannot be interpreted safely.
- For written tasks, hide exact answer strings and near-equivalent worked examples. Accept appropriate subject omission, flexible Finnish word order, suitable punctuation and equivalent numeric time formats when clear. A time with unclear a.m./p.m. does not demonstrate the precise time requirement. Use Finnish N1 normalisation without folding Finnish vowels or changing Swedish-mode spelling. Retain the checked reasoning for accepted partials and near answers with response IDs.
- The V15B keys must bind to evidence dimensions, distinguishing a reasonable communicative response from an exercise that asks to demonstrate a specified form. Present an explanatory note, targeted form practice or a model reveal through the existing support steps. Acknowledging a reveal permits participation completion. Other turns with fresh facts can still yield independent evidence.
- A wrong choice gets task-local feedback and, where downstream work depends on a single feasible option, a canonical fact correction after acknowledgement. Later sources and keys remain fixed. A correction does not change the route or fill a later authored writing turn. Do not leak a later answer through a fact correction, pattern hint or report link.
- Route IDs are reserved below. For unit checkpoints, the container ID is `step.<unit-key>.<final-lesson-slug>.checkpoint`. Response IDs are `ex.<unit-key>.<final-lesson-slug>.<primary|parallel>.<turn-key>`. The original route starts primary, with alternate route in practice and historical state retained. For the exit use its explicit container and response convention.

## Units 9–15 checkpoints

### 9.5 Arrange a shared task

Variants `fi-verbs-primary` and `fi-verbs-parallel`. Turns `choose`, `offer`, `ask`. Teach the forms in 9.1–9.4 before checkpoint writing.

| | Primary | Parallel |
| --- | --- | --- |
| Source and viable choice | The reading rota says Mira cannot come in the morning. She can come at 18.00. The shared task offers 09.00 or 18.00. Choose 18.00. | The reading rota says Olli cannot come in the morning. He can come at 17.00. The shared task offers 10.00 or 17.00. Choose 17.00. |
| Independent offer | New counterpart fact card: you can help at 18.00. `Voin auttaa kello 18.` | New counterpart fact card: you can clean at 17.00. `Voin siivota kello 17.` |
| Fresh question | Ask whether one person will come at 16.00. `Tuletko kello 16?` | Ask whether one person will come at 19.00. `Tuletko kello 19?` |

Score viable slot; activity and availability; question intent, person and question marking. The original source may not contain the written task verb plus its exact answer time.

### 10.5 Arrange to collect a key

Variants `fi-housing-primary` and `fi-housing-parallel`. Turns `locate`, `meet`, `source`. Forms introduced and supported in 10.1–10.4.

| | Primary | Parallel |
| --- | --- | --- |
| Read and locate | Building note says `Avain on olohuoneessa.` The meeting point for Mira is elsewhere. Select the key's room from two rooms. | Building note says `Avain on makuuhuoneessa.` The meeting point for Olli is elsewhere. Select the key's room from two rooms. |
| Write a meeting point | New counterpart fact card: say you will wait at the door at 16.00. `Odotan ovella kello 16.` | New counterpart fact card: say you will wait in the yard at 17.00. `Odotan pihalla kello 17.` |
| Fresh source form | You are coming from the shop. Complete a short line with `kaupasta`. | You are coming from the library. Complete a short line with `kirjastosta`. |

Score room comprehension, meeting place/time, and source independently. Diagnose destination used for source in the controlled slot. Early Finnish source shows no exact meeting answer.

### 11.5 Choose an item and contact the shop

Variants `fi-shopping-primary` and `fi-shopping-parallel`. Turns `choose`, `request`, `stock`. Forms taught in 11.1–11.4.

| | Primary | Parallel |
| --- | --- | --- |
| Read two listings | Need a red shirt M, budget 25 €. M costs 22 € and is available; S costs 19 € and is available. Choose M. | Need a blue jacket L, budget 35 €. L costs 32 € and is available; M costs 28 € and is available. Choose L. |
| Request | Ask to try on the chosen item, citing its size in a second short sentence or label. Supply `tätä paitaa`; e.g. `Voinko sovittaa tätä paitaa? Koko M.` | Ask to try on the chosen item, citing its size. Supply `tätä takkia`; e.g. `Voinko sovittaa tätä takkia? Koko L.` |
| Fresh stock form | Write the known red shirts are out of stock. `Punaiset paidat ovat loppu.` Supply `ovat loppu` if eliciting only the noun group. | Write the known red jackets are out of stock. `Punaiset takit ovat loppu.` Supply `ovat loppu` on the same terms. |

Score fit separately from price. Correct the item if necessary before the request. The supplied item phrase does not establish object case. The fresh form probes plural and agreement, not the availability of the prior item.

### 12.5 Agree on a workable appointment

Variants `fi-dates-primary` and `fi-dates-parallel`. Turns `choose`, `suggest`, `date`. Teach and practise 12.1–12.4 before checking.

| | Primary | Parallel |
| --- | --- | --- |
| Forecast and schedule | Rain outside on 3.5. The participant needs an indoor slot of one hour finishing by 17.00. The indoor slot starts 16.00 and lasts 60 min. The outdoor slot starts 15.30 and lasts 60 min. Choose indoor 16.00. | Rain outside on 5.6. The participant needs an indoor slot of one hour finishing by 16.00. The indoor slot starts 15.00 and lasts 60 min. The outdoor slot starts 14.30 and lasts 60 min. Choose indoor 15.00. |
| Suggest chosen time | English or Swedish facts specify 3 May at 16.00. `Sopiiko 3.5. kello 16?` | Facts specify 5 June at 15.00. `Sopiiko 5.6. kello 15?` |
| Fresh date form | Write 5 May in words in a supplied date frame. `viidentenä toukokuuta` | Write 3 June in words in the same frame. `kolmantena kesäkuuta` |

Record practical comparison, proposed date/time and two separate ordinal/month dimensions. Reading mentions the one-hour duration and cutoff. Neither date-form answer appears in an earlier card. Use numerals for schedule and independent proposal.

### 13.5 Send a short weekend report

Variants `fi-past-primary` and `fi-past-parallel`. Turns `locate`, `report`, `correct`. Teach 13.1–13.4. The label “weekend report” describes when the learner submits the report, with the dated events earlier in the week.

| | Primary | Parallel |
| --- | --- | --- |
| Find the dated event | Two timed notes show Mira went to the library on Thursday and to the shop on Saturday. Identify Thursday's actual destination. | Two timed notes show Olli went to the shop on Wednesday and to the library on Saturday. Identify Wednesday's actual destination. |
| Write a past fact | New counterpart card: you bought coffee on Tuesday. `Tiistaina ostin kahvia.` | New counterpart card: you drank tea on Friday. `Perjantaina join teetä.` |
| Fresh negative correction | You did not go to school yesterday. `En mennyt eilen kouluun.` | You did not go to the shop yesterday. `En mennyt eilen kauppaan.` |

Score past time reference, event, and taught past form separately. For the last turn record negation and intended destination, with a specific form observation on the taught `en mennyt` group. Preserve correct polarity even when the learner gives the wrong place. Saturday reading facts are distractors, never gold prompts for writing.

### 14.5 Settle the details of a visit

Variants `fi-visits-primary` and `fi-visits-parallel`. Turns `amount`, `propose`, `read-reply`. Teach 14.1–14.4.

| | Primary | Parallel |
| --- | --- | --- |
| Read host list | Host needs a little juice and has plenty of cake. Select the needed quantity and item on a short list. | Host needs a little salad and has plenty of juice. Same demand. |
| Write a workable alternative | You are at work Friday, can come Saturday at 16.00. Give reason and propose Saturday at 16.00. `Perjantai ei sovi, koska olen töissä. Sopiiko lauantai kello 16?` | You are at work Saturday, can come Sunday at 17.00. `Lauantai ei sovi, koska olen töissä. Sopiiko sunnuntai kello 17?` |
| Read disclosed confirmation | `Sopii. Odotan oven edessä.` Select the meeting point from two alternatives. | `Sopii. Odotan pöydän vieressä.` Select the meeting point. |

Accept reason plus proposal as separate sentences for communication. The place reply remains withheld pending acknowledgement of proposal feedback. Preserve independent reply reading even after supported writing. Separate reason, day and time. The amount turn observes comprehension.

### 15.5 Arrange a shift change

Variants `fi-work-primary` and `fi-work-parallel`. Turns `choose`, `request`, `read-reply`, `source`. Teach 15.1–15.4.

| | Primary | Parallel |
| --- | --- | --- |
| Schedule | Tuesday office roster offers 09.00 and 15.00. The learner is free after 14.00. Choose 15.00. | Wednesday office roster offers 10.00 and 16.00. The learner is free after 15.00. Choose 16.00. |
| Request | Request to swap to the 15.00 shift. `Voinko vaihtaa vuoroa? Kello 15 sopii.` | Request to swap to the 16.00 shift. `Voinko vaihtaa vuoroa? Kello 16 sopii.` |
| Read disclosed handover | `Sopii. Annan avaimen sinulle.` Identify the recipient, the learner. | `Sopii. Annan avaimen hänelle.` The message has already identified Eeva as the third person. Identify Eeva as recipient. |
| Fresh source probe | Separate fact, you got a message from the person you are writing to. Complete `Sain viestin ___` with `sinulta`. | Separate fact, you got a message from the named third person. Same slot with `häneltä`. |

The past and recipient lemmas must already be taught. Read reply after acknowledgement. Report shift availability separately from final approval and recipient/source roles. Narrow the final grammatical evidence to the pronoun case and intended person.

## 16.5 Cumulative written exit

Final lesson `lesson.fi-ext-arrangements.complete-an-everyday-arrangement`. Both variants `fi-extension-primary` and `fi-extension-parallel` have **ten turns in four containers**. Use one fixed route for the original sitting. Container IDs use `step.fi-ext-arrangements.exit.<station-key>`. Response IDs use `ex.fi-ext-arrangements.exit.<primary|parallel>.<turn-key>`. The opener is part of participation. The report samples the three subsequent stations. Permit alternate practice for each of those three stations. Keep all assessable content and replies inside their own container or next fact boundary.

| Container key | Turns | Primary route facts and intended response | Parallel route facts and intended response |
| --- | --- | --- | --- |
| `opener` · Local errand | `opener-quantity`, `opener-status` | List asks for two apples and already has enough bread. Select the needed amount and item. On fresh facts, tell a helper the task is ready: `Tehtävä on valmis.` | List asks for two shirts and has enough jackets. Select the needed amount and item. On fresh facts, tell a helper the task is still in progress: `Tehtävä on vielä kesken.` |
| `choose` · Choose a slot and relay a past action | `choose-slot`, `write-intention`, `write-past` | Two sign-up options on 3.5. at 15.00 and 16.00 at the library. The learner is free after 15.30. Choose 16.00. New counterpart facts ask to state intent to reserve the 16.00 slot on 3.5. and, in a separate turn, report yesterday's trip to the shop. `Minulle sopii 3.5. kello 16. Varaan ajan.` · `Menin eilen kauppaan.` | Two sign-up options on 5.6. at 13.00 and 14.00 at the office. The learner is free after 13.30. Choose 14.00. State intent to reserve the 14.00 slot on 5.6. and separately report yesterday's trip to the library. `Minulle sopii 5.6. kello 14. Varaan ajan.` · `Menin eilen kirjastoon.` |
| `ask` · Obtain the missing meeting point | `ask-place`, `read-place` | The activity location is known, but meeting location is missing. Ask `Missä tapaamme?` or an independently authored equivalent. Then read `Odotan oven vieressä.` and select the meeting point, beside the door. | Same missing fact. Ask a fresh direct inquiry with the same demand. Read `Odotan pöydän edessä.` and select in front of the table. |
| `confirm` · Send a revised arrangement and use fresh forms | `confirm-plan`, `probe-source`, `probe-object` | New counterpart facts: on the same date, the revised meeting is 15.45 beside the door. Confirm it, e.g. `Tapaamme oven vieressä kello 15.45.` Controlled independent probe from new facts: later you come from the station, supply `asemalta`. Another unrelated probe: you intend to finish the whole book tonight, supply `kirjan` in a bounded `Luen ___ kokonaan illalla` frame. | New facts: same date, revised meeting 13.45 in front of the table. `Tapaamme pöydän edessä kello 13.45.` Fresh source probe from the stop, `pysäkiltä`. Fresh bounded reading of the whole message tonight, `viestin` in the same frame. |

For the opener balance the supported status repertoire in V15B.4. Teach `vielä kesken` as a selected whole predicate in 16.3, guide both statuses on different tasks, and retrieve both in 16.4 before the exit. In the exit use a short practical description, numeric dates and fixed scope. Reword any opener reading noun whose form would raise the burden without changing the assessed meaning.

### Disclosure and evidence contract

1. Show only the opener sources during the opener. In `choose`, transition to the common viable slot after acknowledgement of correction where needed. Present independent intention and past in their own turns and keep them separate from the selection outcome. The date/clock prompts carry exactly the stated facts. Guide the split acceptance-and-intention frame in 16.1 with other scheduling details or accept a natural unambiguous variant. `Varaan ajan` alone demonstrates intention only.
2. In `ask`, the question is open within the taught Finnish inquiry scope. The location reply is withheld until the question response and its feedback are acknowledged. The reply turn reads location only. The later revised time stays separate until the reply and its feedback have been acknowledged. A learner can demonstrate reply comprehension after needing help with the question.
3. In `confirm`, supply equivalent English and Swedish facts so independent production is not contingent on flawless recall of the previous station. Show place and time as facts, without Finnish answer phrases. Show each fresh probe later and never reuse the reply as a writing model. The probe refers to a different person/time or reading object from earlier turns. At 16.2 guide both target object pairs, and practise the bounded frame on an earlier item before independent probes in the exit.
4. Record original progress and evidence as the learner moves through the acknowledged boundary. Store a first-sitting completion receipt only after all 40 Extension lessons and all four containers are acknowledged. Restart mid-question, with pending feedback, after reply, and during a final probe in tests. Alternate-station practice may produce its own evidence record without replacing the original receipt.

### Capability report

Use stable dimension IDs scoped to Finnish Extension. Suggested report link label and sample language belong in all three presentation locales.

| Evidence ID | Turn key | Observation |
| --- | --- | --- |
| `slot` | `choose-slot` | Selects a viable slot from the notice |
| `intention` | `write-intention` | Communicates a clear booking intention |
| `booking-time` | `write-intention` | Gives the intended date and time |
| `past-action` | `write-past` | Communicates the previous event |
| `past-form` | `write-past` | Uses the taught Finnish past form |
| `missing-place` | `ask-place` | Independently asks where to meet |
| `reply-place` | `read-place` | Understands the disclosed meeting point |
| `confirm-place` | `confirm-plan` | Confirms the revised meeting point |
| `confirm-time` | `confirm-plan` | Confirms the revised time |
| `source-form` | `probe-source` | Uses the taught source form |
| `bounded-object` | `probe-object` | Uses the taught whole-object form in a bounded reading frame |

Supported and unverified outcomes remain visible as such. Show activity-specific revisit links and short descriptions in each App Language. Separate this report from the existing eight-observation Finnish Foundations summary, and keep both accessible independently. These observations concern sampled written Finnish interactions and controlled forms. CEFR certification, broader grammatical mastery, listening, speaking and pronunciation remain outside their scope.
