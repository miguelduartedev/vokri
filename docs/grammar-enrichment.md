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

## Optional grammar practice (milestone 8)

Contextual vocabulary Review is tightly coupled to enrolled dictionary words, directional due dates, session cards and lexical ratings. It is not a general grammar scheduler. Grammar practice shares the deterministic course evaluator, existing LearningStore transaction/subscription boundary, review activity clock, LearningFrame, AnswerField, GrammarHelp, GrammarFeedback and reference routes. One additive v10 session table stores the necessary frozen admission keys, source completion identity, draft, cursor, help and existing outcome receipts. It does not contain a separate mastery or scheduling algorithm. Backup envelope 5 accepts database version 10; the recovery journal has a new version 7. Earlier databases migrate with an empty grammar table.

The immutable grammar-v1.json admission list contains 10 Finnish and 7 Swedish standalone exercises. Admit only reviewed explicit IDs with the current matching revision/normalisation/exercise. The historical admission must never be edited: append a new version when authoring changes require it. Completion of the source lesson and recorded encounter with each grammar target are required; written exercises require production-role encounters. This is intentionally more conservative than using reference availability. Recognition-only Finnish inessive and numeral-partitive remain recognition practice; the existing final-in-shop written capability is not promoted. Finnish negative possession and restricted genitive provide written production where authorised; Swedish V2 and agreement use existing assessment contracts. Mixed-target receipts preserve existing target observations but never update Cards schedules. Optional practice is not described as due.

General practice selects at most eight unique exercises round-robin across grammar targets. Concept and comparison scopes use stable IDs; a comparison can have partial coverage. Counts and available patterns are derived from admitted, eligible exercises. Unfinished grammar sessions are resumed, never replaced. Entry points inside an active lesson or review reference are hidden, while general Library/Review can safely use the separately saved session without modifying paused Cards or course attempts. Closing saves automatically because every draft/assistance/receipt change is transactional. The second answer is a supported retry, not a new exercise; completion advances only on Continue. All receipts can be read through grammarReview.receipts(language). They use the existing outcome observations rather than fabricated mastery statistics. No scheduled grammar review, vocabulary rescheduling, or course progress mutation.

The initial admissions cover only five Finnish targets (inessive, numeral partitive, partitive in requests, negative possession, restricted genitive) and three Swedish targets (subject-first routines, time-first order, adjective agreement). Review reference navigation retains session ID and position through nested browsing. Reference visits before submission record support; feedback reference visits never modify recorded outcomes. Optional educational metadata is shown only when compatible with the frozen exercise; otherwise render the frozen prompt/model/feedback. Finnish worked negative-possession feedback and hints supply a production-authorised representative; the inessive worked example remains available in its course. Native device testing and complete curriculum coverage remain follow-up tasks.

### Curriculum coverage inventory (milestone 8)

Inventory of unique canonical `grammar.*` IDs across the shipped course manifests (not learner-specific completion). Every listed concept has an authored encounter; no grammar promotion was found in the current steps. Production roles are permission boundaries, not claims of independent mastery. The written-exercise count includes only existing lesson `text_input` and `transform` exercises with the concept explicitly scored; other exercise kinds and incidental links are excluded. Review-bank counts describe existing unit banks, not admission to optional grammar practice.

| Measure | Finnish | Swedish |
| --- | ---: | ---: |
| Introduced grammar catalogue IDs | 67 | 57 |
| Recognition-role IDs | 52 | 3 |
| Production-role IDs | 15 | 54 |
| Production-role IDs scored by written/transform lesson exercises | 9 | 21 |
| Grammar IDs scored by existing unit review banks | 7 | 0 |
| IDs admitted to dedicated grammar practice v1 | 5 | 3 |
| Production-role IDs admitted to dedicated grammar practice v1 | 2 | 3 |
| Standalone exercises admitted to dedicated grammar practice v1 | 10 | 7 |

Finnish gaps for milestone 9: audit the role/assessment mismatch for early negatives, questions and the inessive; do not silently promote existing recognition-only concepts. Strengthen productive location forms, verb/person/negative patterns, partitive constructions and the 32 Extension recognition concepts. Expand contextual hints, varied examples, exact authored feedback and versioned review admissions. Swedish gaps for milestone 10: 33 production-role concepts have no explicitly scored text/transform lesson turn in the current manifests; inspect other exercise modes before authoring further written production and spaced retrieval. Both languages need broader dedicated practice admissions, not a new evaluator or manufactured mastery score. The current Finnish interior-location comparison has only admitted inessive recognition turns; Swedish word-order comparison has explicit subject-first and time-first turns. The source-lesson gate and eligibility rules remain unchanged.

## Milestone 9 · construction and review

See the [Finnish audit](curriculum/finnish-grammar-audit.md) and [lesson inventory](curriculum/finnish-grammar-coverage.md). Earlier sections describe the behaviour at their respective milestones.

- Author Finnish patterns in `src/content/grammar`. Supply the stem and ending explicitly. Paired bars mark the changing segment. The builder assembles the displayed form, without trying to infer Finnish morphology. The lesson presents the construction before the original prose. Only the canonical step can introduce a concept.
- `fi-exercises.ts` holds supplemental links and exact near keys. Keep IDs used for saved assistance available to replay. Corrections require the recorded near outcome, matching key and authored feedback. Reading post-answer feedback never grants independent evidence on a retry.
- Preserve grammar-v1.json. Version 2 in `src/content/review/grammar-v2.ts` owns its prompts. Treat both the authored rows and their builder as immutable after release. A new interpretation needs a new admission version. The version in each turn selects the grading contract. Current source revision and normalization control new admissions. Reading an old receipt does not require the current lesson exercise.
- In version 2 a topic scopes practice. Multiple choice scores recognition. Written tasks score a separately authorized lexical form only. The grammar concept itself need not have production permission and receives no production observation. The database, envelope, course revisions, course scoring and Cards schedules are unchanged from milestone 8. Closed sessions inform least-recent ordering within the existing round robin. There are no due dates.
- The Swedish comparison contrasts questions, subject-first negation and inversion. The grammar sequence and Swedish practice set remain unchanged.
