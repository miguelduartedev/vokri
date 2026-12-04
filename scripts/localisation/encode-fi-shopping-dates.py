"""Encode the V15B.2 manuscripts using the reserved vocabulary occurrence ledger."""
import argparse
import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs/curriculum"
MANUSCRIPTS = (
    "unit-11-finnish-shopping-and-belongings.md",
    "unit-12-finnish-weather-dates-and-plans.md",
)


def copy(values):
    swedish, finnish = values
    return {"sv": swedish, "fi": finnish}


def normal(value):
    return " ".join(re.sub(r"[.,!?]", " ", value.lower()).split())


def feedback(correct, other, specific):
    return dict(correct=correct, notSure=correct, specific=specific, other=other)


OTHER = (
    "This response does not match a checked answer. Compare it with the example.",
    "Svaret motsvarar inget av de kontrollerade svaren. Jämför med exemplet.",
    "Vastaus ei vastaa tarkistettuja vastauksia. Vertaa sitä esimerkkiin.",
)


def states(**dimensions):
    return {key.replace("_", " "): "demonstrated" if valid else "difficulty"
            for key, valid in dimensions.items()}


def restore_line_breaks(value):
    return value.replace(r"\n", "\n")


def apply_request(exercise, garment, size):
    item = {"paita": "paitaa", "takki": "takkia"}
    lines = [[], []]
    evidence = [{}, {}]
    for noun, form in item.items():
        phrases = (f"sovittaa tätä {form}", f"tätä {form} sovittaa")
        for modal in ("Voinko", "Saanko", "Voisinko"):
            for phrase in phrases:
                line = f"{modal} {phrase}?"
                evidence[0][normal(line)] = states(Request=True, Garment=noun == garment)
                if noun == garment:
                    lines[0].append(line)
        line = f"Haluan sovittaa tätä {form}."
        evidence[0][normal(line)] = states(Request=False, Garment=noun == garment)
    for letter in ("S", "M", "L"):
        for label in (f"Koko {letter}.", letter, f"Kokoa {letter}.", f"{letter}-koko."):
            evidence[1][normal(label)] = states(Size=letter == size)
            if letter == size:
                lines[1].append(label)
    exercise.update(
        accepted=[f"{lines[0][0]}\n{lines[1][0]}"], lineCount=2, lineKeys=lines,
        lineEvidence=evidence, capability="request", capabilityDimension="Request",
        providedDimensions=["Garment"],
    )


def apply_stock(exercise, plural, partitive):
    word = "vocab.paita" if plural == "paidat" else "vocab.takki"
    targets = ["vocab.punainen", word]
    exercise.update(
        linked=targets, scored=targets,
        targetForms={"vocab.punainen": "punaiset", word: plural},
        targetDimensions={"vocab.punainen": "Agreement", word: "Plural noun"},
        capability="stock", capabilityDimension="Plural noun",
        dimensionsByAnswer={
            f"{adj} {word}": states(Agreement=adj == "punaiset", Plural_noun=word == plural)
            for adj in ("punaiset", "punainen") for word in (plural, partitive)
        },
    )


def apply_appointment(exercise, date, exact_hour, other_time, written, other_date):
    accepted = []
    evidence = {}
    for time in (exact_hour, exact_hour + ".00", exact_hour + ":00"):
        accepted.extend([
            f"Sopiiko {date} kello {time}?", f"Sopiiko {date} klo {time}?",
            f"Sopiiko kello {time} {date}?", f"Käykö {date} kello {time}?",
            f"Sopiiko {date} {time}?",
        ])
    accepted.extend([f"Sopiiko {written} kello {exact_hour}?", f"Sopiiko {date} klo. {exact_hour}?"])
    for answer in accepted:
        evidence[normal(answer)] = states(Proposal=True, Date=True, Time=True)
    for wrong_time in (other_time, other_time.replace(".", ":")):
        evidence[normal(f"Sopiiko {date} kello {wrong_time}?")] = states(Proposal=True, Date=True, Time=False)
    evidence[normal(f"Sopiiko {other_date} kello {exact_hour}?")] = states(Proposal=True, Date=False, Time=True)
    evidence[normal(f"{date} kello {exact_hour}.")] = states(Proposal=False, Date=True, Time=True)
    exercise.update(
        accepted=list(dict.fromkeys(accepted)), dimensionsByAnswer=evidence,
        capability="suggest", capabilityDimension="All details",
    )
    for dimensions in evidence.values():
        dimensions["All details"] = "demonstrated" if all(value == "demonstrated" for value in dimensions.values()) else "difficulty"


