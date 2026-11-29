# V02 · Unified shell and bilingual opening lessons

Vokri opens on Home in the saved learning language. Cards remains playable offline. Finnish **Hello** and Swedish **Meet at the door** each have a complete bundled lesson and a read-only teaching preview. The interface stays in English. [V01 architecture and rollout decisions](../../architecture/unified-vokri-architecture-reconciliation.md)

## Entry and return

| Destination | Behaviour |
| --- | --- |
| `/` → `/home` | Recovery runs before preferences and the learner store open. The existing language picker handles first launch. Home prioritises an unfinished Cards session or undismissed summary, then distinct due words, then the opening lesson preview. |
| `/course` | The active package supplies the Foundations stage, unit, opening lesson, objective and study-time estimate. Later lesson titles are informational. |
| `/cards` | Defaults to `/cards/today`. The mounted Today, Discover and My Words tabs keep their nested state during ordinary navigation. Language changes re-resolve the active catalogue, collection or safe listing. Navigation state lasts for the app session. |
| `/review` | Reads the same daily queue as Today. Both due directions for one word count as one word. Starting review freezes cards through the existing store. Re-entering an open session uses its existing ID. First-time and caught-up learners see different empty states. |
| `/library` | Four expandable categories expose the active lesson’s vocabulary, expressions and optional spoken note where available. Empty categories explain their availability. |
| `/lesson/[language]/[lessonId]` | Focused preview outside the tabs. Renders teaching blocks, translations and optional awareness material. Closing returns to the originating Home or Course. An unavailable or foreign lesson resolves to the active Course. |
| `/study` | Focused Cards activity outside the tabs. Existing origin, selection, mode, card order, revealed answer, rating and summary contracts still apply. |
| `/settings`, `/backup`, `/personal/*`, `/collection/*`, `/portability/*` | Existing shared utilities, including language, appearance, directions, sound, haptics, reminders, import/export and full restore. |

The eight build-7 aliases map to the same suffix under `/cards`. They cover `/today`, `/discover`, `/discover/all`, `/discover/deck/:deckId`, `/discover/word/:wordId`, `/my-words`, `/my-words/:id` and `/my-words/collections`. The ID in `/my-words/:id` identifies a collection. The resolver checks the active language and entity before forwarding IDs. Catalogue links preserve a valid topic. Missing or foreign legacy IDs lead to Discover or Collections.

A study URL carries its navigation caller separately from its material source. Home and Review use the Today source. Cards can return to Today or the initiating word, deck or collection. Summary actions can also explicitly open the frozen source. `dismissTo` unwinds to the destination when present and supplies a deterministic destination on a direct launch. A build-7 study URL without a caller keeps its frozen-source fallback, including the deleted-collection and missing-personal-word cases.

The notification listener attaches after hydration and the initial redirect. This ordering matters on a cold launch at `/`, where Home could otherwise win a race with a retained tap. The existing owned reminder still opens `/today` and its alias selects Cards Today, including from Discover. Permission, scheduling, duplicate consumption and restore reconciliation retain the build-7 contract.

## Bundled content

The literal manifest in `src/domain/course/index.ts` imports one JSON file per language from `src/content/course/`. Zod checks shape. The release tests resolve lexical IDs and taught forms against the canonical registry, check ownership, ordered inventories, target links, choice keys, answer contracts and checkpoint children, and exercise malformed packages. Ordered arrays carry sequence independently of semantic IDs. Source revision, content revision and original `needs_review` status travel with each package.

