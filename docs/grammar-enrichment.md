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
