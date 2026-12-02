"""Reproduce the V10 Swedish catalogue from its pinned baseline and SALDOM LMF."""

import argparse
from collections import Counter, defaultdict
import csv
from dataclasses import dataclass
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[2]
VOCABULARY = Path("docs/curriculum/vocabulary")
CATALOGUE = VOCABULARY / "swedish_2000_curated.csv"
DECISIONS = VOCABULARY / "swedish_v10_editorial.json"
AUDIT = VOCABULARY / "swedish_v10_audit.json"
BASELINE = "c84f3390fd5e8b9f985484c89c9e019af632982d"
SALDO_SHA256 = "8e484c61722e6ac1b40812aa09d9bea56852c178a95754d7406e752943ea05b2"
SALDO_EDITION = "2017-09-19"
SALDO_URL = "https://svn.spraakbanken.gu.se/sb-arkiv/pub/lmf/saldom/saldom.xml"
PARTS = {"noun": {"nn", "nnm"}, "verb": {"vb", "vbm"}, "adjective": {"av", "avm"}}
NOUN_TAGS = {
    "definite_singular": "sg def nom",
    "plural_indefinite": "pl indef nom",
    "plural_definite": "pl def nom",
}
ADJECTIVE_TAGS = {"adjective_neuter": "pos indef sg n nom", "adjective_plural": "pos indef pl nom"}
VERB_FIELDS = ("verb_present", "verb_past", "verb_supine")
FIELDS = {"noun": ("noun_gender", *NOUN_TAGS), "verb": VERB_FIELDS, "adjective": tuple(ADJECTIVE_TAGS)}
PLURAL = {"plural_indefinite", "plural_definite"}
FIXED_NOUN = {"noun_gender", "definite_singular", *PLURAL}
ENTRY_WORDS = re.compile(r"[a-zåäöéü]+(?:[-’'][a-zåäöéü]+)*", re.IGNORECASE)
GENDERS = {"u": ("en",), "n": ("ett",), "v": ("en", "ett")}
GAP_FLAGS = {
    "noun": "noun_inflection_not_enriched", "verb": "verb_inflection_not_enriched",
    "adjective": "adjective_inflection_not_enriched",
}


@dataclass
class Entry:
    lemma: str
    lemgram: str
    pos: str
    gender: str
    forms: dict


def features(element):
    return {f.attrib["att"]: f.attrib["val"] for f in element.findall("feat")}


def extract(path, lemmas, lemgrams):
    """Retain exact spellings and selected aliases without keeping the XML tree."""
    by_lemma, by_id = defaultdict(list), {}
    root_events = ElementTree.iterparse(path, events=("start", "end"))
    stack = []
    for event, element in root_events:
        if event == "start":
            stack.append(element)
            continue
        if element.tag == "LexicalEntry":
            attrs = features(element.find("Lemma/FormRepresentation"))
            lemma, lemgram = attrs["writtenForm"], attrs["lemgram"]
            if lemma in lemmas or lemgram in lemgrams:
                forms = defaultdict(set)
                for child in element.findall("WordForm"):
                    form = features(child)
                    forms[form["msd"]].add(form["writtenForm"])
                entry = Entry(lemma, lemgram, attrs["partOfSpeech"], attrs.get("inherent", ""), forms)
                by_lemma[lemma].append(entry)
                by_id[lemgram] = entry
            stack[-2].remove(element)
        stack.pop()
    return by_lemma, by_id


