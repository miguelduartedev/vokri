# Finnish A1 grammar audit

15 December 2026 · [All 86 lessons](finnish-grammar-coverage.md) · [Architecture](../grammar-enrichment.md)

## Reproduction and limits

Run `npx jest --runInBand tests/grammar-curriculum.test.ts` to compare the live manifests with the committed table. Prefix with `GRAMMAR_AUDIT=write` to refresh it after reviewing changes. For the historical columns, run the same file against the original trees. With the locked dependencies installed, from the repository root run

```sh
for ref in 4baece6 0f53f3a; do
  d=$(mktemp -d)
  mkdir -p "$d/tests" "$d/docs/curriculum"
  git archive "$ref" src jest.config.js package.json tsconfig.json | tar -x -C "$d"
  cp tests/grammar-curriculum.test.ts "$d/tests/"
  ln -s "$PWD/node_modules" "$d/node_modules"
  (cd "$d" && GRAMMAR_AUDIT=write node_modules/.bin/jest --runInBand tests/grammar-curriculum.test.ts && head -11 docs/curriculum/finnish-grammar-coverage.md)
done
```

| Finnish inventory | #89 | Original #90 | Revised |
|---|---:|---:|---:|
| Lessons (Foundations + Extension) | 46 + 40 | 46 + 40 | 46 + 40 |
| Concepts with structured reference / introduced | 4 / 67 | 20 / 67 | 36 / 67 |
| Reference blocks | 14 | 66 | 113 |
| Word transformations in references | 4 | 34 | 54 |
| Enriched / authored grammar steps | 3 / 82 | 19 / 82 | 36 / 82 |
| Associated lesson exercises / all | 172 / 825 | 172 / 825 | 200 / 825 |
| Associated Foundations / Extension | 172 / 0 | 172 / 0 | 172 / 28 |
| Explicitly scored grammar exercises | 117 | 117 | 117 |
| Associated independent written or transformation opportunities | 56 | 56 | 84 |
| Contextual written help | 3 | 3 | 31 |
| Exact structured lesson corrections | 1 | 1 | 19 |
| Comparisons | 1 | 1 | 3 |
| Practice exercises / topics | 10 / 5 | 10 / 5 | 46 / 26 |
| Additional dedicated written form prompts | 0 | 0 | 33 |

- Counts use manifest lesson IDs, including both checkpoint variants among authored exercises. A learner sees one route per sitting. Unit review banks and Cards are separate. A reference block counts once at its owner, even if the same block appears in teaching. Transformations count only `word_transformation` blocks. A step counts once even with two concepts.
- Linked means a canonical grammar link or a reviewed supplemental link, never a substring match on Finnish text. Scored requires an actual grammar ID in `scored`. The 28 Extension links make existing writing tasks instructional. **There are still zero canonical grammar-scored Extension exercises.** Independent opportunities count the unassisted accepted model’s evaluator modality (independent retrieval or transformation). Learners can still use help. No new required turns were inserted.
- Corrections count actually resolved authored near/specific keys, excluding plain evaluator messages, review contrasts, worked reveals and correct reinforcement. One grammatical near miss used to be headed as a spelling issue. The UI now respects the precise explanation without changing the historical classification.
- Review counts current admissions before individual unlocks. New forms require an exact production encounter and a completed source lesson. Three further new prompts ask learners to recognize a contrast. All 32 Extension grammar IDs retain their recognition role. A successful answer in a new frame shows use of that particular form. It cannot establish that the learner can generate unseen stems.

## Decisions by unit

| Unit | Finding and response |
|---|---|
| 1 · Hello | The subject and verb shared prose. Show ole- + -n/-t and distinguish on. Keep vowel awareness light and flag loans and compounds. |
| 2 · People and things | Learners encountered negative chunks and questions before the type 1 lesson. Start from known personal forms. Contrast the negative verb with the question particle, preserving person in questions. |
| 3 · Everyday actions | Type 1 is only one possible stem pattern. Connect it to later contrasting types. Leave modal phrases at their current level. |
| 4 · Where are you? | The weak shop stem was explained too late. Work through harmony, weak grade and the strong destination before the recap. Require exact production encounters and a completed recap for new school/shop practice. |
| 5 · Food and quantities | Separate basic counts from partial amounts and keep the singular after kaksi. Show the difference between kahvia, teetä and vettä. Follow up with new count and portion contexts in units 11 and 14. |
| 6 · Daily life | Existing time and weekday activities mix lexical recall with grammar. Retain them. More person contrasts for waking, sleeping and leaving would be useful. |
| 7 · People and descriptions | Pair minulla on with ei ole and show the noun change to veljeä. Link the genitive formation to prices and landmarks. Singular predicate adjectives alone cannot show plural agreement. |
| 8 · Getting around | Distinguish method of transport from location. Link source forms to the interior series. Do not infer case knowledge from choosing a vehicle. |
| 9 · Actions | Add six contextual links. The negative verb carries person. Personal endings remain before question particles. Contrast modal infinitives, type 4 and type 5 stems. |
| 10 · Housing | Six targeted links separate rooms, source, destination and meeting places. Compare library and station. Reinforce -llä/-ltä vs -lle and kk → k at a stop. |
| 11 · Shopping | Link stock and price writing. Contrast counted singular with plural adjective agreement and weak-grade genitive stems. Interpreting a price alone does not demonstrate either. |
| 12 · Dates | Distinguish calendar reading from saying when. Show month partitive, essive ordinal stems and impersonal weather negation. Numeric copying has no grammar link. |
| 13 · Past | Contrast menen/menin and tulin/tuli. Practise negative past separately. Keep the two-line correction and the checkpoint free of inline answers. |
| 14 · Visits | Show why the partitive keeps the strong grade in salaattia and why edessä follows a genitive. Connect a reason with its own verb. |
| 15 · Work | Distinguish recipient from sender and reinforce pronoun stems. A tense error with the correct sender does not trigger a sender correction. |
| 16 · Arrangements | Contrast an intended complete object with negation. Give the object probe practice in a separate frame. Keep the final written exit unassisted. |

The audit covers all authored lessons structurally. Editorial review concentrated on changes of form, feedback, prerequisites and assessment boundaries. It is not a native-speaker certification of every translation. Eighteen Extension lessons remain without direct links, including eight unit finales. The next useful evidence would be transfer to new lexical items after explicit stem teaching, with separately reviewed answer sets. Avoid treating the total number of links as a learning outcome.

## Language checks

The [Institute for the Languages of Finland on vowel choice](https://kielitoimistonohjepankki.fi/ohje/vierassanojen-taivutuspaatteen-vokaali/) informed the loanword caveat. The [inessive guide](https://uusikielemme.fi/finnish-grammar/finnish-cases/location-cases/the-inessive-case-missa) and [consonant gradation tables](https://uusikielemme.fi/wp-content/uploads/sites/4/2020/08/00102-Uusi-kielemme-Printable-PDF-Consonant-Gradation.pdf) informed the noun contrasts. See also [Kotus on dates](https://kielitoimistonohjepankki.fi/ohje/ajanilmaukset-paivays-ja-vuosiluku/) and [ordinal date forms](https://uusikielemme.fi/finnish-vocabulary/vocabulary-lists/telling-the-date-monesko). The [Swedish word order review](https://swedishgrammar.com/word_order.html) supports the distinction between ordinary statements and direct questions.
