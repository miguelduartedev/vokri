# L05 · Finnish A1 Foundations localisation

L05 adds Swedish and Finnish educational presentation to the existing English Finnish Course. It starts at the merged L04.3 revision `998d85b` (PR #72), which includes PR #71. The Finnish overlays and coverage inventory have their own files. Shared changes register the Finnish overlay, generalise counterpart resolution and backup validation, and use the original report and contextual Review rendering.

## Coverage

| Unit | Lessons | Teaching blocks | Exercises | Swedish cues | Scoped forms and senses | Library references |
|---|---:|---:|---:|---:|---:|---:|
| Hello | 5 | 71 | 47 | 31 | 33 | 9 |
| People and things | 5 | 92 | 62 | 51 | 50 | 16 |
| Everyday actions | 6 | 46 | 81 | 55 | 46 | 19 |
| Where are you? | 6 | 38 | 77 | 56 | 44 | 16 |
| Food and quantities | 6 | 36 | 85 | 66 | 46 | 13 |
| Daily life | 6 | 44 | 92 | 71 | 50 | 11 |
| People and descriptions | 6 | 41 | 96 | 70 | 47 | 13 |
| Getting around | 6 | 52 | 101 | 55 | 62 | 16 |
| **Total** | **46** | **420** | **641** | **455** | **378** | **113** |

The inventory includes 47 checkpoint containers, 2,080 translated feedback branches, 374 translated example glosses, 362 Swedish choice labels, 408 matching labels or feedback fields and 516 Swedish stimuli. The Finnish packages have no populated standalone hint field. Embedded hints are part of their existing instructional text. The overlay preserves the original Finnish words, model answers, source sentences and correction choices. The first-person pilot reuses the original translations of the title, objective, completion, several instructions and short examples.

Historical English attempts and the English preference retain their canonical counterpart. New eligible attempts can use Swedish in any App Language. No eligible cue was intentionally retained as English only. The Swedish counterparts use exact scoped meanings in Library and Word Match. The six admitted contextual Review prompts comprise four unchanged dictionary-backed cases and two exact Swedish cues for Monday and the neutral word for friend. The 67-entry unadmitted review bank keeps its existing eligibility.

## Compatibility and review

The nine Finnish package hashes match the shipped content after removing the 420 new teaching block IDs. The 124 Swedish and 46 Finnish lessons, both 2,000-entry catalogues and the original Finnish completion criteria remain in place. The Finnish summary localises eight original written observations. Course state, Cards, schedules, learner-authored material, and stored receipts remain in SQLite v9 and backup envelope v5. New Swedish cues use `finnish-a1-sv-v1`. Existing English and Swedish Course markers retain their previous meaning. Historical v8 restore, v9 round-trip and reconnection with an in-progress Finnish draft are covered by regression tests.

Drafts used the pinned English–Finnish and English–Swedish Helsinki-NLP OPUS Marian models offline. Targeted edits covered lesson headings, scoped vocabulary, example glosses, question particles, negative forms, verb stems, partitive, possession, movement and the final directions and written synthesis. The inventory records model revisions and remains `needs_review`. General exercise prose, mixed-language captions, spoken-register notes and low-frequency correction branches still benefit from independent bilingual review. [Coverage inventory](../../curriculum/finnish_a1_foundations_localisation_coverage.json)

## Verification

- Checkpoints A, B and C passed the targeted localisation checks. The local workflow also ran the base-revision catalogue check, TypeScript, lint, localisation validation, 958 Jest tests, 14 Node pipeline tests, 21 Python tests, Expo configuration and locked-SDK dependency validation.
- Both production Hermes exports include all 170 lessons, 4,000 vocabulary identities and all Finnish overlay text alongside the existing Swedish and multilingual vocabulary resources. iOS bytecode grew from 9,782,679 to 10,903,291 bytes (+1,120,612). Android grew from 9,786,947 to 10,907,658 bytes (+1,120,711).
- Acceptance used a separate disposable iOS simulator in light and dark appearance, including increased text size. It exercised the introductory pilot, spoken recognition, matching, sentence construction, a typed Swedish cue, negation, verb stems, local cases, partitive, possession, Library, and an admitted written Review prompt. The draft and Swedish cue survived changes to both language preferences and actual process termination. The representative directions checkpoint recovered its pending correction after termination. The original eight-row completion summary was checked in English, Swedish and Finnish. The increased-text-size pass verified that lesson grammar labels follow App Language even when the exercise counterpart is English.
- Hosted verification is attached to the pull request.

## L06

Use the merged bilingual manifests and the Finnish inventory to check all 170 lessons across the three App Languages. Include course-specific vocabulary, mixed instruction and counterpart languages, frozen sessions and all original completion reports in the integration pass. Prioritise long instructional copy on smaller devices and a sample of the remaining bilingual review queue.
