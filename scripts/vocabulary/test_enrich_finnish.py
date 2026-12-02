import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("enrichment", Path(__file__).with_name("enrich-finnish.py"))
enrichment = importlib.util.module_from_spec(spec)
spec.loader.exec_module(enrichment)


class Lookup:
    def __init__(self, values):
        self.values = values

    def lookup(self, query):
        return tuple((value, 0) for value in self.values.get(query, ()))


class FinnishMappingTests(unittest.TestCase):
    def test_kotus_uses_word_class_before_homonym(self):
        records = [("1", "substantiivi", "24"), ("2", "numeraali", "27")]
        self.assertEqual(enrichment.match_kotus(records, "numeral"), ("exact", records[1:]))

    def test_competing_noun_classes_require_a_choice(self):
        records = [("1", "substantiivi", "5*D"), ("2", "substantiivi", "7*D")]
        self.assertEqual(enrichment.match_kotus(records, "noun"), ("ambiguous", records))
        self.assertEqual(enrichment.match_kotus(records, "noun", "1"), ("selected", records[:1]))
        self.assertEqual(enrichment.classification(records[:1], "selected"), (5, "D"))

    def test_generation_requires_a_round_trip_in_the_same_grammatical_slot(self):
        prefix = "[WORD_ID=kauppa][UPOS=NOUN]"
        tag = "[NUM=SG][CASE=INE]"
        target = prefix + tag
        generate = Lookup({target: ("kaupassa", "kauppaan")})
        analyse = Lookup({"kaupassa": (target,), "kauppaan": (prefix + "[NUM=SG][CASE=ILL]",)})
        self.assertEqual(enrichment.model_forms([prefix], tag, generate, analyse), ["kaupassa"])

    def test_lexical_prefix_keeps_model_tags_without_borrowing_a_homograph(self):
        prefix = "[WORD_ID=ovi][UPOS=NOUN][BLACKLIST=TOOSHORTFORCOMPOUND]"
        analyse = Lookup({"ovi": (prefix + "[NUM=SG][CASE=NOM]", "[WORD_ID=ovi][UPOS=VERB]")})
        self.assertEqual(enrichment.analysis_prefixes("ovi", "noun", analyse), [prefix])

    def test_plural_only_mass_impersonal_and_negative_profiles_have_separate_slots(self):
        def shape(word, pos, scope=None):
            return enrichment.shape({"lemma": word, "part_of_speech": pos}, {"scope": scope}, [])

        self.assertEqual(shape("housut", "noun", "plural")[1], ("plural", "pluralGenitive", "pluralPartitive"))
        self.assertEqual(shape("maito", "noun", "mass")[1], ("genitive", "partitive"))
        self.assertEqual(shape("sataa", "verb", "impersonal")[1], ("present3", "past3", "negative", "pastParticiple"))
        kind, _, tags, _ = shape("ei", "verb")
        self.assertEqual(kind, "negativeVerb")
        self.assertEqual(tags["present6"], "[VOICE=ACT][PERS=PL3]")

    def test_verb_type_and_gradation_follow_separate_classifications(self):
        self.assertEqual(enrichment.TYPE_BY_CLASS[75], 4)
        self.assertEqual(enrichment.TYPE_BY_CLASS[69], 5)
        self.assertEqual(enrichment.TYPE_BY_CLASS[72], 6)
        self.assertEqual(enrichment.GRADES["B"], "pp ↔ p")

    def test_optional_apostrophe_does_not_remove_the_only_model_form(self):
        self.assertEqual(enrichment.standard_options(["jal’an", "jalan"]), ["jalan"])
        self.assertEqual(enrichment.standard_options(["vaa’an"]), ["vaa’an"])


if __name__ == "__main__":
    unittest.main()