| Package | Ordered teaching and response inventory |
| --- | --- |
| `course.fi / stage.a1-foundations / unit.hello / lesson.hello.greetings` | **13 required steps, 5–7 minutes.** Five instructional steps, seven ordinary exercise steps, one checkpoint. Nine required responses in total, comprising five choices and four text inputs. The checkpoint contains `ex.hello.greetings.check-thanks` and `ex.hello.greetings.check-excuse-me`. Each has its own target, N1 answer, near-spelling feedback and Not sure model. Six Finnish vocabulary identities are introduced. [Finnish manuscript](../../curriculum/authoring/unit-01-hello-complete-specification.md) |
| `course.sv / stage.a1-foundations / unit.first-meetings / lesson.first-meetings.greet-a-classmate` | **12 steps, 4–6 minutes.** Four required teaching steps, one optional written *tack/tak* note, five choices and two text inputs. The two retrievals ask for *Hej* and *Tack*. *Hej då!* and *Hur mår du?* use phrase identities. The wellbeing step formally introduces *bra* and the wellbeing phrase. The linked *hur*, *mår* and *du* remain support. [Swedish manuscript](../../curriculum/swedish/authoring/unit-01-hello-complete-specification.md) |

Preview and Library read these static records. Exercise solutions are reserved for the future runner. Browsing has no encounter, enrolment, attempt, completion or scheduling side effects. Run `npm run course:validate` for the content suite alone. It also runs under `npm test` in CI.

## Verification

- Router tests use the bilingual backup inventory, built through the Cards store. It contains personal revisions, collections and memberships, enrolments, directional schedules, pending exposures, ratings, a revealed unfinished Finnish session and an undismissed Swedish result. Every SQLite table and the original preferences record compare equal after round-trip language switching, opening both previews and visiting Library.
- Navigation checks cover restored Home, the picker, recovery gating, aliases, nested search retention, unavailable lessons, distinct due counts and caller return. Cold and warm notification responses use the native notification mock with the real router. A duplicate after moving to Settings leaves the learner there.
- Local checks use Node 24.22.2 and npm 11.19.1. They cover TypeScript, Expo lint, Jest, the Node vocabulary pipeline, current and historical catalogue checks against `origin/main`, the seven Python installer guard tests, Expo public config, dependency compatibility and Expo Doctor. Local verification passed 191 Jest tests, 14 Node pipeline tests, seven Python tests and all 20 Expo Doctor checks. The iOS and Android Hermes exports each contain both lesson IDs, all 25 step IDs, all 16 exercise IDs and all 16 prompts. The application reads them offline.
- Actual iOS 17 simulator checks used an iPhone 15 Pro (393 pt), an SE (375 pt) and a 15 Plus (430 pt). On the Pro, one Finnish word was enrolled and rated in Cards. Advancing only its two due timestamps in the disposable database produced one due word on Home and Review and two cards in focused study. Leaving returned to Review. Language switching, both focused previews, Cards navigation, Library expansion and Settings were exercised by touch.
- The shell uses the approved masthead, five navigation icons, secondary Cards controls, editorial typography and semantic light/dark colours. At accessibility-extra-large the bottom destinations use horizontally scrollable, fully scaled names. A swipe and tap reached Library. Standard widths keep the five icon-and-label controls visible. These checks cover rendered layout and touch interaction. VoiceOver, TalkBack, hardware keyboards and Android device rendering were outside the verification run.

[Home, Review, Cards and Library](v02-shell.jpg) · [Both courses and focused previews](v02-lessons.jpg) · [Narrow, large-text and wide layouts plus Settings](v02-layouts.jpg)

## Persistence and next milestone

V02 uses SQLite v4, the existing backup format and the existing preferences schema. The native identity remains Vokri Cards, build 7, with bundle ID `com.miguelduartedev.vokri.cards` and slug/scheme `vokri-cards`. Verification used disposable data and simulators. The installed phone build, cached Release payload, receipt and renewal launcher were untouched.

V03 should make precisely these two 1.1 lessons playable. Add explicit Start, the choice and text runner, Finnish checkpoint children, first-response and assistance handling, feedback acknowledgement, pause/resume and completion. Ship the first transactional course state in SQLite v5 together with the v2 backup writer, tested v1/v2 restore and the compatible per-language Cards tab preference. Verify restart around reveal and acknowledgement and recovery of an old bilingual backup. Additional Hello lessons and exercise kinds belong to V04.
