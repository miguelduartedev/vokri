"""Reproduce the Finnish V11 catalogue using a pinned Kotus list and Omorfi models."""

import argparse
from collections import Counter, defaultdict
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import unicodedata

ROOT = Path(__file__).resolve().parents[2]
BASELINE = "1857dded552f5cb37c2bb30507a805f33197dea2"
DIR = Path("docs/curriculum/vocabulary")
CATALOGUE = DIR / "finnish_2000_curated.csv"
DECISIONS = DIR / "finnish_v11_editorial.json"
AUDIT = DIR / "finnish_v11_audit.json"
IDENTITIES = Path("scripts/vocabulary/finnish-identities.json")
SOURCES = {
    "kotus": {
        "edition": "2024, download updated 2025-04-11",
        "url": "https://kaino.kotus.fi/lataa/nykysuomensanalista2024.txt",
        "licence": "CC BY 4.0",
        "sha256": "bfa3d6a630fdff100d7765ee057f55f9b5b0c25045dbdfa809d3e4d1b4473cb3",
    },
    "omorfi": {
        "edition": "v0.9.12",
        "url": "https://github.com/flammie/omorfi/releases/tag/v0.9.12",
        "licence": "GPL-3.0-only",
        "hfst_version": "3.16.0.1",
        "archive_sha256": "3125fbc1ba996a645ab64338aa935d400bc25acd5c1a926fd4fe5ee4ef0b1ecf",
        "source_sha256": "d572e53c76a0072a2c5ee90a0ecca39e32dc13aea499649677353a05a1d4ff3c",
        "generate_sha256": "0ad3c9b9c0441d188b15964ba38f3533d9e389ead989275b9c21018403cb5009",
        "analyse_sha256": "d22bd120d016cbc0d58ec9d126c09671c6ae843c610b99f2148d9ce01b7af8d5",
    },
}
POS = {
    "noun": ("substantiivi",), "adjective": ("adjektiivi",), "verb": ("verbi", "kieltoverbi"),
    "adverb": ("adverbi",), "pronoun": ("pronomini",), "numeral": ("numeraali",),
    "conjunction": ("konjunktio",), "preposition": ("prepositio",), "postposition": ("postpositio",),
    "particle": ("adverbi", "interjektio"), "interjection": ("interjektio",),
    "participle": ("adjektiivi",),
}
MODEL_POS = {"noun": ("NOUN",), "adjective": ("ADJ",), "verb": ("VERB", "AUX"), "pronoun": ("PRON",)}
NOMINAL = {
    "genitive": "[NUM=SG][CASE=GEN]", "partitive": "[NUM=SG][CASE=PAR]",
    "plural": "[NUM=PL][CASE=NOM]", "pluralPartitive": "[NUM=PL][CASE=PAR]",
    "pluralGenitive": "[NUM=PL][CASE=GEN]", "inessive": "[NUM=SG][CASE=INE]",
    "illative": "[NUM=SG][CASE=ILL]", "elative": "[NUM=SG][CASE=ELA]",
    "adessive": "[NUM=SG][CASE=ADE]", "allative": "[NUM=SG][CASE=ALL]",
    "ablative": "[NUM=SG][CASE=ABL]",
    "comparative": "[DRV=MPI][CMP=CMP][NUM=SG][CASE=NOM]",
    "superlative": "[DRV=IN²][CMP=SUP][NUM=SG][CASE=NOM]",
}
NOMINAL_CORE = ("genitive", "partitive", "plural", "pluralPartitive")
VERB = {
    "present1": "[VOICE=ACT][MOOD=INDV][TENSE=PRESENT][PERS=SG1]",
    "present3": "[VOICE=ACT][MOOD=INDV][TENSE=PRESENT][PERS=SG3]",
    "past1": "[VOICE=ACT][MOOD=INDV][TENSE=PAST][PERS=SG1]",
    "past3": "[VOICE=ACT][MOOD=INDV][TENSE=PAST][PERS=SG3]",
    "negative": "[VOICE=ACT][MOOD=INDV][TENSE=PRESENT][NEG=CON]",
    "pastParticiple": "[VOICE=ACT][PCP=NUT][CMP=POS][NUM=SG][CASE=NOM]",
}
VERB_CORE = ("present1", "present3", "past1", "negative", "pastParticiple")
PRONOUN = {
    "genitive": "[CASE=GEN]", "partitive": "[CASE=PAR]", "object": "[CASE=ACC]",
    "adessive": "[CASE=ADE]", "allative": "[CASE=ALL]",
}
NEGATIVE_VERB = {field: f"[VOICE=ACT][PERS={person}]" for field, person in
                 zip(("present1", "present2", "present3", "present4", "present5", "present6"),
                     ("SG1", "SG2", "SG3", "PL1", "PL2", "PL3"))}
