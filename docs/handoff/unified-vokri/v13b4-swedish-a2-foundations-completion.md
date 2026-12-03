# V13B.4 · Swedish A2 Foundations completion

Base `7d9b3c5` includes PR #67. Swedish package revision 17 ships 124 lessons across 24 units, including 46 A1 Foundations, 34 A1 Extension and 44 A2 Foundations lessons. Finnish retains 46 lessons across eight units. Both canonical catalogues retain 2,000 entries.

## Lesson inventory

| Lesson | Minutes | Steps | Exercises packaged | First-route responses | Swedish reading words |
| --- | ---: | ---: | ---: | ---: | --- |
| 23.1 Start a conversation and check a name | 14 | 6 | 5 | 5 | 88 |
| 23.2 Say which one is yours | 15 | 6 | 4 | 4 | 82 |
| 23.3 Tell whose object someone takes | 16 | 5 | 3 | 3 | 81 |
| 23.4 Match the possessive to the thing | 16 | 5 | 3 | 3 | 82 |
| 23.5 Return a misplaced object | 16 | 2 | 9 | 5 | 94 |
| 24.1 Read a course requirement | 14 | 6 | 4 | 4 | 84 |
| 24.2 Describe one relevant skill | 15 | 7 | 5 | 5 | 98 |
| 24.3 Filter courses by time | 16 | 6 | 4 | 4 | 133 |
| 24.4 Say what you plan and expect | 16 | 6 | 4 | 4 | 78 |
| 24.5 Answer an interview follow-up | 16 | 5 | 5 | 5 | 105 |
| 24.6 Confirm an application next step | 15 | 6 | 4 | 4 | 90, 95 |
| 24.7 Choose a course and arrange the next step | 22 | 5 | 20 | 10 | Short, staged assessment sources |
| **Total** | **191** | **65** | **70** | **56** | |

Reading counts omit numeric labels and count a repeated source once per lesson. The estimate retains the V13A 77 and 114 minutes. The three model-based tasks each invite three to five sentences and can take longer if the learner revises. The packages contain 36 bounded text inputs, 22 reading or selection questions, nine guided constructions and three model-based tasks. Both manuscripts contain the exact English and Swedish material, localised records and keyed alternatives. [Unit 23 manuscript](../../curriculum/swedish/authoring/unit-23-small-talk-and-personal-belongings-complete-specification.md) · [Unit 24 manuscript](../../curriculum/swedish/authoring/unit-24-study-and-work-plans-complete-specification.md)

## Vocabulary and difficulty

| Occurrence allocation | Unit 23 | Unit 24 | Complete A2 Foundations |
| --- | ---: | ---: | ---: |
| Direct productive IDs | 6 | 11 | 74 |
| Direct receptive IDs | 3 | 6 | 29 |
| Promotions | 4 | 2 | 14 |
| Additional productive form rows | 2 | 0 | 6 |
| New sense or construction rows on existing IDs | 2 | 0 | 4 |

The two units add 26 distinct identities and promote `förnamn`, `efternamn`, `hennes`, `väska`, `gälla` and `plan`. Eight extra productive forms across six existing-identity rows reconcile with the full A2 ledger. Cumulative Swedish allocation is **391 distinct identities, 277 productive and 114 receptive**. Formal forms match the exact V13A occurrence rows. Incidental source vocabulary and Course-only constructions add no new catalogue identities or scheduled obligations.

Unit 23 progresses from checking a name to independent possessives and the split between subject ownership and another person's ownership. The learner reads connected shared-space notes and chats, resolves actors and owners and relays a pickup. The spelling exchange observes a written question and a written reply. Unit 24 shifts to paired course listings, work profiles, an adviser interview and a correction thread. It retrieves relative clauses, earlier work facts, reasons, indirect questions, time-first order and intention with progressively fewer supplied Swedish phrases. New teaching covers subject-relative negation, bounded `lär mig`, contextual future forms and the `söka till` and `fylla i` frames. The 133-word course comparison requires checking the roster and budget constraints together. Units 21–22 used 71–90-word readings.

