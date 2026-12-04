# Finnish A1 Extension Units 11–12 · Coverage and QA

Phase A uses the merged V15A contract and local reference-resolution fixtures. The package files are authoring outputs until V15B.1 merges and the production manifest appends them.

## Unit 11 · Shopping and belongings

| Lesson | Main source | Required evidence or retrieval | Boundaries |
| --- | --- | --- | --- |
| 11.1 | Two shop cards and Mira's message | Find size M within budget, build a singular label, report a different jacket's price | Size letters are supplied. Colour and number are distinct. |
| 11.2 | Two stock entries and Olli's message | Compare today's stock, build a counted label, build a known plural, write a changed plural noun group | The plural applies to known items. The ready-made predicate leaves the person system out of this task. |
| 11.3 | Three price cards and a fresh price stub | Find the only jacket within budget, build a genitive label, report a new price | Award the everyday price dimension for a correct natural alternative. Keep the genitive dimension separate. |
| 11.4 | Exchange and a third-party shop reply | Distinguish exchange and return, build two requests, write a new fitting question and interpret the reply | A separate child contains the reply, after the question's feedback. The supplied noun phrase is outside the form judgement. |
| 11.5 | Primary and parallel garment listings | Fit versus price, fitting request and size, then agreement and plural noun on a separate stock notice | Correct the selected item before the request. Scope correction to size. Keep the supplied garment evidence supported and score the later stock probe separately. |

| Route | Selection | Request facts | Fresh form |
| --- | --- | --- | --- |
| `fi-shopping-primary` | Red shirt M, €25 budget. B M €22 is feasible, A S €19 is affordable but the wrong size. | Ask to try on `tätä paitaa`. State M on the second line. | `punaiset paidat` |
| `fi-shopping-parallel` | Blue jacket L, €35 budget. A L €32 is feasible, B M €28 is affordable but the wrong size. | Ask to try on `tätä takkia`. State L on the second line. | `punaiset takit` |

## Unit 12 · Weather, dates and plans

| Lesson | Main source | Required evidence or retrieval | Boundaries |
| --- | --- | --- | --- |
| 12.1 | Two regional forecasts | Find the dry Oulu time, recognise a season, build negation, report fresh rain facts with separate day and polarity evidence | Keep the Finnish forecast intact. Optional chat style is recognition only. |
| 12.2 | Three calendar cards | Compare May and June entries, map a day and month, write a fresh numeric date | Practise May and June. Other introduced month names are for recognition. |
| 12.3 | Leo and Noora's exchange and calendar | Interpret availability, build a written date, independently propose a new time and write a separate date | Present with future time. Practise two ordinal forms with May and June. The planning prompt permits numerals. |
| 12.4 | Rescheduling message and two slots | Compare end and duration, build a duration, write a two-line proposal and constraint | Rescheduling uses a fixed request. Tunnin and minuuttia are bounded forms. |
| 12.5 | Primary and parallel forecast and appointment schedules | Compare indoor suitability, duration and cutoff. Write the date/time proposal. Write a different date in words and score day and month separately. | Both slots end before or at the cap. Rain makes the outdoor option infeasible. The final form stays outside the earlier cues. |

| Route | Selection and alternative | Proposal facts | Fresh form |
| --- | --- | --- | --- |
| `fi-dates-primary` | 3.5., rain outside, indoor 16.00–17.00, outdoor 15.30–16.30, cutoff 17.00 | 3 May at 16.00 | `viidentenä toukokuuta` |
| `fi-dates-parallel` | 5.6., rain outside, indoor 15.00–16.00, outdoor 14.30–15.30, cutoff 16.00 | 5 June at 15.00 | `kolmantena kesäkuuta` |

## Source and language checks

- The manuscript records are the source for the canonical packages and Swedish/Finnish overlays. `S` marks a vocabulary panel and `V` joins its scoped English and Swedish glosses to the V15A occurrence ledger. `E` marks a Finnish example and its two counterparts. `Q` marks a frozen-cue candidate with English and Swedish wording. `N` supplies keyed feedback for a specific near answer. `I`, `Z`, `H` and `D` define the bounded request, stock, appointment and date evidence keys. Use `python3 scripts/localisation/encode-fi-shopping-dates.py --check` to validate exact manuscript/package parity.
- The edit pass checked t/d and kk/k on the taught noun stems, adjective agreement, the sentence-specific stock sense of `loppu`, verb-plus-infinitive requests, and month partitives. The date models give day before month and include the final dot where the year is absent. N1 retains Finnish letters. The structural fixtures check code points, translated cue separation and near-answer branches alongside exact English, Swedish and Finnish copy coverage. [Aalto Finnish course grammar](https://openlearning.aalto.fi/mod/book/tool/print/index.php?id=12556) · [Kotus date notation](https://kielitoimistonohjepankki.fi/ohje/ajanilmaukset-paivays-ja-vuosiluku/)
- All examples and scenarios were written for Vokri. Unit and checkpoint source facts stay Finnish in every App Language. Both counterpart languages carry the same time, date, garment and item facts for the eligible writing cues.
- Date spelling is intentionally bounded to the taught forms and common legible clock notation. Requests accept keyed variations. Free writing outside those bounds remains unverified. Independent bilingual review and actual learner pacing remain open editorial checks.

## Phase B acceptance after V15B.1 merges

1. Run the exact package/schema validation with the new Finnish variants, and check 11.1 unlocks after `lesson.fi-ext-housing.check-the-key-collection`. Confirm Unit 12 follows Unit 11 and Unit 13 remains unavailable.
2. Count the introductions cumulatively from the shipped base and confirm 271 IDs, including 190 productive and 81 receptive only. Check the four promotions against the earlier package forms and retain all Swedish identities and completion evidence.
3. Exercise both checkpoint variants in the registered runtime. Save a draft and pending outcome, switch App Language and counterpart, terminate and reopen in a disposable simulator profile. Verify the frozen Swedish cue, the 11.4 reply boundary, the original sitting after alternate practice and historical English and SQLite v9 backup restoration.
4. Run the complete local workflow and both production exports. Verify the final application has 66 Finnish and 124 Swedish lessons, with the three presentation locales.