def paradigm(entry, pos, grammar):
    if pos == "noun":
        return {"noun_gender": GENDERS.get(entry.gender, ()), **{
            field: tuple(sorted(entry.forms.get(tag, ()))) for field, tag in NOUN_TAGS.items()
        }}
    if pos == "adjective":
        return {
            field: tuple(sorted(entry.forms.get(tag, entry.forms.get("invar", ()))))
            for field, tag in ADJECTIVE_TAGS.items()
        }
    # For productive -s verbs, require the catalogue's infinitive in the -s paradigm.
    # A passive of a different lemma must never stand in for an active lexical verb.
    voice = "s-form" if entry.lemma in entry.forms.get("inf s-form", ()) else "aktiv"
    tags = (f"pres ind {voice}", f"pret ind {voice}", f"sup {voice}")
    if variant := grammar.get("component_variant"):
        # Multiword forms are numbered by variant and component. Keep the two
        # fields together, including the pronoun in a reflexive expression.
        result = {}
        for field, tag in zip(VERB_FIELDS, tags):
            head = entry.forms.get(f"{tag} {variant}:1-2", ())
            tail = entry.forms.get(f"{tag} {variant}:2-2", ())
            if len(head) > 1 or len(tail) > 1:
                raise ValueError(f"{entry.lemgram}: ambiguous multiword components for {tag}")
            result[field] = (" ".join([*head, *tail]),) if head and tail else ()
        return result
    return {field: tuple(sorted(entry.forms.get(tag, ()))) for field, tag in zip(VERB_FIELDS, tags)}


def select(row, grammar, by_lemma, by_id):
    pos = row["part_of_speech"]
    if chosen := grammar.get("lemgram"):
        if chosen not in by_id:
            raise ValueError(f"{row['word_id']}: SALDOM entry {chosen} absent")
        if not grammar.get("reason"):
            raise ValueError(f"{row['word_id']}: explicit morphology selection without a reason")
        return [by_id[chosen]], "selected"
    entries = [e for e in by_lemma.get(row["lemma"], ()) if e.pos in PARTS[pos]]
    groups = defaultdict(list)
    for entry in entries:
        groups[tuple(paradigm(entry, pos, grammar).items())].append(entry)
    if len(groups) == 1:
        return next(iter(groups.values())), "equivalent" if len(entries) > 1 else "exact"
    return entries, "ambiguous" if entries else "no-match"


def enrich(row, decision, by_lemma, by_id):
    copy = decision.get("copy", {})
    allowed = {"display_form", "lemma", "part_of_speech", "english", "example_sv", "example_en",
               "notes", "spoken_forms"}
    if copy.keys() - allowed:
        raise ValueError(f"{row['word_id']}: unsupported editorial fields")
    new = {**row, **copy}
    grammar = decision.get("grammar", {})
    pos = new["part_of_speech"]
    fields = FIELDS.get(pos, ())
    if pos != row["part_of_speech"]:
        for field in set(FIELDS.get(row["part_of_speech"], ())) - set(fields):
            new[field] = ""
    if not fields:
        return new, {"issues": []}

    entries, status = select(new, grammar, by_lemma, by_id)
    selected = status in {"selected", "exact", "equivalent"}
    candidates = paradigm(entries[0], pos, grammar) if selected else {}
    excluded = set(grammar.get("inapplicable", ()))
    if excluded and not grammar.get("reason"):
        raise ValueError(f"{row['word_id']}: inapplicable form without an editorial reason")
    if selected and pos == "noun" and entries[0].gender == "p":
        excluded |= {"noun_gender", "definite_singular"}
    if (excluded - set(fields)) or excluded & grammar.get("forms", {}).keys():
        raise ValueError(f"{row['word_id']}: invalid form exclusion")

    issues, sources, missing = [], {}, []
    for field in fields:
        old = row[field]
        options = candidates.get(field, ())
        if field in excluded:
            new[field] = ""
            continue
        if field in grammar.get("forms", {}):
            value = grammar["forms"][field]
            if value not in options and not (grammar.get("reference") or grammar.get("editorial_forms")):
                raise ValueError(f"{row['word_id']}: {field}={value!r} is outside the chosen source paradigm")
            new[field] = value
            sources[field] = "saldo" if value in options else ("reference" if grammar.get("reference") else "editorial")
        elif len(options) == 1:
            new[field] = options[0]
            sources[field] = "saldo"
        elif old and old in options:
            sources[field] = "saldo"
        elif len(options) > 1:
            issues.append("competing_forms:" + field)
        if not new[field]:
            missing.append(field)
        elif field not in sources:
            issues.append("retained_unverified:" + field)

    if status in {"ambiguous", "no-match"} and set(sources) | excluded != set(fields):
        issues.append(status)
    if missing:
        issues.append("missing_applicable_forms")
    if pos == "noun":
        article = re.match(r"^(en|ett) ", new["display_form"])
        if article and new["noun_gender"] and article[1] != new["noun_gender"]:
            issues.append("article_gender_conflict")
    flags = row["qa_flags"].split("; ") if row["qa_flags"] else []
    if pos != row["part_of_speech"] and row["part_of_speech"] in GAP_FLAGS:
        flags = [flag for flag in flags if flag != GAP_FLAGS[row["part_of_speech"]]]
    if not missing:
        flags = [flag for flag in flags if flag != GAP_FLAGS[pos]]
    elif GAP_FLAGS[pos] not in flags:
        flags.append(GAP_FLAGS[pos])
    if new.get("noun_gender") or "noun_gender" in excluded:
        flags = [flag for flag in flags if flag != "noun_gender_needs_dictionary_check"]
    if sources.get("noun_gender") in {"saldo", "reference"}:
        flags = [flag for flag in flags if flag != "added_gender_dictionary_review"]
    flags = [flag for flag in flags if flag not in grammar.get("resolve_flags", ())]
    new["qa_flags"] = "; ".join(flags)
    record = {
        "match": status, "lemgrams": sorted(entry.lemgram for entry in entries),
        "sources": sources, "inapplicable": sorted(excluded), "missing": missing, "issues": issues,
    }
    return new, record