Independent connected writing in 23.5, 24.2 and 24.6 gives fresh situations with a hidden model and ten checklist items across the three activities. Submitted writing and model use record participation. Bounded writing uses explicitly keyed alternatives and separate probes for grammatical evidence. Editorial rehearsal can expand the key sets where plausible responses currently remain unverified.

## Checkpoints and first-sitting evidence

The Unit 23 checkpoint has four turns on each route. It assesses the owner and object, asks where collection will occur, relays the correct handover and tests possessive agreement with fresh facts. Mira collects her cup by the table. Noor collects their glass in the room. Selecting a wrong owner or object opens the correction before the task moves forward.

The A2 exit pins one route across four contiguous containers. The two opener turns use a separate deadline note. The three exit stations use three, three and two responses. The primary course is A at 17.30 and the parallel course is C at 16.30. Both cost 30 kr. The learner independently asks for the missing time and place. Only acknowledged inquiry feedback opens the reply. Acknowledging the reply reading opens the English confirmation strip. Correcting a wrong reading exposes the complete correct option, so later relay of those facts is classified as supported. The application action remains a distinct independent dimension. The grammar probe uses separate Lin or Kim facts.

Stage completion checks all eight groups and 44 required lessons plus the original opener and three acknowledged stations. The report samples 17 dimensions across the original assessed stations, including separate room and time observations. It distinguishes written understanding, independent communication, support, difficulty and unverified results. Each item names the skill to revisit. Later station practice uses the approved alternate facts and appends receipts. Both A1 reports remain separate, and the final Course and Home offer links to the three reports. Assessment is scoped to the sampled written tasks.

## Localisation and compatibility

All 12 new lessons and the A2 report have English, Swedish and Finnish presentation. Stable fields cover the teaching and exercise copy, completion, feedback, ten Library references, 32 Finnish vocabulary counterparts for introduced or promoted IDs and the three checklists. App Language selects presentation. Translation Language selects the available example and vocabulary counterpart. Automatic uses English when Swedish is both the app and learning language. The 24 English fact cues retain their canonical language and label. Swedish sources, tiles, models and accepted answers retain their teaching language. Earlier untranslated content and catalogue meanings outside the available overlay coverage continue to use English fallback. The authored lesson and translation records remain `needs_review`.

SQLite v8 and backup envelope v5 continue to load historical progress, active attempts, locale preferences and existing learner data. The focused tests exercise the exact manuscript/JSON parity, occurrence mapping, both Unit 23 routes, the two full cumulative paths, scope after partial responses and reveals, file-backed reopen, pre-existing A1 receipts and alternate-station practice. The first public sitting uses the primary route. The complete parallel path is exercised with a disposable seeded cursor, and individual parallel stations are accessible from the report. An envelope round-trip checks the new pending inquiry under Finnish preferences. Earlier Course packages, both canonical catalogues, Cards scheduling and Word Match records are preserved.

## Verification and follow-up

Local verification covers catalogue generation and base-revision checks, TypeScript, lint, localisation, 926 Jest tests, 14 vocabulary pipeline tests, 21 Python tooling tests, Expo config and the offline SDK dependency check. The final overlay sense distinction was rechecked with the 25 targeted Course and localisation tests. Hosted verification uses the Mobile foundation workflow on the pull request. The production Android and iOS Hermes bundles each include all 170 lessons, 4,000 vocabulary IDs, all new steps and exercises, the four route IDs and translated lesson titles and objectives.

Disposable iOS simulator checks cover standalone and reflexive possessives, paired readings, Finnish open-writing comparison, future form, and the exit inquiry and report across actual process restarts. The inquiry was submitted in English presentation and recovered with Swedish feedback, with the Swedish reply still withheld. The pending final feedback recovered before stage completion. All three stage report links were present afterward. Finnish at accessibility-medium text size kept the model comparison button visible beneath the scrollable Swedish source. Independent linguistic review, broader VoiceOver speech checks and learner pacing remain open.

L03 should retain the canonical vocabulary IDs and term senses when expanding counterpart coverage. L04 and L05 should translate authored instruction and reference fields while preserving cue language and saved evidence, using the existing stable IDs. L06 should audit fallback notices, report dimensions, text expansion and locale switching across frozen sessions. V13C should verify progression from Units 22 to 24 and the three original reports, then check an in-place backup/restore and release build with representative learner state.
