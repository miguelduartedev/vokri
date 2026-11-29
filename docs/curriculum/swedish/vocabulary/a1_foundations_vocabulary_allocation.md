# Swedish A1 Foundations vocabulary allocation

**Milestone 03 · `course.sv` · `stage.a1-foundations` · `needs_review`**

A learner can introduce themselves using *heter* in the first unit, recognise *jobbar* in another person's profile in the second, use it to describe a routine in the fourth and distinguish *jobbar* from *jobbade* in the seventh. The catalogue supplies the enduring identity. The occurrence in the course determines the sense, form, help available and evidence the learner can give.

The nine units allocate **183 distinct Swedish catalogue IDs**, including **117 productive** and **66 recognition-only** at stage exit. There are **222 required teaching forms**, **30 inherited construction families** and **one additional fixed farewell**. One proposed lexical sense, referential *den*, is unresolved as a catalogue mapping. Its communicative task is teachable through grammar. The allocation is ready for Unit 1 drafting. Independent Swedish teacher review and reviewed speech recordings are outstanding.

## Reading and maintaining the allocation

- The [target inventory](a1_foundations_lexical_targets.csv) has one row per `(languageId, wordId)`. The catalogue columns copy the Swedish source. The curriculum gloss, learner expression, teaching forms and lesson references describe this stage. `firstEncounterLessonId` includes planned, glossed support. `firstFormalLessonId` begins an actual learning obligation. `referenceCountForm` and `referencePresent` serve the author. Only the listed teaching forms enter practice.
- The [occurrence ledger](a1_foundations_vocabulary_occurrences.csv) gives the unit and lesson IDs from the [detailed blueprint](../swedish_a1_foundations_curriculum_blueprint.md). Filter by `lessonId`, then by `event`. An introduction has an initial production or recognition role. A promotion starts production after recognition. Reinforcement can teach a new form of an established item. A supplied word stays visible or glossed, including when another form of that same item already requires recall.
- Read `forms` in the stated sense and construction. The separator ` | ` lists alternatives to practise. `newlyTaughtForms` marks the first formal appearance of the exact expression. `newProductiveForms` separately marks the first time the author models and practises it for retrieval. `formTeachingLessons` traces each form to its first formal lesson. For an independent form check, find its earlier or same-lesson entry in `newProductiveForms` and teach it before hiding the cue. A learner who fails that check can still succeed at the practical task.
- `prerequisiteLessonId` is the preceding planned encounter, which can be support. `recognitionOriginLessonId` identifies the formal origin of every promotion. `nextUse` points to a subsequent formal lesson or names a proposed future review unit. Later-stage pointers suggest a context for retrieval. The allocations stop at U9. The two CSVs are the detailed authoring records. Update them together and recompute the tables here if a role, form or route changes.

### What was matched

Start from the learner's task in the blueprint, select a sense and a plausible later use, then inspect the source lemma, POS, display, English, example, notes, inflections, spoken forms, provenance and flags. Look up the exact assigned ID in the generated Swedish registry. The source and generated items use the same identity. Rank and tier help break ties between equally useful words. They do not determine lesson order. For example, *heta* earns its place because the learner needs to give a name. Case, diacritic and spacing variants help locate candidates but cannot settle the sense. English is the language of instruction.

If the sense fits, reuse the ID and compare the required form with named catalogue fields. Where forms are missing, record the smallest attested teaching overlay that serves the task. For a construction, decide whether the learner must retrieve the turn, fill a supported slot or only understand it. If it is incidental, gloss it or use a familiar substitute. Record a gap when the required lexical function lacks a compatible entry. Only an explicit later catalogue decision can change an identity or create a new one. Cards exposure and curriculum scoring remain independent evidence. [Swedish catalogue and provenance](../../vocabulary/swedish_2000_curated_README.md) · [Swedish source QA](../../vocabulary/swedish_2000_curated_QA.md) · [Shared vocabulary registry](../../../architecture/vocabulary-engine.md) · [Cards review contract](../../../handoff/vokri-cards/vokri-cards-data-and-review-contract.md)

## Workload by unit and lesson

