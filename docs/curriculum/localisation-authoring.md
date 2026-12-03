# Localisation-ready Course authoring

Use this workflow for V13B.3 and subsequent milestones. Canonical exercises retain the English teaching contract and authored Swedish or Finnish material. Give presentation components semantic identities when several belong to one step. A heading, explanation and bilingual example are separate pieces even when they share a step.

1. Keep lesson, step, exercise, route, evidence and vocabulary IDs stable. Choose a new block ID such as `before-finite-verb` for a new explanation inside a step.
2. Identify the role before translating. Interface commands use `t()`. Instructions, grammar prose, example translations and hints use Course presentation fields. Learner answers, targets, scenario facts, distractors, token order and assessor keys stay canonical.
3. For translation tasks, author a separate instruction and labelled counterpart cue. Include the cue language. Preserve the same meaning and constraints. A same-language or missing counterpart falls back to English. A completed exercise keeps its original cue, answer keys and historical feedback.
4. Bind private writing models, checklists and reference captions to a meaningful ID. Leave their target-language model text untouched. Reveal a checklist or model only at the original acknowledgement boundary.
5. For each translated exercise, test the same task and answer in each locale. Check keyboard, accessible labels, route recovery and earlier disclosures for accidental hints. An example in the studied language must never become the visible answer to an independent task.
6. Mark new copy `needs_review` in the authoring record. Record missing coverage separately from intentionally preserved target text. Test with `npm run localisation:check` and the localisation Jest suite.

For example, the presentation overlay for `ex.hello.i-am-you-are.introduce-aino` has the English assessment cue `I am Aino`, a Swedish and a Finnish instruction, and a short standard-writing hint. The keyed answer `olen aino`, the target language and the saved outcome stay in the canonical package. An explanatory block in the same lesson can have ID `pattern` under `step.hello.i-am-you-are.person-pattern` with its two translations. Move or insert blocks using their IDs and retain any unchanged fields.

For new authored content, group overlays by content identity and preserve the original field role in review. The pilot uses explicit lesson, step and exercise presentation fields. Extend coverage to checkpoint captions, feedback dimensions, capability blocks and model comparison text using the same stable identifiers as those fields are translated.

## V13B.3 pattern

Units 21–22 encode canonical exercises and the corresponding presentation records from their complete manuscripts. Give each teaching block and self-assessment item an ID. Bind prompt, feedback, options, source captions and checklist copy to the semantic exercise or block ID. For an explicit response correction, use the same answer key the existing evaluator uses. Preserve target-language choices and source material as authored. Attach any assessment fact card as a separate canonical cue with its language.

The exercise evaluator sees the same canonical task in every locale. Match feedback against its response key for display and retain the saved outcome. Unit and Library labels use their unit, concept or phrase IDs. Catalogue overlays still use canonical word IDs. Tests compare package and presentation parity with the manuscripts and check that all translated IDs resolve.

## L04.2 pattern

For a mixed source, localise only the facts or labels authored in English. Leave every Swedish source line that the learner must interpret as authored. Attach the presentation to the existing exercise ID and keep it behind its original checkpoint boundary. Verify both routes using the source facts and keyed answer before reviewing the wording.

An English prompt that contains a production cue can be presented as a short localised instruction and a separate English or Finnish cue. This applies to quoted cues and to whole English prompts that would reveal the answer if translated into Swedish. The original prompt remains the assessment source. A production cue uses the counterpart recorded when the attempt starts. Record the cue set and any justified English-only cues in the existing coverage check. For scoped senses, include the taught form and original sense with the word ID. Use the existing stage evidence and receipts for translated reports.

## L04.3 pattern

A2 source documents often contain longer assessed readings or paired material. Keep the Swedish wording and preserve the original amount of incidental support. A translated caption can sit beside a verbatim source. The coverage ledger lists protected teaching blocks by step and block ID.

Translate explicit English fact cards using the exercise's ID, and exercise the Finnish and English versions through the same stage and attempt recovery contracts. Keep source-role nouns and facts fixed. Check production instructions in the Swedish interface for copied answer strings, even if the spoken and written learning language is Swedish. For independent writing, retain the original Swedish model behind comparison and give each checklist item a stable ID.
