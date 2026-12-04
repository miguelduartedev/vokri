# Vokri — Finnish Curriculum & Vocabulary Sources

**Current Finnish scope.** Vokri ships 46 Finnish A1 Foundations lessons across eight units. Swedish is a separate course, and English, Swedish and Finnish can present either course. V15A plans the next Finnish stage on the existing course. The historical Foundations blueprint records planning decisions. The shipped packages and the coverage audit establish the actual prerequisite baseline.

## Read in this order

| Document | Purpose |
|---|---|
| [Finnish Foundations historical blueprint](./a1_foundations_curriculum_blueprint.md) and [implementation authoring](./authoring/) | Original proposal and shipped content rationale |
| [Finnish A1 Extension blueprint](./finnish_a1_extension_curriculum_blueprint.md) | V15A plan for units 9–16 and 40 additional lessons |
| [Shipped coverage and dependency ledger](./finnish_a1_extension_coverage_and_dependencies.md) | Actual Foundations lessons, form roles and assessment evidence |
| [Finnish Extension assessments](./finnish_a1_extension_assessment.md) | Primary and parallel unit checkpoints plus the written exit |
| [Finnish Extension vocabulary allocation](./vocabulary/finnish_a1_extension_vocabulary_allocation.md) | Reserved identities, form roles and occurrence ledger |
| [V15B implementation contract](./finnish_a1_extension_implementation_contract.md) | Parallel worktree ownership, merge order and narrow runtime changes |
| [Original Finnish 2,000-word CSV](./vocabulary/finnish_2000_curated.csv) | Source of ranked Finnish lemmas, glosses and editorial example metadata — **preserved byte-for-byte** |
| [Original Dataset README](./vocabulary/README.md) | 500-word tiers, ranking methods, Daniel Radice/Yle/Kotus attribution, licences, limits and editorial review flags |
| [Learning Data Architecture](../architecture/content_learning_data_architecture_specification.md) | Typed content and stable IDs, Unit 1 structured fixture, learner state, scheduled review and storage |
| [Mobile-First Tech Stack Plan](../architecture/mobile_first_tech_stack_plan.md) | Expo/React Native V1, shared learning engine, native persistence and incremental build sequence |
| [Existing Nordic Editorial Handoff](../handoff/README.md) | Approved Figma screens, verified design tokens and native UI requirements |
| [Vocabulary Practice Handoff](../handoff/vocabulary-practice/README.md) | Flashcards, Word Match, My Words and optional practice contracts |

## Dataset integrity and attribution

The provided CSV is original source data and was **not edited** for Vokri or Swedish readiness. It remains UTF-8 with BOM and CRLF newlines, with 2,000 distinct Finnish lemmas ranked 1–2,000 and four 500-word tiers: Core, Everyday, Independent and Extended.

These ranks are **pedagogical priorities**, not a scientifically exact ranking of Finland's most frequent 2,000 words. Its English glosses, examples, topic annotations, spoken forms and final usefulness ranks are AI-curated and need Finnish-teacher/native-speaker editorial review before use in production scored teaching.

Preserve the [source README](./vocabulary/README.md) and its CC BY 4.0 attribution to the upstream Finnish frequency project, Daniel Radice, Yle and Kotus. The source README also describes Language Bank of Finland references and ArkiSyn, but no ArkiSyn conversation text was incorporated. Vokri's authored lesson text and exercises should be original rather than adapted from copyrighted Finnish textbooks.

## Historical V1 implementation notes

- **V1 starts at Finnish Unit 1 — Hello.** Unit 4 / 94 encountered words shown in Figma are illustrative, not real initial learning data.
- Use `learningLanguage: fi` in the Finnish course manifest and scope global content identity by both language and stable local ID; e.g., `(fi, vocab.olla)`. A future `(sv, ...)` registry is independently authored, not a copy of Finnish cases/inflections.
- Language-specific learner progress, scheduled-review due dates, saved My Words and practice sessions must not mix when a Swedish course is added.
- Keep the **2,000-word CSV** as the source asset and generate validated normalized JSON for the app; do not hand-transcribe it or copy its entire contents into learner storage.
- Keep optional Flashcards / Word Match separate from scheduled Review; completing a practice board does not mark words mastered or advance course units.
- Avoid a nonfunctional language picker, Swedish placeholder lessons, Next.js/web scaffolding or an accounts backend in V1.
- Retain editorial review markings on new teaching material and track open linguistic questions. Automated source checks establish structural coverage.

**Recommended first Codex task:** inspect the existing repository and design handoff, then implement the Expo foundation and one real Finnish Unit 1 vertical slice powered by the structured content and vocabulary registry.