A direct introduction starts productive teaching. R introduces recognition. ↑ spends one productive slot on an existing R target. **Distinct additions = direct + R. New P = direct + ↑.** R introduced in one unit can become P in another. The 183 distinct introductions generate 643 planned occurrences, including 11 promotions, 434 reinforcements and 15 supplied occurrences. All nine unit endings have zero new lexical introductions, promotions and assessed forms.

| Unit | Original P/R | Direct | R | ↑ | New P | Distinct added |
| --- | --- | --- | --- | --- | --- | --- |
| 1 · Hello! | 16/8 | 8 | 9 | 1 | 9 | 17 |
| 2 · Who are you? | 20/10 | 16 | 11 | 1 | 17 | 27 |
| 3 · People and things | 20/8 | 11 | 8 | 2 | 13 | 19 |
| 4 · Your everyday life | 24/10 | 18 | 9 | 2 | 20 | 27 |
| 5 · Shopping and fika | 24/12 | 13 | 9 | 2 | 15 | 22 |
| 6 · Free time | 22/10 | 12 | 8 | 2 | 14 | 20 |
| 7 · What did you do? | 18/8 | 7 | 8 | 0 | 7 | 15 |
| 8 · Family and relationships | 22/10 | 14 | 9 | 1 | 15 | 23 |
| 9 · People, then and now | 14/8 | 7 | 6 | 0 | 7 | 13 |
| **Stage** | 180/84 | 106 | 77 | 11 | 117 | 183 |

The original 168 direct introductions, 84 R and 12 promotions would have yielded 180 P and 252 distinct IDs. The allocation uses 62 fewer direct introductions, seven fewer R and one fewer promotion. Consequently the stage has 63 fewer P and 69 fewer distinct targets. The plan allowed room for more names, goods and verbs. Their inclusion now would compete with repair in U1, form changes in U5–8 and transfer in U9. The reduced budget still supports every dominant task. U1 and U2 each add one more receptive label or profile item than the original unit estimate. These receive visible choices during comprehension.

### Which words enter each unit

These are catalogue headwords. Consult the ledger for the actual Swedish a learner sees or retrieves. For instance, *klocka* first appears productively as *klockan*. The ↑ column crosses unit boundaries when necessary.

| Unit | Direct introductions | Recognition-first introductions | ↑ |
| --- | --- | --- | --- |
| 1 | hej, tack, jag, heta, du, ja, igen, ursäkta | bra, välkommen, namn, förnamn, hur, må, vad, efternamn, skriva | bra |
| 2 | vara, hon, han, lärare, bo, komma, i, från, vi, tala, svenska, engelska, var, nej, inte, rätt | vän, jobba, läkare, de, här, land, stad, språk, prata, ni, fel | namn |
| 3 | en, ett, nyckel, kort, bok, rum, där, ligga, och, men, sakna | ha, penna, kvitto, mobiltelefon, det, bord, borta, väska | här, ha |
| 4 | adress, två, gata, tre, fyra, börja, klocka, åtta, när, hemma, morgon, gå, sluta, nio, vänta, dörr, på, fem | sju, tjugo, halv, tid, läsa, lektion, sent, port, plats | sju, jobba |
| 5 | kaffe, vatten, mjölk, med, bulle, bröd, den, vilja, ägg, betala, kunna, kosta, krona | köpa, fika, meny, ost, smör, dricka, mer, pengar, pris | köpa, kvitto |
| 6 | tycka, film, simma, rolig, spel, spela, ofta, ibland, kväll, ledig, fredag, lördag | se, musik, ny, program, sällan, alltid, kanske, tillsammans | läsa, se |
| 7 | igår, idag, göra, förut, nu, istället, träffa | förrgår, dag, nyss, biljett, tidigare, förr, ändra, plan | — |
| 8 | syster, bror, familj, min, din, barn, förälder, känna, henne, mig, dig, hjälpa, glad, pigg | sambo, syskon, partner, deras, hans, hennes, dem, trött, ledsen | vän |
| 9 | bild, foto, flytta, då, kollega, fortfarande, också | område, år, besök, arbetsplats, som, relation | — |

### Lesson budgets

The old P/R figures below are the Milestone 02 estimates. Current P includes ↑. “New forms” counts first formally taught expressions across roles. “First for recall” counts first productive uses, including a familiar form newly promoted. These columns overlap. Reuse counts earlier IDs with a reinforcement event, including a newly taught form of that ID. The column describes the pool available for examples or parallel checks in that lesson.

