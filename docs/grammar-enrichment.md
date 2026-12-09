# Grammar enrichment foundations

Existing course concepts and encounters remain authoritative. The supplementary content in `src/domain/course/grammar-enrichment.ts` enriches only existing IDs and does not change course packages, exercises, evaluator receipts, revisions or SQLite. This avoids changing frozen vocabulary-review admissions or historical backup replay inputs.

- Resolve references using the existing referenceIndex. The optional grammar field exposes richer metadata; legacy references remain unchanged. Search includes the supplied titles, terminology, forms and aliases in English, Finnish and Swedish.
- Use grammarTeaching(language, stepId) for supplementary structured teaching blocks, and grammarAssistance(language, exerciseId) for explicitly authored optional help. These are read-only presentation inputs, not new assessment targets. Do not display assistance by default or alter evidence in this milestone.
- Word transformations carry original and full result, with ordered segments reconstructing the result and semantic ending/stem emphasis. A stem change may have a localized explanation. Do not derive the result from dictionary form plus suffix.
- Sentence comparisons contain full sentences, ordered multiword constituents, roles and emphasis. Constituents reconstruct the sentence with spaces; attach punctuation to its constituent.
- All new explanatory copy uses en/fi/sv entries (the same three supported app locales); select interface language for explanations, counterpart language for glosses, falling back to English if the counterpart equals the target language. Target-language examples and forms are invariant. Future renderers should localize roles via the existing interface message resources.
- Add relationships only to existing same-language introduced-in-content grammar identities. The actual learner's introduction status is still derived from encounters by referenceIndex; no new state is stored.
- Author exercise assistance that guides the decision without supplying the answer. Preserve scored targets, recognition/production boundaries and accepted alternatives. The inessive and V2 examples demonstrate this; the supplied kylä example does not become an assessment target.
- Validation checks structure, reconstruction, ownership and complete locale entries, not linguistic truth. Review examples editorially. Structured feedback and additional comparison patterns can be added when their UI is implemented.

The next milestone implements reusable renderers against these contracts. No new UI, scoring or persistence is introduced here.

## Shared native presentation (milestone 3)

Use `EducationalBlocks` from `src/ui/grammar.tsx` with validated blocks and the target learning language. The component uses the existing theme, Type primitive and locale context. Optionally pass the interface locale or a session's saved counterpart; same-language counterpart selection falls back to English.

- `word_transformation`: optional `originalSegments` reconstruct the original word and can highlight a changed consonant. Result segments reconstruct the full result. Supply localized `stemChange` copy (e.g. pp → p) to explain a change, including deletions.
- `form_comparison`: ordered forms each have a localized label, complete form, segments, translation and optional localized note. Preserve spaces in segments. Emphasis roles are ending, stem and cue (e.g. an article). The validator requires exact reconstruction.
- Inline emphasis uses nested native text so words remain contiguous. Position labels and explicit ending/stem/cue explanations make the content meaningful without color.
- Measured container width and font scale determine whether comparisons are inline or stacked. No fixed-height text containers or disabled font scaling.
- Light tokens follow the Figma periwinkle/apricot variables; dark variants are deliberately adapted for contrast. These tokens do not imply correct or incorrect feedback.
- The component has no learning state, evaluator, persistence, network or navigation dependency. Subsequent milestones will integrate it in teaching, help, feedback, Library and review. No production preview route is added.

Native visual parity and VoiceOver behavior require device verification; automated rendering tests are not a substitute for that.
