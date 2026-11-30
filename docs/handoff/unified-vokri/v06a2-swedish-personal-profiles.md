# V06A.2 · Swedish Unit 2 · Who are you?

A learner who has finished Swedish Hello can continue directly to a workshop profile, ask for a missing personal detail and correct the organiser’s record. All five lessons run offline. Swedish and Finnish each have two playable units and ten lessons. Foundations continues beyond these units.

## Playable content

| Lesson | Ordered steps | Normal exercises | Response opportunities | Estimated minutes |
| --- | ---: | ---: | ---: | ---: |
| 2.1 Identify a classmate from a profile | 13 | 9 | 11 | 7–10 |
| 2.2 Say where you live and where you come from | 11 | 8 | 10 | 6–9 |
| 2.3 Find someone who speaks a shared language | 12 | 8 | 10 | 7–10 |
| 2.4 Correct a mistaken profile | 9 | 5 | 5 | 6–8 |
| 2.5 Introduce someone else | 7 | 10 | 10 | 7–10 |
| **One Swedish Unit 2 route** | **52** | **40** | **46** | **33–47** |
| **Finnish, both units** | **152** | **109** | **136** | |
| **Swedish, both units** | **111** | **84** | **98** | |

The optional written stress note counts as one step. Three matching boards each ask for three responses. The ceramics studio’s five turns occupy one checkpoint step. The five library turns bring the packaged bank to **45** exercises, comprising **25** text inputs, **10** choices, **4** token constructions, **3** transformations and **3** matching boards. Across both courses there are **263 steps, 205 packaged lesson exercises, 193 normal-route exercises and 234 normal-route response opportunities**. The separate Finnish Review bank contains 15 unscheduled records. Swedish has two candidate flags on existing course exercises and no separate bank. [Course package](../../../src/content/course/sv-who-are-you.json)

## Manuscript and allocation

The parity tests read the manuscript and both Swedish CSVs directly. They compare the ordered step IDs, required flags, teaching paragraphs, prompts, materials, keyed feedback, alternatives, left and right endpoints, intact token sequences and target identities. Source revision 1.2 makes the QA companion’s *fran/från* distinction explicit in the answer row and adds a bounded wrong-town negative diagnostic to each scenario. The original lesson sequence, profile facts and accepted responses are preserved. Editorial status is `needs_review`. [Manuscript](../../curriculum/swedish/authoring/unit-02-who-are-you-complete-specification.md) · [QA companion](../../curriculum/swedish/authoring/unit-02-who-are-you-coverage-and-qa.md) · [Parity tests](../../../tests/personal-profiles-content.test.ts)

The occurrence join covers 27 introductions, one promotion and 49 reinforcements. The allocation document describes reinforcement as a pool for examples or parallel checks. Of those 49 rows, 33 have an explicit target link in that lesson’s manuscript and 16 are available without a target link. Availability creates no encounter or score. The 27 new IDs comprise 16 productive and 11 receptive introductions. The earlier recognition encounter for `sv-namn-3fcf931a` remains under Swedish 1.2. The promotion at `label-a-profile` makes the same heading productive. It retains one Library identity and one possible Cards enrolment. The cumulative stock is **44 distinct words, 26 productive and 18 recognition-only**. Unit 2’s reached list can therefore show 28 words. The consolidation lesson contributes no formal encounters. [Allocation guide](../../curriculum/swedish/vocabulary/a1_foundations_vocabulary_allocation.md)

Learners see *är, bor, kommer, talar, pratar, jobbar*, bare occupations and languages, and the authored articles on *en vän, ett land, en stad, ett språk* and *ett fel*. The *tala* entry needs a curriculum teaching-form override for *talar*. The catalogue’s *var* ID already means “where”. The Library exposes the plain occupation construction under its phrase family, the two grammar explanations and the optional written stress reference. Reading ahead leaves course encounters and Cards schedules untouched.

## Answers and practical evidence

| Situation | Recorded result |
| --- | --- |
| The learner starts from the right column and selects a mismatched highlighted word | Feedback and the difficulty observation follow the selected left item. The final forced pair is assisted. |
| The learner writes *Pratar du svenska?* | Accepted when asking for the missing language. The transformation that explicitly retains *talar* acknowledges the natural question and gives a form cue. Neither result promotes *pratar* or awards independent lexical credit for *tala*. |
| The learner writes *Vi kommer fran Sala* or *Ratt* | The authored correction identifies the meaningful Swedish letter. A successful retry preserves the first response and records support. |
| The learner writes *Han heter Mio och är lärare* | The coordinated introduction identifies Mio and his job. |
| The learner introduces Liv using her name twice | The introduction can succeed. The job statement, the detail drawn from the displayed reply and actual use of her pronoun have separate observations. |
| The learner supplies *Sala*, *Nej* or a positive home sentence | *Sala* repairs Liv’s field. *Nej* alone leaves the replacement missing. A true home sentence in the final turn leaves the requested negative form unverified. |

Only bounded answers receive the designated result. Word boundaries, name punctuation, raw responses and Swedish letters survive normalization. All checkpoint turns use capability-only knowledge scoring. A reply selection measures reading. Selecting tokens records guided construction. A transformation samples the requested change with its source visible. The productive *namn* and *rätt* candidates retain their exposure, source lesson, editorial and due-target eligibility metadata for later integration.