| Lesson | Original P/R | P incl. ↑ | R | ↑ | New forms | First for recall | Reuse |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1.1 | 3/2 | 2 | 2 | 0 | 4 | 2 | 0 |
| 1.2 | 4/2 | 2 | 2 | 0 | 4 | 2 | 0 |
| 1.3 | 4/2 | 3 | 3 | 1 | 5 | 3 | 4 |
| 1.4 | 5/2 | 2 | 2 | 0 | 4 | 2 | 6 |
| 1.5 | 0/0 | 0 | 0 | 0 | 0 | 0 | 16 |
| 2.1 | 5/3 | 5 | 4 | 1 | 8 | 5 | 4 |
| 2.2 | 5/3 | 5 | 3 | 0 | 8 | 5 | 4 |
| 2.3 | 5/2 | 4 | 3 | 0 | 7 | 4 | 9 |
| 2.4 | 5/2 | 3 | 1 | 0 | 4 | 3 | 6 |
| 2.5 | 0/0 | 0 | 0 | 0 | 0 | 0 | 26 |
| 3.1 | 5/2 | 5 | 2 | 1 | 6 | 5 | 1 |
| 3.2 | 5/2 | 3 | 2 | 1 | 4 | 3 | 8 |
| 3.3 | 5/2 | 2 | 2 | 0 | 8 | 6 | 5 |
| 3.4 | 5/2 | 3 | 2 | 0 | 5 | 3 | 8 |
| 3.5 | 0/0 | 0 | 0 | 0 | 0 | 0 | 17 |
| 4.1 | 5/2 | 5 | 2 | 0 | 7 | 5 | 5 |
| 4.2 | 5/2 | 5 | 2 | 1 | 6 | 5 | 7 |
| 4.3 | 5/2 | 4 | 2 | 1 | 5 | 4 | 8 |
| 4.4 | 3/1 | 2 | 1 | 0 | 3 | 2 | 7 |
| 4.5 | 6/3 | 4 | 2 | 0 | 6 | 4 | 5 |
| 4.6 | 0/0 | 0 | 0 | 0 | 0 | 0 | 25 |
| 5.1 | 6/4 | 4 | 3 | 0 | 8 | 5 | 4 |
| 5.2 | 6/3 | 3 | 2 | 0 | 7 | 5 | 7 |
| 5.3 | 6/3 | 3 | 2 | 1 | 7 | 6 | 10 |
| 5.4 | 6/2 | 5 | 2 | 1 | 7 | 6 | 5 |
| 5.5 | 0/0 | 0 | 0 | 0 | 0 | 0 | 26 |
| 6.1 | 6/3 | 4 | 2 | 1 | 6 | 4 | 4 |
| 6.2 | 5/2 | 3 | 2 | 0 | 9 | 7 | 6 |
| 6.3 | 5/3 | 3 | 2 | 0 | 7 | 6 | 6 |
| 6.4 | 6/2 | 4 | 2 | 1 | 5 | 4 | 10 |
| 6.5 | 0/0 | 0 | 0 | 0 | 0 | 0 | 21 |
| 7.1 | 5/2 | 2 | 2 | 0 | 5 | 3 | 5 |
| 7.2 | 4/2 | 1 | 2 | 0 | 8 | 6 | 6 |
| 7.3 | 5/2 | 2 | 2 | 0 | 5 | 3 | 6 |
| 7.4 | 4/2 | 2 | 2 | 0 | 5 | 3 | 8 |
| 7.5 | 0/0 | 0 | 0 | 0 | 0 | 0 | 17 |
| 8.1 | 6/3 | 4 | 3 | 1 | 10 | 8 | 5 |
| 8.2 | 5/2 | 4 | 3 | 0 | 11 | 8 | 9 |
| 8.3 | 6/3 | 5 | 1 | 0 | 7 | 6 | 8 |
| 8.4 | 5/2 | 2 | 2 | 0 | 8 | 6 | 6 |
| 8.5 | 0/0 | 0 | 0 | 0 | 0 | 0 | 24 |
| 9.1 | 4/2 | 2 | 2 | 0 | 4 | 2 | 8 |
| 9.2 | 4/2 | 2 | 1 | 0 | 3 | 2 | 9 |
| 9.3 | 3/2 | 1 | 2 | 0 | 3 | 1 | 7 |
| 9.4 | 3/2 | 2 | 1 | 0 | 3 | 2 | 11 |
| 9.5 | 0/0 | 0 | 0 | 0 | 0 | 0 | 35 |
| **Stage** | 180/84 | 117 | 77 | 11 | 222 | 156 | 434 |

