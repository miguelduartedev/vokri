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

## Contextual help (milestone 4)

The existing lesson runner exposes Grammar help on version-2 written turns only when explicit assistance is authored for that exercise. An optional blocks array uses the shared EducationalBlocks renderer; it is independently authored for the exercise, never populated automatically from the full reference. Ordinary hints remain visible in their previous location. The inessive and V2 examples use different target words/sentences from the assessed answers.

The panel starts collapsed per turn. Persisting assistance succeeds before exposing help. The optional checkpoint grammarHelp marker records hint or reference (reference takes precedence). It survives collapsing, retry, navigation and restart; entering the next turn creates a fresh checkpoint. No database migration or course revision is needed. The existing evaluator's supported-evidence path is used when the marker exists; accepted answers and classifications are unchanged. Each new supported submission stores its explicit source with the existing presented JSON, preserving legacy array receipts. Backup validation replays the marker only for the relevant written turn, checks monotonic support, and retains legacy semantics when absent. Existing historical receipts and vocabulary review snapshots are untouched. Older app versions may not understand new optional fields in backups; this is forward compatibility, not a promise of downgrade compatibility.

Learn more resolves the stable, language-scoped reference, saves the current draft and records reference support, then pushes the existing reference route. The mounted lesson retains its scroll and disclosure state; fallback navigation can resume a matching active attempt. Contextual reference detail renders enriched blocks; general Library presentation is unchanged until milestone 7. A reference can contain more information than the inline hint, which is why visiting it records support.

No grammar help is automatically generated for unlinked or unenriched exercises. Native keyboard, scroll and assistive-technology behavior still require device verification.

## Explicit teaching (milestone 5)

The existing grammar_explanation step resolves grammarTeaching(language, step.id). Enriched steps keep every authored, localised prose block and append the explicitly authored structured visualisations. The redundant automatically generated concept-form heading is suppressed only for the enriched concept and its related IDs; unrelated vocabulary and phrases remain visible. Legacy steps keep their previous rendering. This deliberately avoids brittle prose rewriting or a new document composition engine. A short amount of repetition between the explanation and its visual representation is intentional: the original authored boundaries (including recognition-only examples) must remain intact.

The first production integrations are the inessive and front-vowel steps in Where Are You?, the linked interior-triplet step in Finnish A1 Extension housing (shop stem change), the two V2 steps in Swedish Everyday Life, and the singular then plural agreement steps in Swedish Free Time. The Foundations location recap is not linked to a grammar ID, so the stem-change fixture is attached to the existing Extension teaching step instead. Swedish singular agreement does not introduce plural ahead of its existing step.

Grammar teaching references reuse the existing lesson-origin reference route and do not write grammarHelp, change the checkpoint, or record additional assessment evidence. Concept encounters still originate exclusively from canonical teaching steps. All supplementary examples are presentation-only. No canonical package, revision, accepted answer, scoring or persistence changes are required.

Native visual parity and screen-reader testing remain device-verification tasks.

## Educational feedback (milestone 6)

The supplementary `grammar-feedback.ts` catalogue is keyed by existing exercise and concept IDs. It has three presentation kinds: correction (existing exact specific-feedback key), reinforcement (accepted canonical form), and worked (existing Not sure reveal). It validates the owner, model, key, locale completeness, block structure and duplicate associations. The resolver consumes persisted raw response and outcome, checking the recorded classification, model and authored feedback string. It never reevaluates or rewrites a receipt. Unknown/ambiguous responses, alternative forms and incompatible historical content retain their existing feedback. Specialized and multiline evaluators, matching and tile sequences are intentionally not supported by this first catalogue.

Four production examples: the Finnish two-apples choice (option c, not a fabricated typed answer), Swedish Klockan sju hon börjar transformation, Swedish roligt adjective completion, and Finnish Olen kaupassa Not sure. The UI displays the actual submitted text (the selected choice label for multiple choice), with authored examples explicitly supplementary. The V2 visual shows the canonical authored mistake pattern; raw capitalization and punctuation remain in the submitted-answer label. Correct reinforcement is collapsed by default and worked explanations use ordered existing educational blocks. No plural agreement is introduced in the singular reinforcement. Worked explanations deliberately reveal the model only after the existing Not sure submission.

References use the existing lesson-origin route and do not write assistance or mutate a pending receipt. Existing retries and their evidence are preserved; retaining the incorrect draft is deferred rather than changing checkpoint semantics. No canonical package, revision, accepted answer, evaluation, migration, review or backup contract changes. Use exact existing feedback keys; do not infer grammatical mistakes from edit distance. Native visual and accessibility verification remains a device task.

## Grammar Library (milestone 7)

Grammar uses the existing course-derived reference index, including unseen concepts. Explicit stable-ID categories supplement the existing enrichment category; anything unclassified remains visible under Other grammatical patterns. Filter states use the canonical `met` encounter flag, not mastery or reference-reading history. Search reuses the existing diacritic-preserving reference search, including supplementary aliases. Existing non-grammar references retain their previous listing and detail behavior.

The same reference route renders enriched content from general Library and lesson origins. Common mistakes are standalone authored examples, not evaluator keys. Comparisons use validated stable IDs, existing grammar concept IDs and EducationalBlocks; `fi-interior-location` illustrates the three location relationships without manufacturing elative/illative assessment identities, and `sv-main-clause-order` compares subject/time first. These IDs and concept IDs are the intended practice integration inputs for milestone 8; practice is deliberately hidden until real grammar review exists. Reference links carry the original lesson origin through nested browsing. No learning evidence or canonical packages are changed.

The first canonical source is shown as Covered in; it is informational, not a lesson start action. Native screenshot and screen-reader testing remain device tasks.
