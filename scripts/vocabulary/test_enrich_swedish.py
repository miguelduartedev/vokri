import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("enrichment", Path(__file__).with_name("enrich-swedish.py"))
enrichment = importlib.util.module_from_spec(spec)
spec.loader.exec_module(enrichment)


def row(lemma, pos, **fields):
    keys = ("noun_gender", "definite_singular", "plural_indefinite", "plural_definite",
            "verb_present", "verb_past", "verb_supine", "adjective_neuter", "adjective_plural")
    return {
        **dict.fromkeys(keys, ""), "lemma": lemma, "part_of_speech": pos,
        "english": "sample", "word_id": "sv-fixture", "qa_flags": "", "display_form": lemma,
        **fields,
    }


def entry(lemma, suffix, pos, forms, gender=""):
    return enrichment.Entry(lemma, lemma + ".." + suffix, pos, gender, forms)


class SourceMappingTests(unittest.TestCase):
    def test_extract_keeps_exact_case_and_explicit_alias_only(self):
        def xml(lemma):
            return f"""<LexicalEntry><Lemma><FormRepresentation>
              <feat att="writtenForm" val="{lemma}"/><feat att="lemgram" val="{lemma}..nn.1"/>
              <feat att="partOfSpeech" val="nn"/><feat att="inherent" val="u"/>
              </FormRepresentation></Lemma>
              <WordForm><feat att="writtenForm" val="{lemma}en"/><feat att="msd" val="sg def nom"/></WordForm>
              </LexicalEntry>"""

        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "saldom.xml"
            path.write_text("<Lexicon>" + xml("Fisk") + xml("fisk") + xml("hörlur") + "</Lexicon>")
            by_lemma, by_id = enrichment.extract(path, {"fisk"}, {"hörlur..nn.1"})
        self.assertEqual(set(by_lemma), {"fisk", "hörlur"})
        self.assertEqual(by_id["fisk..nn.1"].forms["sg def nom"], {"fisken"})

    def test_competing_noun_paradigms_require_a_choice_even_with_same_gender(self):
        book = entry("bok", "nn.1", "nn", {"pl indef nom": ["böcker"]}, "u")
        tree = entry("bok", "nn.2", "nn", {"pl indef nom": ["bokar"]}, "u")
        previous = row("bok", "noun")
        new, audit = enrichment.enrich(previous, {}, {"bok": [book, tree]}, {})
        self.assertEqual(audit["match"], "ambiguous")
        self.assertEqual(new["plural_indefinite"], "")
        chosen = {"grammar": {"lemgram": book.lemgram, "reason": "The example refers to a book."}}
        new, audit = enrichment.enrich(previous, chosen, {"bok": [book, tree]}, {book.lemgram: book})
        self.assertEqual(new["plural_indefinite"], "böcker")
        self.assertEqual(audit["sources"]["plural_indefinite"], "saldo")

    def test_plural_only_and_mass_scope_remain_distinct_from_missing_forms(self):
        plural = entry("pengar", "nn.1", "nn", {
            "pl indef nom": ["pengar"], "pl def nom": ["pengarna"],
        }, "p")
        new, audit = enrichment.enrich(row("pengar", "noun"), {}, {"pengar": [plural]}, {})
        self.assertEqual(new["noun_gender"], "")
        self.assertEqual(new["plural_definite"], "pengarna")
        self.assertEqual(audit["missing"], [])
        self.assertEqual(audit["inapplicable"], ["definite_singular", "noun_gender"])

        milk = entry("mjölk", "nn.1", "nn", {"sg def nom": ["mjölken"]}, "u")
        scope = {"grammar": {"inapplicable": ["plural_indefinite", "plural_definite"],
                             "reason": "Milk as a substance."}}
        new, audit = enrichment.enrich(row("mjölk", "noun"), scope, {"mjölk": [milk]}, {})
        self.assertEqual((new["noun_gender"], new["definite_singular"]), ("en", "mjölken"))
        self.assertEqual(audit["missing"], [])

    def test_lexical_s_verb_does_not_inherit_active_forms(self):
        presence = entry("finnas", "vb.1", "vb", {
            "inf s-form": ["finnas"], "pres ind s-form": ["finns"], "pret ind s-form": ["fanns"],
            "sup s-form": ["funnits"], "pres ind aktiv": ["finner"],
        })
        new, _ = enrichment.enrich(row("finnas", "verb"), {}, {"finnas": [presence]}, {})
        self.assertEqual(tuple(new[key] for key in enrichment.VERB_FIELDS), ("finns", "fanns", "funnits"))

    def test_multiword_verb_takes_both_components_of_one_variant(self):
        marry = entry("gifta sig", "vbm.1", "vbm", {
            "pres ind aktiv 1:1-2": ["gifter"], "pres ind aktiv 1:2-2": ["mig"],
            "pres ind aktiv 3:1-2": ["gifter"], "pres ind aktiv 3:2-2": ["sig"],
            "sup aktiv 3:1-2": ["gift"],
            "sup aktiv 1:1-2": ["gift"], "sup aktiv 1:2-2": ["mig"],
        })
        forms = enrichment.paradigm(marry, "verb", {"component_variant": 3})
        self.assertEqual(forms["verb_present"], ("gifter sig",))
        self.assertEqual(forms["verb_supine"], ())

    def test_unattested_overrides_require_separate_provenance(self):
        gym = entry("gym", "nn.1", "nn", {"sg def nom": ["gymet"]}, "n")
        choice = {"forms": {"definite_singular": "gymmet"}}
        with self.assertRaisesRegex(ValueError, "outside the chosen source"):
            enrichment.enrich(row("gym", "noun"), {"grammar": choice}, {"gym": [gym]}, {})
        choice["reference"] = "https://frageladan.isof.se/faqs/14601"
        new, audit = enrichment.enrich(row("gym", "noun"), {"grammar": choice}, {"gym": [gym]}, {})
        self.assertEqual(new["definite_singular"], "gymmet")
        self.assertEqual(audit["sources"]["definite_singular"], "reference")


if __name__ == "__main__":
    unittest.main()