def words(value):
    return ENTRY_WORDS.findall(value.casefold())


def has_context_form(row, record, by_id, context_forms=()):
    example = " " + " ".join(words(row["example_sv"])) + " "
    terms = {row["lemma"], *context_forms, *[row[field] for field in FIELDS.get(row["part_of_speech"], ())
                              if field != "noun_gender"]}
    if record.get("match") in {"selected", "exact", "equivalent"}:
        for lemgram in record["lemgrams"]:
            for tag, values in by_id[lemgram].forms.items():
                if not any(flag in tag.split() for flag in ("c", "ci", "cm", "cms")):
                    terms.update(values)
    return any(words(term) and " " + " ".join(words(term)) + " " in example for term in terms)


def count(rows, records):
    result = {}
    for part, fields in FIELDS.items():
        subset = [row for row in rows if row["part_of_speech"] == part]
        applicable = {
            row["word_id"]: set(fields) - set(records.get(row["word_id"], {}).get("inapplicable", ()))
            for row in subset
        }
        result[part] = {
            "entries": len(subset),
            "entries_with_applicable_forms": sum(bool(fields) for fields in applicable.values()),
            "fields": {
                field: {
                    "supplied": sum(bool(row[field]) for row in subset),
                    "supplied_applicable": sum(bool(row[field]) and field in applicable[row["word_id"]]
                                               for row in subset),
                    "applicable": sum(field in applicable[row["word_id"]] for row in subset),
                }
                for field in fields
            },
            "complete_raw": sum(all(row[field] for field in fields if field != "noun_gender") for row in subset),
            "complete_applicable": sum(
                bool(applicable[row["word_id"]])
                and all(row[field] for field in applicable[row["word_id"]])
                for row in subset
            ),
        }
    flags = Counter(flag for row in rows if row["qa_flags"] for flag in row["qa_flags"].split("; "))
    return {
        "entries": len(rows), **result, "flagged_entries": sum(bool(row["qa_flags"]) for row in rows),
        "flags": dict(sorted(flags.items())),
    }


