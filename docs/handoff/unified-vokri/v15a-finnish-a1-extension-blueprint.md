# V15A — Finnish A1 Extension blueprint

**Status** `approved` · Design baseline `36cd942`

The curriculum owner approved this design for personal use at the start of V15B.1, including morphology pacing, ordinal practice, recipient/source alternatives and the bounded object-case contrasts. Independent native-speaker and teacher verification remains separate.

The shipped Finnish Course has 46 A1 Foundations lessons across eight units. Its formal vocabulary inventory is 196 canonical identities, with 142 productive and 54 receptive only. The audit found 289 distinct lexical ID/surface pairs, 49 separately encountered phrase IDs and 35 nonlexical encounter IDs. The independently sampled baseline includes specific person, question and negative frames, familiar food and quantity chunks, clocks and days, and singular descriptions and movement phrases. Several named source and outer local cases were taught for recognition. Productive use of these forms, systematic noun/verb contrasts, the past and object selection have their own teaching steps in the Extension. [Coverage and dependencies](../../curriculum/finnish_a1_extension_coverage_and_dependencies.md)

## Plan and allocations

| Pair | Units | Lessons | First-pass minutes | Cumulative Finnish lessons |
| --- | --- | ---: | ---: | ---: |
| V15B.1 | 9 Expanded actions, 10 Housing | 10 | 140 | 56 |
| V15B.2 | 11 Shopping, 12 Weather and dates | 10 | 140 | 66 |
| V15B.3 | 13 Past, 14 Visits and invitations | 10 | 147 | 76 |
| V15B.4 | 15 Work, 16 Arrangements and exit | 10 | 155 | 86 |

**Total** 40 new lessons and 582 minutes (9 h 42 min). The 200 vocabulary ledger rows reserve 77 new productive and 64 new receptive IDs, 11 promotions, 58 additional productive forms on already reached IDs, nine activated receptive forms, and one separately scoped sense. Eight new spellings belong to promotion rows and are counted separately from the additional forms. Combined Finnish coverage is 337 IDs, 230 productive and 107 receptive only. The plan uses the existing catalogue. [Lesson blueprint](../../curriculum/finnish_a1_extension_curriculum_blueprint.md) · [Vocabulary allocation and ledger](../../curriculum/vocabulary/finnish_a1_extension_vocabulary_allocation.md)

The revised 2020 *Suomen mestari 1* provides the sequencing reference. Vokri uses the shipped starting point and moves into selected verbal endings and gradation, six taught local-case functions and nouns, time anchors, a bounded past, practical reasons and role marking, then the partitive/whole-object contrast. Broader verb type 6 production, plural obliques, perfect, full pronoun cases and the wider object system remain A2 work. Finnish reading is preserved in every App Language. Short writing progresses into connected updates and private model comparison. [Publisher’s revised edition](https://finnlectura.fi/oppimateriaalit/suomi-toisena-kielena/suomen-mestari/uudistettu-suomen-mestari-1/)

## Assessment and implementation

Each unit reserves primary and parallel checkpoints. The written exit comprises ten turns across an opener and three stations, with a withheld reply, independent short writing, fresh controlled probes and an 11-dimension first-sitting report. Store/report rules distinguish independent and supported evidence from participation. Original Finnish Foundations completion and its eight written observations stay separately available. [Assessment](../../curriculum/finnish_a1_extension_assessment.md)

V15B.1 owns the language-scoped reuse of `stage.a1-everyday`, frozen Swedish cue integration, package/variant validation and shared report dispatch within existing SQLite v9 and backup v5. Manuscripts, translations and fixture preparation can proceed in pair-owned worktrees. Runtime registration and merges proceed B.1 → B.2 → B.3 → B.4. V15C verifies the merged 210-lesson application and performs release work separately. [Parallel implementation contract](../../curriculum/finnish_a1_extension_implementation_contract.md)

The design was checked against the actual manifest and runtime introduction resolver. All lesson IDs, 40 unlock edges and ledger records were reconciled against the shipped Course and enriched Finnish catalogue. The assessment review checked both routes per unit, fact order, supported form pre-teaching and disclosure. The existing localisation validator and 28 Finnish Foundations and Course content tests passed. Detailed answer keys and their parity across locales belong to V15B. V15B can implement the approved type 4/5 pacing, ordinal practice, recipient/source alternatives and bounded object probes. Check the natural equivalence of each finished answer key during authoring. Reading lengths and time budgets are editorial estimates. Independent Finnish teaching review remains open.