TYPE_BY_CLASS = {
    **dict.fromkeys(range(52, 62), 1), **dict.fromkeys((62, 63, 64, 65, 68, 71), 2),
    **dict.fromkeys((66, 67, 70), 3), **dict.fromkeys((73, 74, 75), 4), 69: 5, 72: 6, 76: 1,
}
GRADES = dict(zip("ABCDEFGHIJKLM", (
    "kk ↔ k", "pp ↔ p", "tt ↔ t", "k ↔ no k", "p ↔ v", "t ↔ d",
    "nk ↔ ng", "mp ↔ mm", "lt ↔ ll", "nt ↔ nn", "rt ↔ rr", "k ↔ j", "k ↔ v",
)))
INFLECTION = re.compile(r"\[(?:NUM|CMP|VOICE|CASE|PERS|MOOD|TENSE|PCP|INF|DRV|NEG)=")
TOKEN = re.compile(r"[^\W\d_]+(?:[-’'][^\W\d_]+)*", re.UNICODE)
EDITABLE = {"lemma", "part_of_speech", "english", "spoken_forms", "example_fi", "example_en", "notes"}


def baseline(path):
    return subprocess.check_output(["git", "show", f"{BASELINE}:{path}"], cwd=ROOT)


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def read_kotus(path):
    entries = defaultdict(list)
    with path.open(encoding="utf-8", newline="") as stream:
        for row in csv.DictReader(stream, delimiter="\t"):
            entries[row["Hakusana"]].append((row["Homonymia"], row["Sanaluokka"], row["Taivutustiedot"]))
    return entries


def match_kotus(entries, pos, homonym=None):
    if not entries:
        return "absent", []
    matches = [record for record in entries if set(record[1].split(", ")) & set(POS.get(pos, ()))]
    if homonym is not None:
        matches = [record for record in matches if record[0] == homonym]
        if len(matches) != 1:
            raise ValueError(f"Unknown Kotus homonym {homonym!r} in {entries!r}")
        return "selected", matches
    if not matches:
        return "pos-review", entries
    if len(matches) == 1:
        return "exact", matches
    return ("equivalent-class" if len({record[2] for record in matches}) == 1 else "ambiguous"), matches


def analysis_prefixes(lemma, pos, analyse):
    prefixes = set()
    for analysis, _ in analyse.lookup(lemma):
        if not analysis.startswith(f"[WORD_ID={lemma}]"):
            continue
        if "[STYLE=" in analysis:
            continue
        if not any(f"[UPOS={tag}]" in analysis for tag in MODEL_POS[pos]):
            continue
        if pos == "pronoun":
            if analysis.endswith("[CASE=NOM]"):
                prefixes.add(analysis.removesuffix("[CASE=NOM]"))
        else:
            prefixes.add(INFLECTION.split(analysis, maxsplit=1)[0])
    return sorted(prefixes)


def model_forms(prefixes, tag, generate, analyse):
    forms = set()
    for prefix in prefixes:
        query = prefix + tag
        for form, _ in generate.lookup(query):
            if any(result == query for result, _ in analyse.lookup(form)):
                forms.add(form)
    return sorted(forms)


def standard_options(options):
    # The model optionally inserts disambiguating apostrophes even in stems
    # like jal-. Keep the apostrophe where it is necessary to separate vowels.
    return [word for word in options if not (
        ("’" in word or "'" in word) and word.replace("’", "").replace("'", "") in options
    )]