def apply_date_probe(exercise, day, month, other_day, other_month, base_day, base_month):
    ordinal_id, month_id = f"vocab.{base_day}", f"vocab.{base_month}"
    targets = [ordinal_id, month_id]
    exercise.update(
        linked=targets, scored=targets, targetForms={ordinal_id: day, month_id: month},
        targetDimensions={ordinal_id: "Ordinal form", month_id: "Month form"},
        capability="date", capabilityDimension="Month form",
        dimensionsByAnswer={
            f"{ordinal} {name}": states(Ordinal_form=ordinal == day, Month_form=name == month)
            for ordinal in (day, other_day, base_day)
            for name in (month, other_month, base_month)
        },
    )


def encode(path, by_lesson, prerequisite):
    package, overlay = {}, {}
    lesson, route, checkpoint, exercise, translated = {}, None, None, None, None
    lesson_copy, teaching, teaching_copy, ledger = {}, {}, {}, {}
    for line in path.read_text().split("```vokri-manuscript\n", 1)[1].split("\n```", 1)[0].splitlines():
        tag, *cells = line.split(" | ")
        if tag == "U":
            key, name, sv, fi, en_done, *done = cells
            unit_id = "unit." + key
            package = dict(
                language="fi", courseId="course.fi", stageId="stage.a1-everyday",
                unitId=unit_id, unitTitle=name,
                source=dict(manuscript=str(path.relative_to(ROOT)), manuscriptRevision="1.0", contentRevision=1,
                            editorialStatus="needs_review", reviewedBy=None, reviewedAt=None,
                            attribution="Original Vokri content following the owner-approved V15A Finnish A1 Extension blueprint."),
                vocabulary=[], concepts=[], phrases=[], reuseVocabulary=[], reusePhrases=[],
                teachingFormExtensions={}, lessons=[], reviewBank=[], participation={},
                completion=dict(heading=name, body=en_done),
            )
            overlay = dict(unitTitle=copy((sv, fi)), completion=dict(heading=copy((sv, fi)), body=copy(done)),
                           lessons={}, references={})
        elif tag == "L":
            assert not ledger, ledger
            number, slug, minutes, title, *local = cells
            lesson_id = f"lesson.{key}.{slug}"
            completion = package["completion"]
            lesson = dict(id=lesson_id, title=title, revision=1, minutes=[int(minutes), int(minutes)],
                          availability="playable", prerequisites=[prerequisite], steps=[], exercises=[],
                          completion=dict(require="acknowledge_required_steps_and_responses",
                                          notSureCounts=True, body=completion["body"]))
            package["lessons"].append(lesson)
            lesson_copy = dict(title=copy(local), completion=overlay["completion"]["body"], blocks={}, exercises={}, checkpoints={})
            overlay["lessons"][lesson_id] = lesson_copy
            prerequisite, route, checkpoint = lesson_id, None, None
            ledger = {row["lemma"]: row for row in by_lesson.get(number, [])}
        elif tag == "O":
            lesson["objective"], *local = cells
            lesson_copy["objective"] = copy(local)
        elif tag == "T":
            slug, heading, *local = cells
            step_id = f"step.{key}.{slug}"
            grammar_id = f"grammar.{key}.{slug}"
            teaching = dict(id=step_id, required=True, kind="grammar_explanation", linked=[grammar_id],
                            encounters=[grammar_id], blocks=[dict(id="heading", kind="heading", text=heading)])
            teaching_copy = {"heading": {"text": copy(local)}}
            lesson["steps"].append(teaching)
            lesson_copy["blocks"][step_id] = teaching_copy
            package["concepts"].append(dict(id=grammar_id, expression=heading, english="", role="recognition"))
            overlay["references"][grammar_id] = {"title": copy(local)}
        elif tag == "M":
            slug, heading, *local = cells
            step_id = f"step.{key}.{slug}"
            teaching = dict(id=step_id, required=False, kind="spoken_note", linked=[], encounters=[],
                            blocks=[dict(id="heading", kind="heading", text=heading)])
            teaching_copy = {"heading": {"text": copy(local)}}
            lesson["steps"].append(teaching)
            lesson_copy["blocks"][step_id] = teaching_copy
            overlay["references"][step_id] = {"title": copy(local)}
        elif tag == "X":
            slug, text, *local = cells
            teaching["blocks"].append(dict(id=slug, kind="text", text=text))
            teaching_copy[slug] = {"text": copy(local)}
            if teaching["kind"] == "spoken_note":
                overlay["references"][teaching["id"]]["meaning"] = copy(local)
            elif not package["concepts"][-1]["english"]:
                package["concepts"][-1]["english"] = text
                overlay["references"][grammar_id]["meaning"] = copy(local)
        elif tag == "E":
            slug, text, english, swedish = cells
            teaching["blocks"].append(dict(id=slug, kind="example", text=text, translation=english))
            teaching_copy[slug] = {"translation": {"sv": swedish}}
        elif tag == "S":
            slug, caption, *local = cells
            step_id = f"step.{key}.{slug}"
            vocabulary_step = dict(id=step_id, required=True, kind="vocabulary_intro", linked=[],
                                   encounters=[], blocks=[dict(id="caption", kind="text", text=caption)])
            lesson["steps"].append(vocabulary_step)
            lesson_copy["blocks"][step_id] = {"caption": {"text": copy(local)}}
        elif tag == "V":
            lemma, english, swedish = cells
            row = ledger.pop(lemma)
            word, scope = row["wordId"], row["role"]
            role = "recognition" if scope == "R" else "production"
            forms = row["forms"].split(" | ")
            glosses = [value.split("/") for value in (english, swedish)]
            assert all(len(gloss) in (1, len(forms)) for gloss in glosses), row
            expanded = [gloss * len(forms) if len(gloss) == 1 else gloss for gloss in glosses]
            entries = []
            senses = lesson_copy.setdefault("senses", {}).setdefault(vocabulary_step["id"], {})
            for form, en, sv in zip(forms, *expanded):
                entries.append(dict(form=form, sense=en, stepId=vocabulary_step["id"], role=role))
                senses[json.dumps([word, form, en], ensure_ascii=False, separators=(",", ":"))] = {"sv": sv}
            vocabulary_step["linked"].append(word)
            vocabulary_step["encounters"].append(word)
            if scope in ("R", "P"):
                package["vocabulary"].append(dict(languageId="fi", wordId=word, form=forms[0],
                                                 sense=expanded[0][0], role=role, teachingForms=entries))
            else:
                if not any(item["wordId"] == word for item in package["vocabulary"]):
                    if word not in package["reuseVocabulary"]:
                        package["reuseVocabulary"].append(word)
                    package["teachingFormExtensions"].setdefault(word, []).extend(entries)
                else:
                    next(item for item in package["vocabulary"] if item["wordId"] == word)["teachingForms"].extend(entries)
                if scope == "M":
                    vocabulary_step.setdefault("promotions", []).append(word)
        elif tag == "G":
            slug, instruction, *local = cells
            step_id = f"step.{key}.{slug}"
            checkpoint = dict(id=step_id, required=True, kind="checkpoint", heading=lesson["title"],
                              instruction=instruction, linked=[], children=[])
            checkpoint_copy = dict(heading=lesson_copy["title"], instruction=copy(local))
            lesson["steps"].append(checkpoint)
            lesson_copy.setdefault("checkpoints", {})[step_id] = checkpoint_copy
        elif tag == "P":
            route_id, label, *local = cells
            route = "parallel" if route_id.endswith("-parallel") else "primary"
            checkpoint.setdefault("routes", {"alternateInPractice": True})[route] = dict(id=route_id, label=label)
            checkpoint_copy.setdefault("routes", {})[route_id] = copy(local)
            checkpoint.setdefault("parallel", [])
        elif tag in ("C", "B", "W"):
            slug, prompt, *local = cells
            suffix = f"{route}-{slug}" if route else slug
            exercise_id = f"ex.{key}.{suffix}"
            kind, intent, demand = {
                "C": ("multiple_choice", "recognition", "read and choose"),
                "B": ("token_build", "grammar", "guided construction"),
                "W": ("text_input", "recall", "independent writing"),
            }[tag]
            exercise = dict(id=exercise_id, lessonId=lesson_id, kind=kind, intent=intent, demand=demand,
                            prompt=prompt, stimulus=None, hint=None, linked=[], scored=[], reviewCandidate=False)
            translated = {"instruction": copy(local)}
            lesson["exercises"].append(exercise)
            lesson_copy["exercises"][exercise_id] = translated
            if checkpoint:
                checkpoint["parallel" if route == "parallel" else "children"].append(exercise_id)
            else:
                lesson["steps"].append(dict(id=f"step.{key}.{slug}", required=True, kind="exercise", exerciseId=exercise_id))
        elif tag == "R":
            exercise["stimulus"] = "\n".join(cells[0].split("|"))
        elif tag == "Q":
            english, swedish = cells
            exercise["cue"] = dict(language="en", text=english)
            translated.update(cue=dict(english=english, swedish=swedish, instructionEnglish=exercise["prompt"]),
                              cueInstruction=translated["instruction"])
        elif tag == "A":
            exercise["accepted"] = [restore_line_breaks(answer) for answer in cells[0].split("~")]
            if exercise["kind"] == "multiple_choice":
                exercise["choices"] = [dict(zip(("id", "text"), c.split("~"))) for c in cells[1:]]
        elif tag == "K":
            sequence, bank = [value.split("~") for value in cells]
            # Each supplied tile has an ID within this immutable exercise.
            tokens = {word: f"tile-{i+1}" for i, word in enumerate(bank)}
            exercise.update(tokens=[dict(id=id, text=word) for word, id in tokens.items()],
                            sequences=[[tokens[word] for word in sequence]], accepted=[" ".join(sequence)])
        elif tag == "F":
            english, *local = cells
            incorrect = [c["id"] for c in exercise.get("choices", []) if c["id"] not in exercise["accepted"]]
            exercise["feedback"] = feedback(english, OTHER[0], dict.fromkeys(incorrect, english))
            translated["feedback"] = feedback(copy(local), copy(OTHER[1:]), dict.fromkeys(incorrect, copy(local)))
        elif tag == "N":
            answer, english, *local = cells
            exercise["feedback"].setdefault("near", {})[normal(answer)] = english
            translated["feedback"].setdefault("near", {})[normal(answer)] = copy(local)
        elif tag == "J":
            exercise.update(json.loads(cells[0]))
        elif tag == "Y":
            earlier, label, correction, *local = cells
            previous = f"ex.{key}.{route}-{earlier}"
            checkpoint.setdefault("visitorRepairs", {})[exercise_id] = dict(
                selectionId=previous, person=label, correction=correction)
            checkpoint_copy.setdefault("repairs", {})[exercise_id] = copy(local)
            checkpoint_copy.setdefault("repairLabels", {})[exercise_id] = {"sv": label, "fi": label}
            exercise["dimensionSupport"] = [dict(exerciseId=previous, dimensions=["Size"])]
        elif tag == "I":
            apply_request(exercise, *cells)
        elif tag == "Z":
            apply_stock(exercise, *cells)
        elif tag == "H":
            apply_appointment(exercise, *cells)
        elif tag == "D":
            apply_date_probe(exercise, *cells)
        else:
            raise ValueError(f"{path.name}: unknown record {tag}")
        if tag in ("C", "B", "W"):
            assert not ledger, (lesson_id, ledger)
    assert not ledger
    return package, overlay, prerequisite


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    with (DOCS / "vocabulary/finnish_a1_extension_vocabulary_occurrences.csv").open() as source:
        rows = list(csv.DictReader(source))
    by_lesson = {}
    for row in rows:
        by_lesson.setdefault(row["lesson"], []).append(row)
    prerequisite = "lesson.fi-ext-housing.check-the-key-collection"
    for filename in MANUSCRIPTS:
        canonical, local, prerequisite = encode(DOCS / "authoring/finnish-extension" / filename, by_lesson, prerequisite)
        name = canonical["unitId"].removeprefix("unit.") + ".json"
        for directory, data in [("src/content/course", canonical),
                                ("src/i18n/course/finnish/extension", local)]:
            output = ROOT / directory / name
            value = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
            if args.check:
                if output.read_text() != value:
                    raise SystemExit(f"{output.relative_to(ROOT)} differs from the manuscript")
            else:
                output.write_text(value)


if __name__ == "__main__":
    main()