### Where the learning load falls

| Lessons | Instruction and assessment boundary |
|---|---|
| 1.1–1.5 | A learner can choose the right greeting, then leave with *Hej då!* Teach the farewell as a distinct whole turn. In 1.4 offer *Igen, tack* or *En gång till, tack* for a repeat. Model *Hur stavas det?* separately for spelling. A supplied letter sequence resolves a real ambiguity on a badge. Retrieve one suitable repair on a fresh badge. Avoid scoring every letter, the passive ending or general question formation. |
| 2.1–3.5 | Use bare *lärare* after *är* and bare language names after *talar*. *En bok* begins with the referent and article together. Show the same book again and model *boken* in 3.3 before eliciting a known object. *Böcker* is outside this allocation. In 3.3 check *det* by selecting an antecedent. Reserve written retrieval of either stand-alone referring pronoun for an expressly taught grammar task. |
| 4.1–4.6 | First locate the address, then establish the hour. Read *halv nio* with a clock showing 8.30. Teach *nio* for recall in 4.4. Use familiar roster verbs in 4.3 before moving a whole time expression in front in 4.4 (*På morgonen jobbar jag*). Provide the opening group. A word-order check asks the learner to put the action before the subject. Use one new address or time on the check and supply any unallocated digits. |
| 5.1–5.5 | Model bare *kaffe* and a serving *en kaffe* at the counter. Establish *bullen* and *brödet* before pointing to them. In 5.3 rehearse two actual quantity pairs, *en bulle/två bullar* and *ett ägg/två ägg*. Elicit one pair per order. *Kronor* is a bounded currency form. Supply the quote when scoring payment or receipt. *Skulle vilja* can remain visible. |
| 6.1–6.5 | First choose *tycker om film* or *tycker om att läsa*. In 6.2 demonstrate *en rolig film, ett roligt spel, två roliga filmer* and leave the noun visible. In 6.4 use *ska se* with a known activity and a calendar. Hearing *Vill du följa med?* adds a social turn, without requiring the particle verb on its own. |
| 7.1–7.5 | Model *jobbade* on a dated event and *bodde* in a contrast with the present. Allow a date and one familiar past verb for an update. In 7.2 supply one of the three pairs *gör/gjorde, ser/såg, är/var* while working on another. Teach each before retrieving it. A familiar infinitive and time cue alone cannot establish a past form. |
| 8.1–8.5 | Keep *vänner* visible in 8.1. Teach it after *mina* in 8.2. *Min vän, mitt barn, mina vänner* change with the possessed referent. In 8.2 retrieve *din* with a common-gender noun. Introduce *dina* in an 8.3 exchange and *ditt* with a neuter referent in 8.4. Keep the ownership cue visible when testing the new adjective. In 8.3 identify actor and recipient before retrieving *mig, dig, henne*. Keep *dem* receptive. In 8.4 use *ett barn är piggt* and *mina vänner är pigga*. Supply the referents. Independent definite plural formation belongs later. |
| 9.1–9.5 | Use dates and a change of speaker to retrieve known forms. Supply *som* in a guided join and test who fits a description. At 9.5 the ledger is a pool across four stations and parallel forms. Select one useful response per situation and record only what was actually elicited. Four stations estimated at 2–4 minutes each imply 8–16 minutes before transitions, instructions or repair. The 9–13 minute lesson estimate needs a novice pilot in full authoring. Allow a pause and resume. |

## Recognition that becomes production

At each arrow, start with comprehension of the familiar meaning, model the productive form, change one detail with help, then remove the cue for a fresh practical response. The two exact lesson IDs and the next retrieval are on the promotion row. A successful recognition choice alone cannot establish recall.

