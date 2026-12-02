# V10 Swedish vocabulary enrichment

The catalogue retains 2,000 Swedish IDs in their original rank order. The Finnish CSV and generated catalogue are byte-identical to main. The 92 playable lessons and their authored senses, forms and evaluation contracts are unchanged.

## Audit and enrichment

The [machine-readable audit](../../curriculum/vocabulary/swedish_v10_audit.json) records the V09 baseline and the V10 result. The [editorial decisions](../../curriculum/vocabulary/swedish_v10_editorial.json) record the choices that required sense disambiguation, field exclusions, variants or revised copy.

| Measure | V09 baseline | V10 |
| --- | ---: | ---: |
| Nouns with gender supplied | 950 of 974 | 967 of 973 |
| Nouns with all three additional forms | 200 | 880 |
| Nouns with all applicable fields, including gender | 201 of 973 | 972 of 972 |
| Verbs with present, preterite and supine | 137 of 405 | 406 of 406 |
| Adjectives with neuter and plural | 141 of 250 | 235 of 250 |
| Adjectives with all applicable fields | 141 of 242 | 242 of 242 |
| Rows with one or more original QA flags | 1,222 | 141 |

Applicability follows each taught sense. There are 967 nouns for which gender is relevant. Five entries teach a plural-only sense, and *skull* is fixed in expressions such as *för hennes skull*. Calendar names, collectives and mass nouns have their missing slots recorded explicitly. Countable senses such as a kind of cheese retain usable plurals. The adjective denominator excludes fixed entries such as *fler* and *äldre*, while entries such as *rädd* still teach their applicable plural. The noun and verb totals moved by one because the existing *reda ut* sense uses a verb.

The edit updated 63 English glosses, 37 bilingual example pairs, 254 usage notes, 9 spoken-form fields and 35 display forms. The spoken-form changes include five additions, one label clarification and moving three standard written time variants to their usage notes. The audit removed 1,205 flag occurrences. Three added nouns carry forward the dictionary-check flag with editorial forms (*tidbokning*, *vägbeskrivning*, *användarnamn*). The other remaining flags describe Kelly provenance or presentation choices, including bare mass-noun display, multiword expressions and plural-only senses.

| Entry | Before | V10 |
| --- | --- | --- |
| *en allergi* | Gender and example only | *allergin*, *allergier*, *allergierna* |
| *vatten* | Bare display and neuter gender | Adds *vattnet*, keeps the everyday mass-noun scope |
| *sopor* | Plural-only note without a paradigm | *sopor*, *soporna*, with the household-rubbish sense |
| *en dom* | Court gloss mixed with informal *de/dem* and a pronoun example | Court-ruling gloss, *domen*, *domar*, *domarna*, and an original court example |
| *gifta* | Verb gloss mixed with the adjective | *gifta sig*, *gifter sig*, *gifte sig*, *gift sig*, on the original ID |
| *bra* | Agreement forms without context | Invariant agreement and the comparison *bra, bättre, bäst* in the note |
| *tycka* | Combined opinion and liking gloss | Opinion gloss and a note on *tycka att* and *tycka om* |
| *sen* | Adjective entry with the adverb example *Vi ses sen!* | *Bussen är tio minuter sen*, with the adverb explained under *sedan* |

The automated pass scanned all 2,000 rows for exact spellings, compatible POS/paradigms, target-form use in examples, missing bilingual fields, colliding labels and source flags. Gloss accuracy, translation nuance, register and naturalness required editorial assessment. That pass concentrated on detected discrepancies and high-use entries and kept good existing text. It was AI-assisted and carries no independent bilingual review or teaching approval.

The audit finds 350 overlapping English gloss labels involving 649 entries. Many are legitimate synonyms. Word Match retains its stricter runtime collision guard and continues to use the taught meanings for Course-derived pairs. Concise catalogue glosses and supplemental notes keep contextual distinctions available without making the cards dictionary articles.

## Sources and reproducibility