def shape(row, grammar, kotus):
    part, lemma = row["part_of_speech"], row["lemma"]
    if part in ("noun", "adjective"):
        if grammar.get("fixed") or (kotus and inflection_codes(kotus) == {"99"}):
            return "", (), {}, "fixed"
        default = NOMINAL_CORE
        scope = grammar.get("scope", "regular")
        if scope == "mass":
            default = NOMINAL_CORE[:2]
        if scope == "plural":
            default = ("plural", "pluralGenitive", "pluralPartitive")
        return "nominal", default, NOMINAL, scope
    if part == "verb":
        if lemma == "ei":
            return "negativeVerb", tuple(NEGATIVE_VERB), NEGATIVE_VERB, "negative"
        if grammar.get("scope") == "impersonal":
            return "verb", ("present3", "past3", "negative", "pastParticiple"), VERB, "impersonal"
        return "verb", VERB_CORE, VERB, "regular"
    if part == "pronoun" and grammar.get("forms_for_pronoun"):
        return "pronoun", (), PRONOUN, "selected-pronoun"
    return "", (), {}, "outside-scope"


def inflection_codes(matches):
    return {match[2] for match in matches}


def classification(matches, status):
    if status not in {"exact", "selected", "equivalent-class"}:
        return None, None
    code = next(iter(inflection_codes(matches)))
    match = re.fullmatch(r"(\d+)(?:\*([A-M]))?", code)
    return (int(match[1]), match[2]) if match else (None, None)


def grammar_for(row, decision, index, generate, analyse):
    grammar = decision.get("grammar", {})
    lemma, pos = row["lemma"], row["part_of_speech"]
    kotus_lemma = grammar.get("kotusLemma", lemma)
    kotus_state, kotus = match_kotus(index.get(kotus_lemma, ()), pos, grammar.get("kotusHomonym"))
    if kotus_lemma != lemma and (kotus_state != "exact" or not grammar.get("reason")):
        raise ValueError(f"{lemma}: alternate Kotus headword requires an exact record and a reason")
    record = {"kotus": kotus, "match": "alias" if kotus_lemma != lemma else kotus_state, "issues": []}
    if kotus_state in {"absent", "ambiguous", "pos-review"}:
        record["issues"].append("kotus:" + kotus_state)
    kind, core, tags, scope = shape(row, grammar, kotus)
    record["scope"] = scope
    if not kind:
        return {}, record

    prefixes = [grammar["modelPrefix"]] if "modelPrefix" in grammar else analysis_prefixes(lemma, pos, analyse)
    if scope == "impersonal":
        prefixes = [prefix for prefix in prefixes if "[UPOS=VERB]" in prefix] or prefixes
    if grammar.get("modelHomonym") == "unmarked":
        prefixes = [prefix for prefix in prefixes if "[HOMONYM=" not in prefix]
    class_number, grade = classification(kotus, kotus_state)
    fields = tuple(dict.fromkeys((*core, *grammar.get("include", ()), *grammar.get("forms_for_pronoun", ()))))
    overrides = grammar.get("forms", {})
    if set(overrides) - set(fields) or set(fields) - tags.keys():
        raise ValueError(f"{lemma}: forms outside the entry’s declared scope")

    profile = {"kind": kind}
    if scope in {"mass", "plural", "impersonal"}:
        profile["scope"] = scope
    sources = {}
    alternatives = {}
    for field in fields:
        tag = tags[field]
        if pos == "adjective" and field not in {"comparative", "superlative"}:
            tag = "[CMP=POS]" + tag
        if field in {"comparative", "superlative"} and field in overrides and overrides[field] is None:
            continue
        options = standard_options(model_forms(prefixes, tag, generate, analyse))
        if field in overrides:
            value = overrides[field]
            if value not in options and not grammar.get("reason"):
                raise ValueError(f"{lemma}: {field}={value!r} requires an editorial reason")
            source = "omorfi" if value in options else "reference" if grammar.get("reference") else "editorial"
        elif not options:
            record["issues"].append("missing:" + field)
            continue
        elif len(options) == 1:
            value, source = options[0], "omorfi"
        elif field == "pluralPartitive" and len(options) == 2 and kotus_state != "ambiguous":
            # Keep two forms of the same selected paradigm (e.g. omenia / omenoita).
            value, source = " / ".join(options), "omorfi"
        else:
            alternatives[field] = options
            record["issues"].append("ambiguous:" + field)
            continue
        if field == "negative":
            value = ("ei " if scope == "impersonal" else "en ") + value
        profile[field], sources[field] = value, source
    record["fields"] = sources
    record["core"] = core
    if alternatives:
        record["alternatives"] = alternatives
    if kind == "verb" and scope == "regular" and not grammar.get("irregular") and class_number in TYPE_BY_CLASS:
        profile["verbType"] = TYPE_BY_CLASS[class_number]
    if grade and sources and (kind == "nominal" or kind == "verb") and not grammar.get("omitGradation"):
        profile["gradation"] = grammar.get("gradationLabel", GRADES[grade])
    if not sources:
        profile = {}
    return profile, record


