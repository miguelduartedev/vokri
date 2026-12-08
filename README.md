<p align="center">
  <img src="assets/ios-icon.png" width="104" height="104" alt="Vokri wordmark on a deep pine background" />
</p>

<h1 align="center">Vokri</h1>

<p align="center"><em>A little further, every day.</em></p>

<p align="center">A personal, offline-first language learning app for Finnish and Swedish.</p>

<p align="center">React Native · Expo · TypeScript · SQLite</p>

<p align="center">
  <a href="docs/showcase/home.png"><img src="docs/showcase/home.png" width="30%" alt="Finnish home screen with lesson continuation and daily goals for both languages" /></a>
  <a href="docs/showcase/sentence-builder.png"><img src="docs/showcase/sentence-builder.png" width="30%" alt="Swedish sentence-building exercise using movable word tokens" /></a>
  <a href="docs/showcase/discover.png"><img src="docs/showcase/discover.png" width="30%" alt="Finnish vocabulary discovery with search and curated decks" /></a>
</p>

<p align="center"><sub>Daily learning · Interactive lessons · Vocabulary discovery<br />Figma design previews with illustrative learner data. Select any screen to view it at full size.</sub></p>

## Why I built Vokri

While learning Finnish and Swedish, I wanted an app that suited the way I learn: building a foundation of useful vocabulary, understanding how the language works, and revisiting what I've learned through regular practice.

I built Vokri for myself to bring structured courses, contextual grammar and independent vocabulary study into one calm, offline-first experience. It is also an exploration of how to build a maintainable language-learning system, from the design of individual exercises to the persistence of learning history.

The emphasis is on practical communication, useful vocabulary, understanding patterns and making steady progress without unnecessary distractions.

## The learning experience

### Structured courses

Vokri introduces vocabulary and grammar through practical situations, moving from greetings and everyday activities towards connected writing, reading and more independent communication. Lessons combine authored explanations, written answers, sentence construction, matching and multi-turn scenarios.

Course vocabulary can be revisited independently in Cards. The Library provides searchable references for encountered vocabulary, expressions, grammar and spoken-language notes. Unfinished lessons resume from their saved turn, including partial answers and matching boards.

<p align="center">
  <a href="docs/showcase/course.png"><img src="docs/showcase/course.png" width="30%" alt="Swedish course with A1 stages and an expanded A2 Foundations unit" /></a>
  <a href="docs/showcase/matching.png"><img src="docs/showcase/matching.png" width="30%" alt="Finnish lesson matching destination forms to their English meanings" /></a>
</p>

<p align="center"><sub>Design previews — course progression and matching practice.</sub></p>

The curriculum is being developed towards A2 in both languages. The current playable inventory is:

| Course stage | Finnish | Swedish |
| --- | ---: | ---: |
| A1 Foundations | 46 lessons | 46 lessons |
| A1 Extension | 40 lessons | 34 lessons |
| A2 Foundations | Planned | 44 lessons |
| **Total** | **86 lessons** | **124 lessons** |

These are written-learning pathways, not certified CEFR assessments. Finnish A2 and further Swedish curriculum expansion remain future work.

### Understanding grammar in context

I want to understand why a sentence works, not just remember which answer is correct. Finnish case endings and Swedish word order are good examples of patterns that become much easier to use once their underlying structure is clear.

The current courses include authored grammar explanations, transformation exercises and answer-specific feedback. The Library makes taught grammar available for later reference.

The next design direction gives these explanations greater visual structure: showing how forms are constructed, contrasting related patterns, and making corrections easier to understand.

<p align="center">
  <a href="docs/showcase/grammar-finnish.png"><img src="docs/showcase/grammar-finnish.png" width="30%" alt="Finnish grammar design showing talossa, talosta and taloon with highlighted endings" /></a>
  <a href="docs/showcase/grammar-swedish.png"><img src="docs/showcase/grammar-swedish.png" width="30%" alt="Swedish grammar design comparing statement, question and time-first word order" /></a>
  <a href="docs/showcase/grammar-feedback.png"><img src="docs/showcase/grammar-feedback.png" width="30%" alt="Grammar feedback design explaining the partitive form kaksi omenaa instead of kaksi omenat" /></a>
</p>

<p align="center"><sub>Grammar design previews — word construction, sentence structure and explanatory feedback. These richer layouts illustrate the intended direction, not a claim that every shown interaction is already shipped.</sub></p>

### Vocabulary and spaced repetition

Cards is an independent vocabulary-learning workspace built around a shared offline catalogue of **2,000 Finnish and 2,000 Swedish entries**. The lists are informed by corpus frequency and curated for practical usefulness, rather than presented as an objective ranking of the most frequent words.

