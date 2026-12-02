# V11 Finnish vocabulary enrichment

The 2,000 Finnish IDs, ranks, tiers and frequency ranks are retained. The Swedish source and generated catalogue are byte-identical to main. All 92 authored lessons, Course-specific senses and scheduled Review contracts are unchanged.

## Audit and enrichment

The [machine-readable audit](../../curriculum/vocabulary/finnish_v11_audit.json) records the applicability decisions, Kotus candidates, selected field provenance and unresolved source matches. The [editorial ledger](../../curriculum/vocabulary/finnish_v11_editorial.json) records exceptions, variant selections, copy changes and source checks by canonical ID.

| Measure | Before | After |
| --- | ---: | ---: |
| Nouns with all selected core forms | 0 of 955 | 955 of 955 |
| Verbs with all selected core forms | 0 of 494 | 494 of 494 |
| Adjectives with all selected core forms | 0 of 211 | 211 of 211 |
| Adjectives with a comparative and superlative | 0 | 88 |
| Pronouns with selected case forms | 0 | 19 |
| Nouns with selected local forms | 0 | 37 |
| Spoken Finnish entries | 39 | 86 |
| Entries with usage notes | 27 | 273 |

The baseline had 958 nouns, 494 verbs and 215 adjectives. The use of *tosi* as an intensifier moves one entry from adjective to adverb. The core denominators use the taught meanings. They exclude fixed uses such as *eri* and use different slots for mass nouns, plural-only nouns, impersonal verbs and *ei*. The coverage numbers describe supplied slots. Verification of every word's full paradigm, senses and register would require broader independent editorial review.

V11 revises 64 English glosses, 35 bilingual example pairs and 263 usage notes. It adds 90 notes on government and everyday constructions, 13 notes that explain a specific instance of consonant gradation and 525 gradation labels tied to selected Kotus classifications. It assigns pedagogical verb types to 477 entries. The class numbers and gradation codes remain in the audit. Spoken notes pair standard and colloquial forms, including *menen → meen*, *tiedän → tiiän* and *minun → mun*. No spoken form becomes a new assessment key.

| Entry | Before | After |
| --- | --- | --- |
| *kauppa* | Shop gloss and example | *kaupan, kauppaa, kaupat, kauppoja* and *kaupassa, kauppaan, kaupasta*, with pp/p guidance |
| *haluta* | Example and two unlabelled spoken forms | *haluan, haluaa, halusin, en halua, halunnut*, type 4 and explicit spoken pairs |
| *hyvä* | Gloss and example | *hyvän, hyvää, hyvät, hyviä* and *parempi, paras* |
| *minä* | Gloss and spoken list | *minun, minua, minut, minulla, minulle*, with uses and their colloquial equivalents |
| *housut* | Trousers gloss | *housut, housujen, housuja* with a plural agreement note |
| *pettyä* | Example with *Pettyin* | *Petyin elokuvan loppuun*, with the illative complement explained |
| *karsi* | Display spelling inconsistent with the pen example | *karsina* for the same pen sense, on the original ID |

The automated pass checked every row for lexical identity, Kotus POS and homonyms, form availability and round trips, target-form use in examples, bilingual field presence and overlapping labels. The editorial pass assessed the examples and glosses flagged by the audit and common high-impact uses. The 65 initial example-target flags were resolved through corrected text or explicitly recorded compound and fixed-form examples. The audit still finds 447 shared English gloss components involving 825 entries. Many are synonyms or legitimate overlaps. Word Match keeps its runtime guard against simultaneous ambiguous pairs. The copy and proposed scopes are AI-assisted and remain unreviewed for public teaching.

## Sources and licences