def words(value):
    return TOKEN.findall(unicodedata.normalize("NFC", value).casefold())


def has_lemma(row, analyse, alternates=()):
    lemma = row["lemma"]
    terms = words(row["example_fi"])
    joined = " " + " ".join(terms) + " "
    if lemma in terms or any(" " + " ".join(words(form)) + " " in joined for form in alternates):
        return True
    for term in terms:
        if any(analysis.startswith(f"[WORD_ID={lemma}]") for analysis, _ in analyse.lookup(term)):
            return True
    return False


def counts(rows, records, before=False):
    pos = Counter(row["part_of_speech"] for row in rows)
    coverage = {}
    for part in ("noun", "verb", "adjective"):
        model = [r for row, r in zip(rows, records) if row["part_of_speech"] == part and r.get("core")]
        coverage[part] = {
            "applicable": len(model),
            "complete": 0 if before else sum(set(r["core"]) <= r["fields"].keys() for r in model),
        }
    return {
        "part_of_speech": dict(sorted(pos.items())), "coverage": coverage,
        "spoken_entries": sum(bool(r["spoken_forms"]) for r in rows),
        "usage_note_entries": sum(bool(r["notes"]) for r in rows),
        "example_pairs": sum(bool(r["example_fi"] and r["example_en"]) for r in rows),
    }


def audit(base, output, records, profiles, before_issues, changes):
    collisions = defaultdict(set)
    for row, (word_id, record) in zip(output, records.items()):
        for gloss in row["english"].split(";"):
            label = " ".join(words(gloss))
            if label:
                collisions[label].add(word_id)
    overlapping = [ids for ids in collisions.values() if len(ids) > 1]
    for word_id in set().union(*overlapping):
        records[word_id]["issues"].append("possible_word_match_overlap")
    scope = list(records.values())
    summary = {
        "baseline_commit": BASELINE,
        "sources": SOURCES,
        "baseline": counts(base, scope, before=True),
        "enriched": counts(output, scope),
        "changes": dict(sorted(changes.items())),
        "kotus_matches": dict(sorted(Counter(r["match"] for r in scope).items())),
        "baseline_kotus_matches": before_issues["kotus"],
        "profiles": dict(sorted(Counter(p["kind"] for p in profiles if p).items())),
        "source_fields": dict(sorted(Counter(s for r in scope for s in r.get("fields", {}).values()).items())),
        "published_cross_checks": sum(len(r.get("published", {})) for r in scope),
        "adjective_comparisons": sum("comparative" in p and "superlative" in p for p in profiles),
        "local_case_entries": sum(bool(p.keys() & {"inessive", "illative", "elative", "adessive", "allative", "ablative"})
                                  for p in profiles if p.get("kind") == "nominal"),
        "gradation_labels": sum("gradation" in p for p in profiles),
        "verb_types": sum("verbType" in p for p in profiles),
        "baseline_example_target_flags": before_issues["example_target"],
        "duplicate_labels": {
            direction: len(labels) - len(set(labels))
            for direction, labels in (("fi", [row["lemma"] for row in output]),
                                      ("english", [r["english"].casefold() for r in output]))
        },
        "overlapping_english_glosses": len(overlapping),
        "issues": dict(sorted(Counter(issue for r in scope for issue in r["issues"]).items())),
        "record_columns": ["word_id", "kotus_candidates", "kotus_match", "scope", "field_sources",
                           "issues", "unresolved_model_variants", "published_cross_checks"],
    }
    packed = [
        [word_id, r["kotus"], r["match"], r["scope"], r.get("fields", {}), r["issues"], r.get("alternatives", {}), r.get("published", {})]
        for word_id, r in records.items()
    ]
    header = json.dumps(summary, ensure_ascii=False, indent=2).removesuffix("\n}")
    return header + ',\n  "records": [\n' + ",\n".join(
        "    " + json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in packed
    ) + "\n  ]\n}\n", summary