Each language has four pedagogical tiers:

| Tier | Ranks |
| --- | --- |
| Core | 1–500 |
| Everyday | 501–1,000 |
| Independent | 1,001–1,500 |
| Extended | 1,501–2,000 |

Learners can explore curated decks, search and filter the full catalogue, or build their own collections of words, phrases and sentences. Entries include translations, examples and selected grammatical or spoken-language forms where available.

Study uses active recall in recognition, production or mixed directions. The three self-ratings — **Again, Almost, Knew It** — determine the next review interval. Word Match adds another way to practise, and selected authored prompts also support contextual scheduled review. Progress is kept separately for each direction without duplicating a word's identity.

<p align="center">
  <a href="docs/showcase/flashcards.png"><img src="docs/showcase/flashcards.png" width="34%" alt="Revealed Finnish flashcard for kiitos with English meaning, an example and three self-rating buttons" /></a>
</p>

<p align="center"><sub>Flashcard design preview — active recall and scheduled review.</sub></p>

### A little every day

Daily learning goals and measured study time help make progress visible without relying on streaks. Finnish and Swedish have separate progress towards the daily target, with weekly, monthly and all-time learning history. A configurable local reminder helps maintain a routine.

The interface supports English, Finnish and Swedish presentation, with configurable translation language and language-specific learner state. Light, dark and system appearance share the same design system.

<p align="center">
  <a href="docs/showcase/learning-time.png"><img src="docs/showcase/learning-time.png" width="34%" alt="Weekly learning-time history comparing Finnish and Swedish study activity" /></a>
  <a href="docs/showcase/dark-appearance.png"><img src="docs/showcase/dark-appearance.png" width="34%" alt="Vokri home screen with dark appearance and daily goals" /></a>
</p>

<p align="center"><sub>Design previews — learning history and dark appearance.</sub></p>

## Design and engineering

Vokri's visual identity uses warm ivory, deep pine, Newsreader editorial typography and Inter for interface text. Shared controls, scalable type, safe-area handling and accessible interaction states keep the experience consistent across its learning modes.

The underlying engineering separates authored learning content from learner state and presentation, allowing the curriculum and vocabulary to evolve without discarding existing progress.

```mermaid
flowchart TD
    App["Native app · Expo Router"] --> Course["Course & Library"]
    App --> Cards["Cards & Review"]
    App --> Progress["Home & learning history"]
    Course --> Domain["Shared learning domain"]
    Cards --> Domain
    Progress --> Domain
    Content["Bundled course packages & vocabulary catalogues"] --> Domain
    Domain --> State["Local learner store · SQLite"]
    App --> Prefs["Local preferences"]
    State --> Backup["Local backup & restore"]
    Prefs --> Backup
```

| Engineering area | Approach |
| --- | --- |
| Offline-first | Course packages, generated catalogues, fonts and other learning assets are bundled; learner data persists locally in SQLite. |
| Stable vocabulary identity | Language-scoped references connect course encounters, vocabulary entries, personal collections and review history independently of changing display text or rank. |
| Reproducible content | A Node ingestion pipeline validates curated CSVs, preserves identifiers and generates deterministic runtime catalogues and a digest manifest. |
| Data-driven lessons | Validated lesson packages define teaching steps, exercises, accepted answers, prerequisites and feedback. |
| Learning state and recovery | Persistent attempts, drafts, matching boards and directional review schedules preserve progress across navigation and restarts. |
| Localisation | Separate presentation resources and learning-language identities preserve canonical answers and recorded evidence across language changes. |
| Data ownership | Vocabulary interchange and checksummed full local backups support export, migration and restoration. Full backup files are not encrypted; store them privately. |

## Development status

Vokri is an actively developed personal project targeting iOS and Android. The latest documented personal iPhone release includes 210 playable lessons and 4,000 vocabulary entries. The vocabulary catalogue, structured lessons, scheduled review, progress, Library, local reminders, appearance preferences and backup tools are implemented.

Finnish A2, further Swedish content and the richer contextual grammar designs remain development goals. Educational content has been structurally validated and curated for personal use; independent bilingual and teacher review remains outstanding. The application is not a formal language assessment or certification.

See the [current release handoff](docs/handoff/unified-vokri/v15c-finnish-a1-extension-release.md), [unified architecture and roadmap](docs/architecture/unified-vokri-architecture-reconciliation.md) and [showcase image provenance](docs/showcase/README.md).

## Getting started

