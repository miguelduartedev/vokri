# L04.3 — Swedish A2 Foundations localisation

## Coverage

All 124 Swedish lessons across 24 units have canonical English and Swedish and Finnish presentation. This includes 46 A1 Foundations, 34 A1 Extension and 44 A2 Foundations lessons. L04.3 starts from main at `3ffafbb` after L04.2.

| Checkpoint | Units | Lessons | Work | Exercise instructions | Finnish cues | Exact scoped senses |
| --- | --- | ---: | --- | ---: | ---: | ---: |
| A | 17–18 | 10 | New presentation | 87 | 55 | 41 |
| B | 19–20 | 11 | New presentation | 81 | 36 | 47 |
| C | 21–24 | 23 | Reuse and compatibility audit | 119 | 27 | 112 |
| Total | 17–24 | 44 | | 287 | 118 | 200 |

The [machine-readable coverage inventory](../../curriculum/swedish/swedish_a2_foundations_localisation_coverage.json) records 36 teaching explanations, 124 example glosses, 40 localised stimulus presentations, 125 choice labels, 1,064 feedback fields, 38 matching fields, 14 checkpoint containers, 13 correction panels, 26 checklist items and 18 existing grammar and phrase references. It tracks 79 canonical exercise stimuli, 122 canonical option labels and six caption-only Swedish teaching sources. The late units reused 1,846 individual previously translated values. Two values for one instruction were corrected in Unit 21. Its Swedish instruction previously contained an accepted answer. The replacement uses the original English cue or its Finnish equivalent.

All 26 explicit English fact cards from Units 21, 23 and 24 now have equivalent Finnish cues. No eligible separated cue requires an English-only exception. The 200 scoped senses use the exact word, taught form, original sense and step. Library and reached-unit Word Match use these exact keys. The contextual Review admission list currently has no A2 exercises. Existing Review cues and scheduling keep their original contracts.

## Assessment and learner state

Canonical packages for Units 21–24 retain their bytes. Units 17–20 gained 92 teaching block IDs and eight checklist IDs for two independent writing activities. The coverage check compares their canonical package hashes after removing only these presentation changes. The model and checklist remain behind the original comparison action. Saved drafts and participation outcomes use the existing independent-writing contract.

The meal-plan, restaurant, shift and handover checkpoints keep their two routes and original response order. The A2 exit retains both routes, all four containers and its 17 report dimensions. Terms and controls use the current App Language. New attempts store `confidence-fi-v1` or `confidence-en-v1`. Existing attempts with no marker retain English fact cues and the five translated choice sets continue using their original display behaviour. Swedish replies remain behind their original acknowledgement boundaries. Alternate practice preserves first-sitting evidence for all three reports. Historical SQLite v8 restoration and current SQLite v9 backup validation continue through envelope v5.

## Editorial status and follow-up

Offline OPUS drafts used the model editions recorded in the [L04.1 handoff](l04-1-swedish-a1-foundations-localisation.md). The editorial pass checked lesson titles and objectives, teaching explanations, Finnish example glosses, scoped vocabulary, assessed fact cards, options, checkpoints and specific route feedback. General exercise prose still needs bilingual review. The inventory remains `needs_review` and records the absence of independent bilingual review.

For L05, reuse the versioned attempt mechanism for Finnish Course and derive Swedish counterpart cues from the canonical English assessment facts. Audit which Finnish exercise strings are supplied for instruction and which the learner is meant to read independently. For L06, exercise both learning languages across all App Languages and counterpart preferences. Include mixed-source screen-reader pronunciation, increased text sizes, old backup restore, report continuity and common paths with legacy English cues.

## Verification

- All three targeted checkpoints and the full local workflow passed. It covered 949 Jest tests, 14 vocabulary pipeline tests, 21 Python tests, TypeScript, lint, localisation validation, vocabulary generation and base-revision comparison, and Expo configuration and installed dependency checks.
- A disposable iOS simulator exercised quantity and clause explanations, the restaurant exchange, infinitive forms, longer Swedish roster and log sources, tense feedback and a scoped Library lookup. A saved writing draft survived an App Language switch and process termination. The model and Finnish checklist appeared after comparison. The Finnish fact cue survived a switch to an English counterpart. Both the restaurant reply and the A2 exit reply remained withheld across actual process termination until the preceding feedback was acknowledged. The checks also covered increased text size, keyboard and fixed footers, and all three original reports in English, Swedish and Finnish.
- Both production Hermes exports retained all 170 lessons and 4,000 vocabulary identities, including the previously shipped resources. iOS bytecode grew from 9,539,746 to 9,782,679 bytes (+242,933 bytes). Android grew from 9,544,506 to 9,786,947 bytes (+242,441 bytes).
- Hosted verification is attached to the pull request. The independent language-review queue remains open.