## The two exchanges

In the studio, Liv uses she, teaches and lives in Sala. The learner asks about Swedish. Acknowledging that attempt unlocks her reply about Swedish and Lund. The learner reports her job and language, replaces the wrong home with Sala and then denies the old claim about Lund. In the library, Amir uses he, teaches and comes from Falun. The learner asks where he lives. His reply gives Skara and English. The report asks for job and home, the repair restores his origin to Falun, and the negative denies Skara as his origin.

Acknowledgement of all five turns completes participation, including an entirely revealed route. The stronger written-exchange statement requires independent first responses on the question, reading, introduction and replacement in the same attempt. The final negative is a separate observation. Explicit further practice opens the other person, appends a new attempt and preserves the completion record. Repeating a previously exposed model retains support. Swedish Hello keeps its original Workshop and Library IDs and seven-turn criterion. [Checkpoint transitions](../../../src/learning/course-store.ts) · [Evidence tests](../../../tests/personal-profiles-learning.test.ts)

## Persistence and release verification

Both course manifests are revision 4. The original opening lessons keep recovery revision 2, and the subsequent lessons keep revision 1. Restoring a course resolves the lesson before replaying each submitted response. The validator checks the selected form, disclosed children, stored presentation, raw answer, assistance, observations and completion ownership. SQLite remains at v6 with 16 learner tables and backup envelope v3.

File-backed tests cover original Cards imports, V03 openings, V04/V05 Hello snapshots, V06A.1 with Finnish Unit 2 and completed Swedish Hello, and current Unit 2 snapshots. Current fixtures cover an unfinished typed answer, partial board, pending transformation feedback, a question awaiting acknowledgement, a disclosed reply, parallel practice and completion. They compare every learner table after restoration, including Cards schedules, duration receipts and historical goals. Substituting a Hello variant or disclosing a future reply fails staging. [Restore tests](../../../tests/backup.test.ts)

Node 24.22.2 and npm 11.19.1 passed clean installation, TypeScript, lint, **428 Jest tests**, 14 vocabulary pipeline tests and seven Python installer guards. Course validation passed 116 checks. Vocabulary validation, regeneration and historical identity comparisons passed for 4,000 entries. Expo public configuration, SDK dependency checks and all 20 Doctor checks passed. Both production Hermes exports contain all 20 lesson IDs, 263 step IDs, 205 exercise IDs, 15 bank IDs and every one of the 3,080 distinct strings and keys in the six course JSON assets.

## Native acceptance

A native accessibility harness operated a disposable 375-point iPhone SE (third generation) running iOS 17. On the V06A.1 build it left a Swedish Hello answer awaiting acknowledgement. The updated build resumed that exact cursor and receipt. A second V06A.1 snapshot with both Hello units and Finnish Unit 2 complete opened Swedish 2.1 directly from Home.

The harness played all five lessons and both five-turn exchanges through native controls. Across 45 exercises and 51 distinct response opportunities it produced 56 submissions, including 49 accepted responses, three known mismatches, two near spellings, one form-specific alternative and one reveal. It read the optional note and exercised the native keyboard, light and dark appearance, and Accessibility Large. Terminating and relaunching Expo Go restored the exact draft, partial matching board, pending transformation feedback, studio question awaiting acknowledgement and studio reply after disclosure.

In the studio, *Pratar du svenska?*, the repeated-name introduction and bare *Sala* succeeded. *Hon bor i Sala* supplied the true home in the negative turn. The recap showed the stronger four-part practical statement. In the library the learner revealed the question and independently selected the correct reply. *Nej* left the replacement missing. The retry with *Falun* retained assistance. The final denial was independent, and the recap offered further practice.

The comparison preserved 16 original lesson attempts, 198 earlier submissions, Cards enrolment, rating, session and both schedule rows. The walkthrough added 590,598 ms of Swedish Course time. A subsequent reference read added 4,432 ms of Swedish Library time. Course browsing and Progress added no Course time in that check. A separate native fixture retained a 20-minute goal, 167 historical day targets and 388 duration rows. The strict backup validator also accepted five genuine disposable databases, including the final walkthrough and a snapshot with transformation feedback pending.

With Metro stopped, the already-loaded app opened a separate studio practice from the library recap, acknowledged a revealed question and graded the reading response locally. The original ten Swedish completion records remained intact.

![Native iPhone SE views of matching, transformation, disclosure, correction and completion](v06a2-simulator.jpg)

Android verification used the production export. Human screen-reader interaction and novice pacing remain unverified. The estimated minutes come from the manuscript. These written interactions produce no speaking or listening assessment.

## V06B

Encode Finnish **Everyday Actions** and Swedish **People and things** from their own Unit 3 manuscripts and allocations. Append each package with its actual prerequisite, retain earlier recovery revisions, and repeat record-level parity, encounter, capability and offline recovery checks. The new checkpoint route metadata is available when a unit authors parallel forms. Contextual Review scheduling remains V07. [Finnish Unit 3](../../curriculum/authoring/unit-03-everyday-actions-complete-specification.md) · [Swedish Unit 3](../../curriculum/swedish/authoring/unit-03-people-and-things-complete-specification.md)