Use Node **24.22.2** (see [`.nvmrc`](.nvmrc)) and npm **11.19.1** (see [`package.json`](package.json)). The native app uses Expo SDK 58, React Native 0.88, React 19 and Expo Router.

```sh
nvm use
npm install --global npm@11.19.1
npm ci
npm start
```

Open in a compatible Expo Go client using the Metro QR code, or run on a configured simulator/emulator:

```sh
npm run ios
npm run android
```

iOS requires macOS and full Xcode with a simulator runtime; Android requires a configured Android Studio virtual device. Install native dependencies using `npx expo install` to maintain SDK compatibility.

For a standalone installation that runs without Metro, see the [personal iPhone installation, renewal and update guide](docs/handoff/vokri-cards/personal-ios-installation.md). The repository does not include app-store credentials.

## Testing and quality assurance

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Strict TypeScript checks |
| `npm run lint` | Expo ESLint rules |
| `npm test` | Jest app/domain tests and Node vocabulary pipeline tests |
| `npm run course:validate` | Authored course structure and answer-contract checks |
| `npm run vocabulary:validate` | Source, identity and curriculum-reference validation |
| `npm run vocabulary:generate` | Regenerate runtime catalogues and manifest |
| `npm run vocabulary:check` | Verify deterministic output; optionally use `-- --base origin/main` for historical identity checks |
| `npm run localisation:check` | Localisation coverage and consistency |
| `npx expo config --type public` | Resolve native configuration |
| `npx expo install --check` | Check Expo dependency compatibility |
| `npx expo-doctor` | Diagnose Expo project health |
| `npm run bundle` | Export Android and iOS bundles to ignored `dist/` |

The [Mobile foundation workflow](.github/workflows/mobile.yml) runs a clean install, catalogue reproducibility, type checking, linting, localisation checks, tests (including Python tooling), native configuration/dependency checks and both platform exports on pull requests.

## Developer documentation

| Area | References |
| --- | --- |
| Application architecture | [Unified architecture](docs/architecture/unified-vokri-architecture-reconciliation.md) · [Localisation](docs/architecture/localisation.md) |
| Course and progress | [Lesson recovery](docs/handoff/unified-vokri/v04-complete-bilingual-hello-units.md) · [Review, Library and progress](docs/handoff/unified-vokri/v05-review-library-progress-history.md) · [Daily goals and study time](docs/handoff/unified-vokri/v04-5-learning-time-and-daily-goals.md) |
| Vocabulary and Cards | [Vocabulary engine](docs/architecture/vocabulary-engine.md) · [Validation](docs/architecture/vocabulary-engine-validation.md) · [Discover architecture](docs/architecture/vokri-cards-discover.md) · [Cards learning and scheduling contract](docs/handoff/vokri-cards/vokri-cards-data-and-review-contract.md) |
| Data portability | [Full local backup](docs/handoff/vokri-cards/full-local-backup.md) · [Vocabulary interchange](docs/handoff/vokri-cards/vocabulary-interchange-v1.md) |
| Native app | [Daily reminders](docs/handoff/vokri-cards/daily-reminders.md) · [Personal iPhone installation](docs/handoff/vokri-cards/personal-ios-installation.md) · [Android foundation QA](docs/handoff/vokri-cards/foundation-qa.md) |

Application routes live in [`app/`](app), learning and vocabulary contracts in [`src/domain/`](src/domain), bundled content in [`src/content/`](src/content), learner persistence in [`src/learning/`](src/learning), preferences in [`src/preferences/`](src/preferences), and shared controls and theming in [`src/ui/`](src/ui).

## Sources and acknowledgements

The Finnish catalogue draws on Daniel Radice's Yle news frequency backbone, informed by broader language resources including the Language Bank of Finland and ArkiSyn. The Swedish catalogue draws on the Swedish Kelly List from Språkbanken Text at the University of Gothenburg, with additional linguistic references. Curation, examples and pedagogical rankings are not equivalent to independent linguistic validation.

- [Finnish vocabulary sources, methodology and attribution](docs/curriculum/vocabulary/README.md)
- [Swedish vocabulary sources, methodology and attribution](docs/curriculum/vocabulary/swedish_2000_curated_README.md)
- [Finnish vocabulary enrichment](docs/handoff/unified-vokri/v11-finnish-vocabulary-enrichment.md) and [Swedish vocabulary enrichment](docs/handoff/unified-vokri/v10-swedish-vocabulary-enrichment.md), including morphology and source notes
- [Curriculum and authoring materials](docs/curriculum)
- [Inter and Newsreader font licences](assets/licenses)

Third-party resources retain their respective attribution and licence terms. This repository does not declare a project-wide open-source licence.
