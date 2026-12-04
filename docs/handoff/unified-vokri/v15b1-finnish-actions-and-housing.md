# V15B.1 — Finnish actions and housing

The Finnish Course now has 56 playable lessons in ten units. Swedish retains 124 lessons and the app has 180 in total. V15B.1 adds 140 minutes of first-pass study across ten lessons. The curriculum owner approved the V15A plan and the authored scope for personal use. Package review metadata still records that independent bilingual or teacher verification has not taken place.

| Unit | Playable lessons, in order | Steps | Exercises across routes | Finnish reading by lesson, in words |
| --- | --- | ---: | ---: | --- |
| 9 · Everyday actions, expanded | Routine endings, ask and negate, choose an infinitive, check a shared routine, arrange a task | 31 | 22 | 33, 35, 36, 37, 28 per route |
| 10 · Home and housing | Home details, say where, say from and to, use the meeting place, check the key collection | 28 | 24 | 41, 37, 36, 42, 32 per route |

The manuscripts include original readings, teaching sequences, contextual feedback, accepted alternatives and named evidence. The word counts use unique main Finnish reading stimuli within each lesson and include headings, times and speaker labels. Reading develops from identifying a task actor and compatible time to distinguishing an object's location, a meeting point and the start or end of a route. [Unit 9 manuscript](../../curriculum/authoring/finnish-extension/unit-09-fi-ext-verbs-complete-specification.md) · [Unit 10 manuscript](../../curriculum/authoring/finnish-extension/unit-10-fi-ext-housing-complete-specification.md)

## Teaching and assessment

- Unit 9 progresses from selected stem/person forms to present negation and finite-verb questions, types 2 and 3, and finite verb plus infinitive. The type 4 and type 5 models receive separate explanations and immediate guided checks. Type 6 and informal spoken variants are written recognition.
- Unit 10 progresses from room descriptions and the inessive to selected sets for static location, source and destination. The shop, library, home, station and stop forms are taught as bounded examples. Inner and outer cases are explained through conventional place expressions. General illative selection and broad noun paradigms remain deferred.
- `fi-verbs-primary` and `fi-verbs-parallel` test a viable time, an offer and a fresh question. `fi-housing-primary` and `fi-housing-parallel` test the key's room, a new meeting point and time, and an independent source form. The 12 authored checkpoint responses preserve route facts and timing, bounded natural alternatives, question person and marking, and separate place/time and direction observations. A checkpoint adds zero formal vocabulary. Wrong options receive local feedback, and later fact cards appear on their own turns.
- QA reproduces correct, partial, unresolved and supported responses, alternate practice, the original receipt, and draft and pending-result recovery. N1 preserves Finnish vowels, and the keys explicitly allow unambiguous `16`, `16.00` and `16:00`-style times where applicable. A model or retry is supported evidence. Open-ended replies outside the checked alternatives remain unverified.

## Vocabulary and language coverage

The ledger and runtime introductions agree on 19 new productive identities, 11 new receptive identities and three promotions (`me`, `auttaa`, `ovi`). Twelve added-form rows cover 25 newly taught forms on reached identities. Five reactivation rows cover nine formerly receptive forms. Three new forms accompany promotions. Finnish now has **226 formal identities, 164 productive and 62 receptive only**. Both catalogue files and all 4,000 canonical IDs were preserved.

All ten lessons have English, Swedish and Finnish App Language presentation. There are 155 teaching blocks, 121 English/Swedish counterpart example glosses, 46 translated exercise instructions and hints, 21 Swedish cue translations, 96 scoped word/form meanings, and 13 Library references. Finnish sources, options and answers remain canonical. There are zero retained English-only exceptions on the new bilingual production tasks. [Further coverage and package hashes](../../curriculum/finnish_a1_extension_localisation_coverage.json)

## Runtime and compatibility

Finnish package revision 10 registers only the two new playable units. `course.fi` reuses `stage.a1-everyday` under the Finnish language key, with a plan of eight units and 40 lessons. The existing Finnish eight-observation Foundations summary stays accessible from Home and Course. Finishing Unit 10 leaves Extension incomplete. Stage-level reporting remains unavailable until the V15B.4 exit. Swedish Extension plans and first-sitting evidence are retained.

A new Finnish Extension attempt opened with a Swedish counterpart uses `finnish-extension-sv-v1`. Its counterpart stays Swedish when App Language or Translation Language changes. An English start continues to use the canonical English cue and an unmarked cursor. Backup validation binds each old and new marker to its language and stage. SQLite remains at v9 and the backup envelope at v5. Existing Finnish Foundations revisions, contextual Review admissions, learning schedules and Swedish packages were kept in place.

## Verification and remaining review

- Local workflow passed with 967 Jest tests in 52 suites, 14 Node pipeline checks, 21 Python checks, TypeScript, lint, localisation, vocabulary base-revision validation, and Expo configuration and offline dependency validation. The backup regression suite covers historical readers and a new v9 active-checkpoint restore. The focused suites exercise all ten new lessons and the original Finnish and Swedish contracts.
- Both production exports are Hermes bytecode v99. Direct bundle inspection found 180 playable lesson IDs and 4,000 vocabulary IDs in each export. iOS is 11,098,356 bytes. Android is 11,100,959 bytes.
- The production iOS bundle cold-launched in a copied simulator Release shell with the same locked native dependencies on a dedicated iPhone 15 Pro simulator. Synthetic Home screens showed the Foundations-to-Extension transition in all three App Languages. After process termination, changing the preferences and relaunching left the housing route, Swedish marker and Finnish draft intact in SQLite. Automated tests checked the displayed frozen cue and full checkpoint interactions. Device Hub interaction was denied, so in-lesson simulator tap-through and keyboard layout remain unverified.
- Hosted verification is attached to the implementation pull request. The final publication report records its observed state.
- Watch type 4/5 recall pacing and unfamiliar natural wording for exact-time offers and meeting confirmations in personal use. The current bounded keys and scoped evidence are explicit in the manuscripts. No unresolved content blocker was found during this pass.

## V15B.2 integration

Rebase the Units 11–12 worktree onto merged V15B.1. Start `lesson.fi-ext-shopping.find-a-size` after `lesson.fi-ext-housing.check-the-key-collection`. Append `fi-ext-shopping.json` and `fi-ext-dates.json` to the Finnish manifest and raise the package revision to 11. Keep existing lesson revisions, both Foundations and Extension cue markers, and all four shipped route identities unchanged.

Register matching overlays in `src/i18n/course/finnish/extension/` and place manuscripts under `docs/curriculum/authoring/finnish-extension/`. The `fi-shopping-primary/parallel` and `fi-dates-primary/parallel` IDs are already reserved in the checkpoint schema. Refresh the Finnish Extension validator counts and coverage. Extend the targeted ledger and route fixtures so all four Extension units reconcile to **66 Finnish lessons and 271 formal Finnish identities**. Retrieve the housing forms and question/negative patterns before independent date and shopping tasks. Keep the final exit configuration for V15B.4. [Parallel implementation contract](../../curriculum/finnish_a1_extension_implementation_contract.md)