def audit(rows, enriched, records):
    changes = Counter()
    overlaps = {"english": defaultdict(set), "swedish": defaultdict(set)}
    for old, new in zip(rows, enriched):
        word_id = new["word_id"]
        record = records[word_id]
        if any(old[key] != new[key] for key in ("example_sv", "example_en")):
            changes["bilingual_example"] += 1
        for key in ("english", "notes", "spoken_forms", "display_form", "lemma", "part_of_speech"):
            if old[key] != new[key]:
                changes[key] += 1
        if not new["example_sv"] or not new["example_en"]:
            record["issues"].append("missing_bilingual_example")
        for gloss in new["english"].split(";"):
            if label := " ".join(words(gloss)):
                overlaps["english"][label].add(word_id)
        if label := " ".join(words(new["display_form"])):
            overlaps["swedish"][label].add(word_id)
    collision_counts = {}
    for side, labels in overlaps.items():
        collisions = [ids for ids in labels.values() if len(ids) > 1]
        collision_counts[side] = len(collisions)
        for word_id in set().union(*collisions):
            records[word_id]["issues"].append(f"possible_word_match_overlap:{side}")
    before = count(rows, records)
    after = count(enriched, records)
    return {
        "baseline_commit": BASELINE,
        "source": {"edition": SALDO_EDITION, "sha256": SALDO_SHA256, "url": SALDO_URL,
                   "doi": "10.23695/agcm-ny22", "licence": "CC BY 4.0"},
        "baseline": before, "enriched": after,
        "changes": dict(sorted(changes.items())),
        "resolved_baseline_flags": dict(Counter(
            flag for old, new in zip(rows, enriched) for flag in old["qa_flags"].split("; ")
            if flag and flag not in new["qa_flags"].split("; ")
        )),
        "overlapping_labels": collision_counts,
        "source_coverage": dict(sorted(Counter(
            r.get("match", "outside_paradigm_scope") for r in records.values()
        ).items())),
        "source_field_coverage": dict(sorted(Counter(
            source for r in records.values() for source in r.get("sources", {}).values()
        ).items())),
        "issues": dict(sorted(Counter(issue for r in records.values() for issue in r["issues"]).items())),
        "record_columns": ["word_id", "matched_lemgrams", "field_sources", "inapplicable_fields", "issues"],
        "records": [[word_id, r.get("lemgrams", ()) if r.get("match") not in {"ambiguous", "no-match"} else (),
                     r.get("sources", {}), r.get("inapplicable", ()), r["issues"]]
                    for word_id, r in records.items()],
    }


def render_report(report):
    """Keep row-level provenance compact and deterministic."""
    output = dict(report)
    records = output.pop("records")
    return json.dumps(output, ensure_ascii=False, indent=2)[:-2] + ',\n  "records": [\n' + ",\n".join(
        "    " + json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in records
    ) + "\n  ]\n}\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("saldom", type=Path)
    parser.add_argument("--check", action="store_true", help="compare regenerated files without writing")
    args = parser.parse_args()
    checksum = hashlib.sha256()
    with args.saldom.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            checksum.update(chunk)
    digest = checksum.hexdigest()
    if digest != SALDO_SHA256:
        parser.error(f"SALDOM checksum mismatch: {digest}")
    baseline = subprocess.check_output(["git", "show", f"{BASELINE}:{CATALOGUE}"], cwd=ROOT)
    reader = csv.DictReader(io.StringIO(baseline.decode("utf-8-sig"), newline=""))
    rows = list(reader)
    decisions = json.loads((ROOT / DECISIONS).read_text(encoding="utf-8"))
    row_ids = {row["word_id"] for row in rows}
    if len(rows) != len(row_ids) or decisions.keys() - row_ids:
        raise ValueError("Invalid catalogue identities or stale editorial decisions")
    lemmas = {row["lemma"] for row in rows}
    lemmas.update(d.get("copy", {}).get("lemma", "") for d in decisions.values())
    lemgrams = {d.get("grammar", {}).get("lemgram") for d in decisions.values()}
    by_lemma, by_id = extract(args.saldom, lemmas, lemgrams)
    output, records = [], {}
    for row in rows:
        decision = decisions.get(row["word_id"], {})
        new, record = enrich(row, decision, by_lemma, by_id)
        if not has_context_form(new, record, by_id, decision.get("context_forms", ())):
            record["issues"].append("example_target_needs_editorial_check")
        output.append(new)
        records[row["word_id"]] = record
    csv_buffer = io.StringIO(newline="")
    writer = csv.DictWriter(csv_buffer, reader.fieldnames, lineterminator="\n")
    writer.writeheader()
    writer.writerows(output)
    report = audit(rows, output, records)
    products = {CATALOGUE: csv_buffer.getvalue().encode("utf-8-sig"),
                AUDIT: render_report(report).encode("utf-8")}
    for path, data in products.items():
        if args.check:
            if (ROOT / path).read_bytes() != data:
                raise ValueError(f"Stale generated file: {path}")
        else:
            (ROOT / path).write_bytes(data)
    print(json.dumps({key: value for key, value in report.items() if key != "records"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