Morphology extracted and adapted from Språkbanken (2017), *SALDO’s morphology*, Språkbanken Text, University of Gothenburg, DOI 10.23695/agcm-ny22. This work uses the 19 September 2017 LMF XML edition (128,036 lexical entries, 254,107,385 bytes) under Creative Commons Attribution 4.0 International. The Vokri extract selects relevant entries and paradigms, prefers ordinary contemporary forms, and records explicitly omitted or separately verified forms. The full XML is stored locally outside Git. [Resource and download](https://spraakbanken.gu.se/en/resources/saldom) · [Data citation](https://doi.org/10.23695/agcm-ny22) · [Licence](https://creativecommons.org/licenses/by/4.0/)

1,617 of 1,629 noun, verb or adjective entries have a selected SALDOM record. SALDOM directly supports 5,354 supplied fields across 1,611 entries. The ledger records four independently published field values and 27 editorial forms separately. The 12 entries with no selected record include fixed forms, recent compounds and *wifi*. The audit records each applicable field’s provenance. Swedish Academy dictionaries served as reference material. Språkrådet explicitly supports *gymmet/gymmen*, lowercase *wifi* with *wifit*, and the overlap between *innan* and *före*. No external example sentences or definitions were incorporated. [Svenska Akademien’s dictionaries](https://svenska.se/) · [Gym](https://frageladan.isof.se/faqs/14601) · [Wifi](https://frageladan.isof.se/faqs/30375) · [Innan and före](https://frageladan.isof.se/faqs/29094)

Run from the repository root with Python 3.9 or later and the pinned Node version.

```sh
curl -fL 'https://svn.spraakbanken.gu.se/sb-arkiv/pub/lmf/saldom/saldom.xml' -o /tmp/vokri-saldom.xml
shasum -a 256 /tmp/vokri-saldom.xml
python3 -B scripts/vocabulary/enrich-swedish.py /tmp/vokri-saldom.xml
npm run vocabulary:generate
npm run vocabulary:check -- --base origin/main
```

The expected source SHA-256 is `8e484c61722e6ac1b40812aa09d9bea56852c178a95754d7406e752943ea05b2`. The enrichment script rejects other editions and applies the tracked decisions to full baseline commit `c84f3390fd5e8b9f985484c89c9e019af632982d`. Use `--check` to compare deterministic output with the tracked CSV and audit. The regular catalogue generator remains the entry point for runtime assets. Adding full comparative or imperative fields would need separate treatment of usage and variants. V10 presents selected common comparisons in existing notes.

## Presentation and learner state

Swedish revealed Flashcards show usage notes within the scrollable content with the action footer still fixed. Reached Library references keep their authored blocks and add clearly labelled catalogue forms and the existing Cards link. Vocabulary details use their existing form, example and spoken-variant sections.

The historical key verifier records the corrected *gifta sig* lemma and *reda* POS under their original IDs. Course receipts, Cards enrolments and schedules, preferences, personal vocabulary, collections and study history continue to use existing storage. SQLite remains at v8 and backup envelopes remain at v5. Ordinary curated Cards resolve current text by stable ID when rendered. Frozen contextual Review and Word Match occurrences keep their stored prompts, answers and labels. Tests include recovering and finishing a Swedish Word Match deck whose labels predate V10.

The disposable 393 × 852 pt iOS simulator showed *allergin/allergier/allergierna*, *gifter sig/gifte sig/gift sig*, and *sopor/soporna* in word detail. The *rädd* detail showed *rädda* and its usage note. A Library reference kept the authored “country of origin” sense for *ett land* and displayed *länder/länderna* below it. A revealed *kunna* Flashcard showed its bilingual example, three verb forms, usage note and all three rating buttons. The simulator used Expo Go with synthetic history.

## Verification

The local workflow passed catalogue validation, deterministic regeneration, base-revision checks, TypeScript, lint, 854 Jest tests, the Node vocabulary pipeline tests, six SALDOM mapping tests, eight device-tool tests and the 487-test targeted Course validation. Expo’s public configuration and dependency checks passed. Both production exports contained Hermes bytecode. The complete SALDOM re-run reproduced the tracked CSV and audit.

No physical-device installation was performed.