**Kotus.** Kotimaisten kielten keskus, *Nykysuomen sanalista 2024*, downloadable edition updated 11 April 2025. The UTF-8 TSV contains 104,743 data rows and 2,855,930 bytes. V11 extracts relevant headwords, homonym records, POS and classification data under CC BY 4.0. It has 1,994 exact headword hits and one documented spelling match from *wc* to Kotus *WC*. There are 1,993 POS-compatible matches including the spelling match. *Missä* and *ettei* have documented differences between the catalogue teaching labels and the source analysis. *Paljonko*, *ovikoodi*, *toissapäivänä*, *vaihtoyhteys* and *varattu* have no direct Kotus headword match in this edition. The ledger records their contextual or derivational handling. [Official list and attribution](https://kotus.fi/sanakirjat/kielitoimiston-sanakirja/nykysuomen-sana-aineistot/nykysuomen-sanalista/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

**Omorfi.** Flammie Pirinen and contributors, *Omorfi* v0.9.12, released 5 January 2026. The release identifies a 2024 Kotus update and July 2025 Wiktionary updates. The Language Bank describes the underlying Kotus and Joukahainen lineage. The pinned release source includes its assembled lexical tables and a GPLv3-only README and COPYING file. V11 ran the release's generation and analysis transducers with HFST Python bindings 3.16.0.1. The tested macOS arm64 wheel declares GNU GPL3 and has SHA-256 `e30591f53a9c509a242f458561d893b9f4cdc0c1deb53283cbdd4dcf63e771fc`. [Omorfi release](https://github.com/flammie/omorfi/releases/tag/v0.9.12) · [Omorfi licence](https://github.com/flammie/omorfi/blob/v0.9.12/COPYING) · [Language Bank model description](https://www.kielipankki.fi/tools/demo/cgi-bin/omor/omordemo.bash?language=fi) · [HFST bindings](https://pypi.org/project/hfst/3.16.0.1/)

GPLv3 §2 makes the output's content relevant to whether it constitutes a covered work. The app contains selected Finnish word-form spellings and Vokri's own learner annotations for its pre-existing catalogue. The external word list and GPL-covered engines, lexical tables, transducers and raw dumps stay in local development storage. No dictionary definitions or examples and no ArkiSyn transcript text were copied. The 7,391 Omorfi-derived fields must round-trip to the same lexical ID and grammatical slot. Two fields are directly substituted from a published reference, 27 are editorial selections outside the exact model slots, and nine selected fields have a separate published cross-check, including both direct substitutions. Kotus's word list supplies the classifications. The word forms come from the separate paths above. [Kotus comparison guidance](https://kielitoimistonohjepankki.fi/ohje/adjektiivien-vertailumuotoja-kaksitavuiset-adjektiivit-hienoin-hauskin-kallein/) · [Aalto grammar and verb types](https://openlearning.aalto.fi/mod/book/tool/print/index.php?id=12556) · [Kotus spoken Finnish](https://kotus.fi/kielenhuolto/yleiskieli-ja-sen-kehitys/yleiskieli-ja-muut-kielimuodot/) · [ArkiSyn and CC BY-ND terms](https://www.utu.fi/en/university/faculty-of-humanities/school-of-languages-and-translation-studies/research/utu-digilang/arkisyn-database-of-finnish-conversational-discourse)

## Reproduction

The build starts from pinned main commit `1857dded552f5cb37c2bb30507a805f33197dea2` and applies the tracked editorial decisions. The script checks the Kotus file and the two unpacked model digests before loading them. The digest metadata is also in the audit.

| File | SHA-256 |
| --- | --- |
| Kotus TSV | `bfa3d6a630fdff100d7765ee057f55f9b5b0c25045dbdfa809d3e4d1b4473cb3` |
| Omorfi v0.9.12 source archive | `d572e53c76a0072a2c5ee90a0ecca39e32dc13aea499649677353a05a1d4ff3c` |
| Omorfi v0.9.12 HFST model archive | `3125fbc1ba996a645ab64338aa935d400bc25acd5c1a926fd4fe5ee4ef0b1ecf` |
| `omorfi.generate.hfst` | `0ad3c9b9c0441d188b15964ba38f3533d9e389ead989275b9c21018403cb5009` |
| `omorfi.analyse.hfst` | `d22bd120d016cbc0d58ec9d126c09671c6ae843c610b99f2148d9ce01b7af8d5` |

From the repository root, use a Python version with a compatible HFST wheel and the pinned Node version.

```sh
v11_sources="$(mktemp -d)"
curl -fL 'https://kaino.kotus.fi/lataa/nykysuomensanalista2024.txt' -o "$v11_sources/kotus.txt"
curl -fL 'https://github.com/flammie/omorfi/releases/download/v0.9.12/omorfi-hfst-models-0.9.12.tar.xz' -o "$v11_sources/models.tar.xz"
shasum -a 256 "$v11_sources/kotus.txt" "$v11_sources/models.tar.xz"
tar -xf "$v11_sources/models.tar.xz" -C "$v11_sources" omorfi.generate.hfst omorfi.analyse.hfst
python3 -m venv "$v11_sources/venv"
"$v11_sources/venv/bin/python" -m pip install hfst==3.16.0.1
"$v11_sources/venv/bin/python" -B scripts/vocabulary/enrich-finnish.py "$v11_sources/kotus.txt" "$v11_sources"
npm run vocabulary:generate
npm run vocabulary:check -- --base origin/main
```

Append `--check` to the Python command for a non-writing comparison. The Finnish CSV keeps its UTF-8 BOM and CRLF line endings. Git whitespace checking uses `git -c core.whitespace=cr-at-eol diff --check`.

## Presentation and learner state

Vocabulary details show the selected forms and separately labelled spoken notes. Revealed Flashcards and reached Library references show up to three core forms, with extra forms and usage behind one accessible disclosure. Library keeps its authored teaching sense and examples. SQLite remains at v8 and backups remain at v5. Ordinary curated Cards resolve current text by ID. Frozen contextual Review and Word Match records keep their original wording. The existing contextual admissions retain their required canonical glosses. The Finnish Word Match regression restores a deck with the older *karsi* and *tosi* labels and verifies it can finish without affecting the Review queue.

The disposable 393 × 852 pt iOS simulator showed *kauppa* and its location forms, *haluta* with standard and colloquial forms, *hyvä* with both comparisons, and *minä* with case forms and spoken equivalents. The Library retained the authored “shop or store” sense above the catalogue forms. The revealed `haluta` Flashcard kept all three rating buttons visible while its expanded content scrolled. Tapping Knew It saved the rating and left Next card in the footer. It used synthetic history in Expo Go. The physical iPhone was untouched.


## Verification

The local workflow passed the full pinned-source reproduction, vocabulary validation, deterministic generation, base identity check, TypeScript, lint, 858 Jest tests, 14 Node vocabulary pipeline tests, 13 Python vocabulary mapping tests, eight device-tool tests and 487 targeted Course tests. Expo configuration and dependency checks passed. Both production exports contained Hermes bytecode. The byte comparison confirmed the Swedish CSV, Swedish asset and authored Course and Review content match main.