| Target | R → P | Receptive encounter | Productive encounter |
| --- | --- | --- | --- |
| *bra* | 1.1 → 1.3 | Choose the guest who says they feel fine in Bra, tack. | Hear or read the wellbeing question, complete Bra, tack with a cue, then reply to a new partner from memory. |
| *namn* | 1.2 → 2.1 | Point to the field for a name on a badge form. | Copy the field heading Namn above a profile, then label a new badge from memory. |
| *här* | 2.2 → 3.1 | Match Jag bor här to the person who lives in the town shown. | Locate the item at the speaker's desk, complete Här, then hand over a different item using Här from memory. |
| *ha* | 3.1 → 3.2 | Match Jag har ett kort to the finder holding the card. Supply the full sentence. | Rebuild Jag har en bok with a model, switch the object, then report possession from a new claim slip. |
| *sju* | 4.1 → 4.2 | Identify number 7 on one of two entrance signs after reading the word. | Match sju to 7, complete the displayed hour, then give the start time from a new clock. |
| *jobba* | 2.1 → 4.3 | Find who works at the pictured school from the line Lo jobbar här. Gloss the location. | Recognise jobbar on the roster, replace the subject with a model, then say who works that morning. |
| *köpa* | 5.1 → 5.3 | Use a supplied customer thought Jag vill köpa kaffe to identify what they intend to buy. | Complete vill köpa with a model, then request two items from a different order slip without the verb cue. |
| *kvitto* | 3.2 → 5.4 | Find the receipt among labelled objects from a picture and its matching label. | Find the receipt, rehearse Ett kvitto, tack, then ask for one after a second purchase. |
| *läsa* | 4.3 → 6.1 | Match hon läser to the morning activity showing someone reading a book. | Match a book to läser, model Jag tycker om att läsa, then state the reading preference without the activity label. |
| *se* | 6.1 → 6.4 | Choose the film-watching activity when the caption reads se en film. | Use Vi ska se en film with a supported slot, then suggest seeing a film from a new calendar. |
| *vän* | 2.1 → 8.1 | Match en vän to the friend, as distinct from the colleague in a supplied profile. | Rehearse en vän and supplied min + vän. Introduce another friend without the relationship label. |

**Twelfth proposal, 3.3 → 4.5.** Read *Var är nyckeln? Den ligger här.* with the key pictured and the referent marked. In 4.5 give a new key-location prompt, supply the pronoun for rehearsal and fade the cue for the bounded grammar response. Record pronoun-reference evidence under grammar. The sole catalogue *den* is a determiner whose example points to a jacket. Its gloss spans two functions. The later pointing use in 5.2 starts a separate, directly productive lexical route. One lost lexical promotion changes the budget by one. The communication objective survives.

## Forms, senses and evidence

The inventory counts each distinct pair of catalogue ID and required expression once. *En bok* and *boken* count as two forms of one ID. Bare *kort* and article-bearing *ett kort* represent different practice contexts. *Tycker om* is one expression on *tycka*. An ending, supplied *bordet*, model sentence or accepted spelling variant earns no separate lexical target. A spelling may serve more than one grammatical function, so check the occurrence and context when designing a task.

`catalogueListedForms` means an exact match in the lemma, display or named noun, verb or adjective fields. `additionalTeachingForms` lists expressions outside those fields. An example sentence can support an expression even when its inflection field is empty. The inventory supplies a SALDOm morphological entry (`morphologyLocator`) for nouns, verbs, adjectives and designated pronoun forms. The entry establishes specific written forms. Vokri's catalogue example, notes and the communicative task determine which meaning is being taught. A reference form in the inventory creates no extra recall demand. [Språkbanken, SALDO morphology, 2017-09-19](https://doi.org/10.23695/agcm-ny22) · [How to look up a morphological entry](https://sprakbanken.se/en/resources/saldo/ws)

