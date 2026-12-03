# L06 — Multilingual quality and integration

L06 is based on `60b8877` with Swedish A2 localisation (PR #72) and Finnish Foundations localisation (PR #73). Both use the same presentation registry, scoped vocabulary resolver and saved Course cue marker. All canonical lessons, assessment keys, vocabulary packages and scheduling contracts are unchanged.

## Coverage

| Curriculum | Units | Lessons | Translated exercise instructions | Separate counterpart cues | Scoped meanings | Library references |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Swedish A1 Foundations | 9 | 46 | 451 | 118 | 287 | 76 |
| Swedish A1 Extension | 7 | 34 | 292 | 109 | 192 | 20 |
| Swedish A2 Foundations | 8 | 44 | 287 | 118 | 265 | 18 |
| Finnish A1 Foundations | 8 | 46 | 641 | 455 | 378 | 113 |
| Total | 32 | 170 | 1,671 | 800 | 1,122 | 227 |

The consolidated inventory records 1,045 interface keys, 84 translated checkpoint headings, 26 writing checklist items, and translated objectives and completion copy for all 170 lessons. It also tracks field-level example, feedback and source coverage. Each 2,000-entry vocabulary catalogue has complete counterpart meanings and example translations. Both App Languages have all 550 applicable notes (277 Swedish and 273 Finnish entries). Swedish reports retain 8 Foundations, 10 Extension and 17 A2 observations. Finnish retains its original eight-observation completion summary. [Consolidated inventory](../../curriculum/multilingual-localisation-coverage.json)

## Counterpart cues and historical state

L06 separated 56 former inline English cues across the nine Swedish Foundations units. New Finnish-counterpart attempts store `fi-v2`. The English wording stays available for explicitly selected English, same-language fallback and frozen attempts. `fi-v1` still gives the original presentation, including its 56 inline cues. The existing Finnish, Swedish Extension and Swedish A2 markers retain their meanings. No new-attempt English-only exceptions are declared for either cross-language pairing. The inventory distinguishes protected target-language sources and reference forms from English presentation. Less common mixed-language captions still warrant editorial sampling.

Settings now explains the effective counterpart, offline resources and saved cues. Grammar explanations follow App Language, and exact scoped meanings follow Translation Language. New Flashcard and Word Match sessions use the resolved counterpart within the established snapshot contracts. Four admitted contextual Review exercises use dictionary cues, with a further two exact Finnish-course cues in Swedish and one exact Swedish-course cue in Finnish. Historical review snapshots, Cards ratings and schedules keep their original data. SQLite remains at v9 and the backup envelope at v5. Automated tests cover frozen attempts and practices, original completion evidence, staged disclosure, v8 restore and v9 round-trip.

## Linguistic editing

The targeted editorial pass inspected 223 flagged identities in the implemented Courses, 245 further high-frequency Core entries and 22 further entries with high-risk notes. Of 490 identities inspected, 117 were corrected and 373 were retained. Changes include Swedish `laga` in the cooking sense and Finnish `tänne` expressing movement. Corrected example translations restore the original subject, movement, register or polarity. Revised notes cover partitive, negative constructions, local cases, verb complements and reflexive ownership. The original 2,150 review flags remain (983 Swedish and 1,167 Finnish). The queue is a prioritisation aid. [Vocabulary editorial ledger](../../curriculum/vocabulary/multilingual-coverage.json)

Educational edits clarify direct question order and the original Swedish example wording, distinguish Swedish `har` as a perfect auxiliary from possession, improve Finnish location and partitive explanations, and restore the correct negation scope in the Unit 17 belief example. Two Unit 21 assessment captions now preserve the speakers’ names. The dedicated Unit 21 regression checks that matching App Language and learning language does not expose the accepted guest description. Drafting was AI-assisted, with targeted editorial inspection, selective dictionary checking and structural tests. Independent bilingual review remains open, with mixed captions, secondary feedback branches, spoken-register notes and other queued vocabulary highest in priority. [Språkrådet, reflexive possessives](https://frageladan.isof.se/faqs/30957) · [Kielitoimiston ohjepankki, verb complements](https://kielitoimistonohjepankki.fi/ohje/rektioita-aloittaa-alkaa-ruveta-ja-ryhtya/) · [Svenska Akademien, laga](https://svenska.se/?activeTab=alla&q=laga)

## Verification

- Local workflow passed the base-revision catalogue and integrity checks, TypeScript, lint, `npm run localisation:check`, 961 Jest tests in 51 suites, 14 Node pipeline tests, 21 Python tests, Expo configuration and the locked-SDK dependency check.
- Both production Hermes exports retained all 170 lessons, 4,000 vocabulary IDs, and all inspected interface, Course and vocabulary strings. Relative to L05, iOS bytecode grew by 24,452 bytes to 10,927,743. Android grew by 21,630 bytes to 10,929,288.
- An unsigned ARM64 simulator Release cold-launched from its embedded Hermes bundle without Metro or Expo Go. Ten synthetic scenarios passed on a new iPhone 15 Pro simulator. They covered all four learning pairs, all three App Languages, light and dark app appearance, and Finnish grammar at an increased accessibility size. Actual process termination preserved Swedish and Finnish cues, the connected-writing draft, the Extension reply boundary, Flashcard production and the Word Match board. The run also checked Flashcard recognition, contextual Review, Library search and all three original Swedish reports. Visual inspection covered the long Finnish explanation, fixed footer, writing comparison and practice screens. On a light-system simulator, dark app appearance still showed dark system status indicators. The simulated radio state did not provide verified network isolation. Native VoiceOver speech remains unverified.
- Hosted verification is attached to the pull request.

## V13C release acceptance

Install the signed standalone Release in place, after verifying the installed build, signing identity and an external pre-update backup. Reconcile the before-and-after learner state and check one saved Course cue, an unfinished writing draft or Checkpoint, a saved matching round and existing Cards/Review obligations. Cold-terminate and relaunch with Wi-Fi and cellular disabled on the physical iPhone. Verify one Swedish-through-Finnish lesson and one Finnish-through-Swedish lesson, translated Library meaning and example, and a persisted practice session. Check VoiceOver speech on a mixed-language cue and its target-language example. Inspect system status indicator contrast when the app appearance differs from the device appearance. Verify the signed IPA and device readback before replacing the renewal payload and receipt.