def build(index, generate, analyse):
    reader = csv.DictReader(io.StringIO(baseline(CATALOGUE).decode("utf-8-sig"), newline=""))
    rows = list(reader)
    identities = json.loads(baseline(IDENTITIES))["entries"]
    by_key = {(entry["lemma"], entry["partOfSpeech"]): entry for entry in identities}
    editorial = json.loads((ROOT / DECISIONS).read_text(encoding="utf-8"))
    decisions = editorial["entries"]
    if decisions.keys() - {e["wordId"] for e in identities}:
        raise ValueError("Stale V11 editorial decisions")
    output, records, profiles = [], {}, []
    changes = Counter()
    before = {"kotus": Counter(), "example_target": 0}
    for old in rows:
        identity = by_key[(old["lemma"], old["part_of_speech"])]
        word_id = identity["wordId"]
        decision = decisions.get(word_id, {})
        rewrite = decision.get("copy", {})
        if rewrite.keys() - EDITABLE:
            raise ValueError(f"{word_id}: unsupported editorial column")
        new = {**old, **rewrite}
        previous = {"lemma": identity["lemma"], "partOfSpeech": identity["partOfSpeech"]}
        key = {"lemma": new["lemma"], "partOfSpeech": new["part_of_speech"]}
        if key != previous:
            if not decision.get("identityReason"):
                raise ValueError(f"{word_id}: identity correction requires a reason")
            identity.update(key)
            identity.setdefault("previousKeys", []).append(previous)
        profile, record = grammar_for(new, decision, index, generate, analyse)
        published = decision.get("publishedForms", {})
        for field, attestation in published.items():
            if attestation["value"] != profile.get(field) or not attestation["url"].startswith("https://"):
                raise ValueError(f"{word_id}: published form does not match the selected {field}")
        if published:
            record["published"] = published
        if decision.get("posExplanation") and "kotus:pos-review" in record["issues"]:
            record["issues"].remove("kotus:pos-review")
            record["issues"].append("kotus:documented-pos-difference")
        profiles.append(profile)
        if not has_lemma(new, analyse, decision.get("contextForms", ())):
            record["issues"].append("example_target_needs_editorial_check")
        if not has_lemma(old, analyse):
            before["example_target"] += 1
        before["kotus"][match_kotus(index.get(old["lemma"], ()), old["part_of_speech"])[0]] += 1
        if any(old[key] != new[key] for key in ("example_fi", "example_en")):
            changes["bilingual_example"] += 1
        for field in ("english", "notes", "spoken_forms", "part_of_speech", "lemma"):
            changes[field] += old[field] != new[field]
        for label in decision.get("editorial", ()):
            changes[label] += 1
        new["morphology"] = json.dumps(profile, ensure_ascii=False, separators=(",", ":")) if profile else ""
        records[word_id] = record
        output.append(new)

    buffer = io.StringIO(newline="")
    writer = csv.DictWriter(buffer, [*reader.fieldnames, "morphology"], lineterminator="\r\n")
    writer.writeheader()
    writer.writerows(output)
    report, summary = audit(rows, output, records, profiles, before, changes)
    mapping = '{\n  "version": 1,\n  "entries": [\n' + ",\n".join(
        "    " + json.dumps(identity, ensure_ascii=False, separators=(",", ":")) for identity in identities
    ) + "\n  ]\n}\n"
    return {CATALOGUE: buffer.getvalue().encode("utf-8-sig"), AUDIT: report.encode(),
            IDENTITIES: mapping.encode()}, summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("kotus", type=Path)
    parser.add_argument("models", type=Path, help="directory with the two pinned Omorfi HFST files")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    generate = args.models / "omorfi.generate.hfst"
    analyse = args.models / "omorfi.analyse.hfst"
    for path, digest in ((args.kotus, SOURCES["kotus"]["sha256"]),
                         (generate, SOURCES["omorfi"]["generate_sha256"]),
                         (analyse, SOURCES["omorfi"]["analyse_sha256"])):
        if sha256(path) != digest:
            parser.error(f"unexpected source checksum for {path}")
    import hfst
    if hfst.__version__ != SOURCES["omorfi"]["hfst_version"]:
        parser.error("use the pinned HFST Python bindings")
    products, summary = build(read_kotus(args.kotus), hfst.HfstInputStream(str(generate)).read(),
                              hfst.HfstInputStream(str(analyse)).read())
    for path, data in products.items():
        if args.check:
            if (ROOT / path).read_bytes() != data:
                raise ValueError(f"Stale generated file: {path}")
        else:
            (ROOT / path).write_bytes(data)
    print(json.dumps(summary, ensure_ascii=False, sort_keys=True))


if __name__ == "__main__":
    main()