| Decision | Evidence and teaching consequence |
|---|---|
| *Heta* | `sv-heta-4e28a655` names a person. SALDOm `heta..vb.1` gives present *heter*. In 1.2 identify a speaker from a badge, change the supplied name in *Jag heter …*, then introduce oneself as a new badge holder with the model hidden. In 1.3 obtain another person's name. In 2.1 reuse *heter* to identify a third person. Neither the infinitive nor the past is a U1 test. [Naming verb and its present](https://svenska.se/?activeTab=so&q=heta) |
| *Fika* | `sv-fika-717476fe` is the noun. Read *en fika* within *ta en fika*. Supply *ta* when the break is the intended meaning. A verb meaning to take a coffee break would need its own compatible sense. SALDOm distinguishes `fika..nn.1` and verbal entries. [SAOL, noun and verb](https://svenska.se/?activeTab=saol&q=Fikat) |
| *Kort* and *resa* | `sv-kort-e5983aeb` covers a card. Use *ett kort*, then *kortet*, then bare *kort* after *betala med*. SALDOm `kort..nn.1` has definite singular *kortet*. The adjective “short” is a different function. `sv-resa-964d6699` has a mixed English gloss, but its POS, example and editorial note select the verb “travel”. Neither the travel verb nor the trip noun is needed as a target here. Flag the noun for a later travel allocation. [SO, resa](https://svenska.se/?activeTab=so&q=resa) |
| *Den* and *det* | `sv-den-7168bc1f` supplies the determiner in *den här bullen*. Keep the standalone “it” gap on the grammar route above. `sv-det-7265d18b` has pronoun POS and a gloss that supports neuter “it”. Its weather example has a different function, so add a visible card antecedent for the 3.3 recognition check. Identifying *Det är …*, introducing *Det här är …* and pointing *det här brödet* each need their own contextual explanation. A learner who produces the frame need not retrieve either referential pronoun. [Svenska Akademiens grammatik, vol. 2, Pronomen](https://svenska.se/SAG_Volym_2.pdf) |
| *Ska* | The catalogue's `sv-skola-08478013` is a school noun. SALDOm `skola..vb.2` supplies *ska* for the modal verb. Teach *Vi ska se en film* as family 23, with the following verb in its base form. *Vill köpa* and *kan betala* also take a bare infinitive. In *tycker om att läsa*, teach *att* inside the activity construction. |
| Noun gender, count and article | Record *en nyckel/nyckeln*, *ett rum/rummet*, *en bulle/bullen/bullar* and *ett ägg/ägg* only at the lessons indicated. Each has a matching nominal SALDOm paradigm. *Pengar* stays plural. At the counter *vatten, mjölk, smör, ost* name substances. *Brödet* can identify the loaf. Keep the coffee substance and serving readings explicit. SALDOm distinguishes `kaffe..nn.1` and `kaffe..nn.2`. [Counted servings, including en kaffe](https://multigram.ulb.ac.be/swe/Singulier) |
| Language names and occupations | The source displays *en svenska* and *en engelska* with language glosses. Its examples and the language task support *talar svenska/engelska*. SALDOm distinguishes the language and person noun entries at each spelling. Use a bare occupation in *hon är lärare*, though the dictionary count form is *en lärare*. Review these display labels separately from the course overlay. [Svenska Akademiens grammatik, vol. 3, nominal phrases](https://svenska.se/SAG_Volym_3.pdf) |
| Adjectives and people | SALDOm `rolig..av.1` verifies *rolig/roligt/roliga* before known nouns. `pigg..av.1` verifies *pigg/piggt/pigga* after *är*. Vokri has separate IDs for *jag/mig, du/dig, hon/henne, de/dem*. Use those identities where their learner role fits. Keep *mitt/mina* with *min* and *ditt/dina* with *din*. In SALDOm these possessives occur under `jag..pn.1` and `du..pn.1`. The catalogue's separate *mitt* is an adverb in its example. Written *de* and *dem* remain distinguishable even where speech uses *dom*. [SAG II, Pronomen §18](https://svenska.se/SAG_Volym_2.pdf) · [Isof, de and dem](https://frageladan.isof.se/faqs/25461) |
| Dated forms and other small words | SALDOm attests *är/var, ser/såg, gör/gjorde, bor/bodde, jobbar/jobbade* under the respective verbs. Keep question-word *var* on its own existing ID. Model *i dag, i går, i förrgår, i stället* consistently. Accept the applicable joined variants in a meaning check. Use *mår* only in the wellbeing sense. [Isof, spacing of common expressions](https://frageladan.isof.se/faqs/23289) · [SO, må in a wellbeing question](https://svenska.se/?activeTab=so&homografNr=1&id=inr618055&q=m%C3%A5) |

## Missing entries and review decisions

Search the checked-in headwords, display fields, alternate spellings, inflections, phrases and examples. A word appearing in the example attached to a different item gives evidence of use but cannot supply an ID for the word itself.

| Needed form or sense | Affected lesson and disposition | Authoring or assessment consequence |
|---|---|---|
| *hej då / hejdå*, goodbye | 1.1 and 1.5. No standalone farewell entry. The *hej* row is a greeting. Teach *Hej då!* as a whole departure turn paired with an actual arrival. [SAG II, Interjektioner §14](https://svenska.se/SAG_Volym_2.pdf) | Ready as a phrase. Recognise at 1.1 exit, rehearse and fade the cue before any independent farewell check. |
| *stava / stavas*, spell / is spelled | 1.4, 1.5 and later repair. No appropriate headword. `stava..vb.1` attests *stavas*. Keep the verb supplied inside family 5. | Ready as a repair turn. A check of productive passive formation or independent *stava* would require new teaching. |
| *granne*, neighbour | U8–9 person profiles. No matching headword. *Grannar/grannarna* in other entries are inflected examples. Keep an optional labelled neighbour or use *en vän*. In 9.3 use the allocated *en kollega* when the relationship really is a colleague. [SO, granne](https://svenska.se/?activeTab=so&q=grannarna) | Ready with the supplied relationship or a rewritten fictional profile. Independent recall of “neighbour” needs a future catalogue decision. |
| Modal *ska*, verbal *fika*, noun *resa* | Family 23 covers the modal in 6.4. Use noun *fika* in U5 and omit the verb from recall. A later travel task may require *en resa*. The only matching catalogue headwords for the latter two functions carry the other POS. | No Foundations drafting dependency. Catalogue-level scoring of any of these functions needs editorial work. |
| Standalone *den*, it, referring to an en-word | 3.3 and 4.5. One unresolved proposed target sense. The available determiner ID fits the separate U5 pointing task. | The grammar check can proceed with a clearly named antecedent. Block credit to a canonical referring-*den* item pending a reviewed sense policy. |
| Optional menu and profession labels | *Te* as a drink and *yrke* as a field label lack exact matching heads. A café can offer the already allocated coffee or water. Use a known occupation or an English field label on a supported profile. | Neither requires an additional target. Do not silently add recall of menu alternatives or form headings. |

The missing strings and nonmatching senses above have different outcomes. Exactly **one** of the twelve proposed lexical promotion routes remains unmapped. Four ordinary teaching needs have a phrase or supplied-word solution (*hej då, stava, ska, granne*). Optional alternate vocabulary and excluded homographs add no learner obligations. A future catalogue editorial pass can review the *den*, *mitt*, *svenska/engelska* and *resa* rows and decide whether to add independently useful senses. It can preserve existing Cards history while doing so.

## Construction accounting

The [numbered roadmap](../swedish_a1_foundations_curriculum_blueprint.md#phrase-and-construction-roadmap) supplies 30 reusable families. One additional farewell brings the separate phrase/construction inventory to **31**. This count includes optional receptive families. It is not a count of 31 independently produced turns. The grammar exercise on referential *den*, inflection practice, number recognition and word order sit outside this family total.

| Family | First use and component vocabulary | What the author can ask for |
|---|---|---|
| 1–3 | 1.1 *Hur mår du?* → *bra*. 1.2 *Jag heter …* → *jag, heta*. 1.3 *Vad heter du?* → *du, heta*. | Match a wellbeing reply, retrieve a name turn, then obtain a missing name. The fixed question can precede analysis of *vad*. |
| 4–5 and farewell | 1.4 *En gång till, tack* and *Hur stavas det?* → *tack* and the purpose of repair. 1.1 *Hej då!* has its own departure meaning. | Retrieve one repair that solves a missing detail. Supply letters and the internal verb. Choose or use the whole farewell with a departing partner. |
| 6–10 | 2.1 *Jag är …* → *vara, lärare*. 2.2 *Jag bor i … / Jag kommer från …* → *bo, komma*. 2.3 *Talar du …? / Var bor …?* → *tala, var*. | Give an occupation, distinguish residence from origin and ask for a missing language or location. Use a supplied name or place. |
| 11–13 | 3.1 *Det är …*, 3.2 *Jag har …*, 3.4 *Jag har …, men …* → object nouns, *ha, men*. | Identify an object, claim it, then distinguish it from a missing item. Supply identifying *det*. |
| 14–16 | 4.2 *När börjar …? / Klockan …* → *när, börja, klocka*. 4.5 *Vänta …* → imperative *vänta*. | Obtain the start time and give the meeting instruction. The bounded command needs no general imperative rule. |
| 17–21 | 5.1 *[order], tack*. 5.3 *Jag vill ha … / Jag skulle vilja ha …*. 5.4 *Vad kostar det? / Kan jag betala med …?* → *vilja, ha, kosta, kunna, betala*. | Retrieve one ordinary order and a price or payment question. Offer family 19 as a visible polite alternative. Do not assess conditional forms. |
| 22–24 | 6.1 *Jag tycker om … / att …* → *tycka, läsa*. 6.4 *Vi ska … / Vill du följa med?* → *se, vilja*. | Choose an activity, offer a plan, interpret an invitation before reusing it as a turn. Supply *ska* in the frame while learning to change the activity. |
| 25–26 | 7.2 *Vad gjorde du …?* → *göra*. 7.3 *Förut … Nu …* → *bo, jobba, förut, nu*. | Ask about one completed event, then contrast a past habit with a current one. |
| 27–29 | 8.1 *Det här är …* → *vän*. 8.2 *min/mitt/mina …* → *min, barn, vän*. 8.3 *… känner …* → *känna, henne*. | Introduce a person, identify an owner and distinguish who knows whom. Change one viewpoint at a time. |
| 30 | Preview in 8.5. Formally recognise in 9.3, *en vän som …* → *vän, som*. | Select the person, then join two supplied facts with help. Two separate sentences suffice for an open introduction. |

## Validation and Milestone 04 handoff

The 183 inventory keys resolve against both the 2,000-row source and generated Swedish registry at the merged Milestone 02 baseline. The 643 ledger rows cover the nine semantic units and all 46 lesson IDs. Each target has one formal introduction. Every promotion names its earlier receptive encounter. Each productive target recurs productively in a later lesson. Every recognition-only target has later formal comprehension practice. A supplied appearance never starts the recall clock. New-form and first-recall columns reconcile against earlier teaching, including all nine consolidation lessons.

For example, a Unit 1 author can filter `lesson.first-meetings.give-your-name`. They will find *jag* and **(sv, sv-heta-4e28a655)** for production, with *namn* and *förnamn* as recognition labels. A fresh badge elicits *Jag heter Lo* after a model with a different name. Filter `lesson.first-meetings.ask-a-name` to see *heter* reused in an exchange. Filter the same word ID at U2, U8 and the U9 exit to find progressively different people to identify. Independent use of the name frame earns no automatic mastery of other forms or of spontaneous speech.

The repository vocabulary validator checks Swedish and Finnish source integrity and the Finnish curriculum references. Its historical identity and generation check compares against `origin/main`. The vocabulary pipeline and runtime-registry suites exercise those existing contracts. Allocation checks additionally compare exact IDs, senses, POS and source metadata, valid parent/lesson relationships, chronological introductions and promotions, form prerequisites, recurrence and the arithmetic above. All checks passed. They establish documentary consistency. The scenario choices, glosses, retrieval schedule, reference overlays and workloads are AI-authored editorial proposals.

Unit 1 drafting can proceed using the fixed repairs, the *heta* overlay and fictional badges. Before scoring or recording, a Swedish teacher should review the naturalness and acceptance of short replies (*Bra, tack*, *Igen, tack*), distinguish asking for repetition from spelling, and check the pace with novices. Later review should prioritise the *den/det* prompts, noun and serving displays, the U7 irregular pairs, and the U8 perspective and agreement prompts. Pronunciation, recordings, spoken reductions, timing and independent learner performance remain unverified. Listening and speaking claims require separate evidence. The U9 station timing needs a pilot during full authoring.
