#!/usr/bin/env python3
"""Turn compact drafts into records of question-explanations.json and verified-norms.json.

Norms file: one `point|excerpt` per line, copied from the text of the source.
A line `#source <id>` in either file switches to another source of sources.json; the Rules are the default.
All references of one question come from one source, because an explanation has one source edition.
Draft file, one block per question ("uk || ru" on every text line):

  @6-1 6.5, 1.10 (дати дорогу)     question and the points it relies on, the main one first
  c: conclusion   e: explanation   v: picture (only when there is one)   p: practice   m: mistake
  1: why option 1 is wrong         ~2: option 2 is true but is not the whole answer (text optional)
The correct option may be left out: it then points to the first reference.
Pages: JSON written by the page index: question -> [merged page, page in the PDF, PDF checksum].
"""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content" / "ua"
RULES = "ua:src:pdr-1306"
FIELDS = {"c": "shortConclusion", "e": "explanation", "v": "visualAnalysis", "p": "practicalExample", "m": "commonMistake"}
NO_PICTURE = {"uk": "До цього питання зображення немає.", "ru": "К этому вопросу изображения нет."}
# What the correct option says when the source is not the Rules. A foreign guide is named as one.
FOREIGN = {
    "ua:src:uk-highway-code": ("посібник для водіїв Великої Британії", "руководство для водителей Великобритании"),
    "ua:src:ca-dmv-handbook": ("посібник для водіїв штату Каліфорнія (США)", "руководство для водителей штата Калифорния (США)"),
    "ua:src:on-mto-handbook": ("посібник для водіїв провінції Онтаріо (Канада)", "руководство для водителей провинции Онтарио (Канада)"),
    "ua:src:us-fueleconomy": ("сайт уряду США про витрату пального", "сайт правительства США о расходе топлива"),
    "ua:src:fr-securite-routiere": ("матеріал служби безпеки руху Франції", "материал службы безопасности движения Франции"),
}
PARTIAL = {"uk": "Вірно, але це лише частина відповіді.", "ru": "Верно, но это только часть ответа."}


def load(name):
    return json.loads((CONTENT / name).read_text(encoding="utf-8"))


def save(name, data):
    (CONTENT / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def pair(text, where):
    parts = [part.strip() for part in text.split("||")]
    if len(parts) != 2 or not all(parts):
        sys.exit(f"{where}: expected 'uk || ru': {text}")
    if re.search("[ыэъё]", parts[0].lower()) or re.search("[іїєґ]", re.sub("«[^»]*»", "", parts[1].lower())):
        sys.exit(f"{where}: wrong language in: {text}")
    return {"uk": parts[0], "ru": parts[1]}


def points_of(text):
    return [part.strip() for part in re.split(r",\s*(?![^()]*\))", text) if part.strip()]


def matches(source, point):
    if source in FOREIGN:
        uk, ru = FOREIGN[source]
        return {"uk": f"Так каже офіційний {uk}. У ПДР такої поради прямо немає.", "ru": f"Так говорит официальный источник: {ru}. В ПДД такого совета прямо нет."}
    if source == "ua:src:moz-441":
        return {"uk": "Відповідає порядку домедичної допомоги МОЗ (наказ № 441).", "ru": "Соответствует порядку домедицинской помощи МОЗ (приказ № 441)."}
    if source == "ua:src:unece-r121":
        return {"uk": "Відповідає Правилам ООН № 121 про сигнали на панелі приладів.", "ru": "Соответствует Правилам ООН № 121 о сигналах на панели приборов."}
    if source != RULES:
        return {"uk": f"Відповідає джерелу: {point}.", "ru": f"Соответствует источнику: {point}."}
    if "(" in point and point.startswith("1.10"):
        return {"uk": "Відповідає визначенню з пункту 1.10.", "ru": "Соответствует определению из пункта 1.10."}
    if match := re.fullmatch(r"33\.(\d\.\d.*)", point):
        return {"uk": f"Відповідає опису знака {match[1]}.", "ru": f"Соответствует описанию знака {match[1]}."}
    if match := re.fullmatch(r"34\.(\d\.\d.*)", point):
        return {"uk": f"Відповідає опису розмітки {match[1]}.", "ru": f"Соответствует описанию разметки {match[1]}."}
    return {"uk": f"Відповідає пункту {point}.", "ru": f"Соответствует пункту {point}."}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("drafts", nargs="+", type=Path)
    parser.add_argument("--norms", type=Path)
    parser.add_argument("--pages", type=Path, required=True)
    parser.add_argument("--date", required=True)
    parser.add_argument("--edition", required=True)
    args = parser.parse_args()
    pages = json.loads(args.pages.read_text())
    questions = {}
    for path in (CONTENT / "questions").glob("*.json"):
        data = json.loads(path.read_text(encoding="utf-8"))
        for question in data if isinstance(data, list) else data["questions"]:
            questions[question["id"][5:]] = question

    register = load("verified-norms.json")
    known = {(ref["sourceId"], ref["point"], ref["edition"]): ref for ref in register["references"]}
    sources = {source["id"]: source for source in load("sources.json")}
    edition = lambda source: args.edition if source == RULES else sources[source]["edition"]
    if args.norms:
        source = RULES
        for line in args.norms.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            if line.startswith("#source "):
                source = line.split()[1]
                continue
            point, excerpt = line.split("|", 1)
            key = (source, point.strip(), edition(source))
            if key not in known:
                known[key] = {"sourceId": source, "point": point.strip(), "edition": edition(source), "url": sources[source]["url"],
                              "checkedAt": args.date, "checkedExcerpt": excerpt.strip(), "checkedBy": "agent"}
                register["references"].append(known[key])

    target = load("question-explanations.json")
    index = {item["questionId"]: position for position, item in enumerate(target["explanations"])}
    added = 0
    for path in args.drafts:
        source = RULES
        for block in re.split(r"(?m)^(?=@|#source )", path.read_text(encoding="utf-8")):
            if not block.strip():
                continue
            if block.startswith("#source "):
                source = block.split()[1]
                continue
            head, *lines = [line for line in block.removeprefix("@").splitlines() if line.strip()]
            number, _, listed = head.partition(" ")
            question = questions[number]
            points = points_of(listed)
            refs = []
            for point in points:
                norm = known.get((source, point, edition(source)))
                if not norm:
                    sys.exit(f"{number}: {point} is not in the register")
                refs.append({"sourceId": source, "point": point, "url": norm["url"]})
            texts, reasons = {}, {}
            for line in lines:
                match = re.match(r"(~?)([cevpm1-5])(?::\s*(.*))?$", line.strip())
                if not match:
                    sys.exit(f"{number}: cannot read: {line}")
                partial, key, text = match.groups()
                if key in FIELDS:
                    texts[FIELDS[key]] = pair(text, number)
                else:
                    value = PARTIAL if partial and not text else pair(text, number)
                    reasons[int(key)] = ("incomplete" if partial else "incorrect", value)
            answer = question["answer"]
            reasons[answer] = ("correct", reasons[answer][1] if answer in reasons else matches(source, points[0]))
            if set(reasons) != set(range(1, len(question["options"]) + 1)):
                sys.exit(f"{number}: options {sorted(reasons)} of {len(question['options'])}")
            if bool(question["images"]) != ("visualAnalysis" in texts):
                sys.exit(f"{number}: picture text does not match the question")
            texts.setdefault("visualAnalysis", NO_PICTURE)
            if set(texts) != set(FIELDS.values()):
                sys.exit(f"{number}: missing {set(FIELDS.values()) - set(texts)}")
            page = pages[number]
            hashes = [hashlib.sha256((ROOT / "public" / image["src"]).read_bytes()).hexdigest() for image in question["images"]]
            claims = [*FIELDS.values(), *(f"option-{option}" for option in sorted(reasons))]
            record = {
                "questionId": question["id"], "state": "published", "version": 1,
                "draftedAt": args.date, "publishedAt": args.date, "sourceEdition": edition(source),
                **{field: texts[field] for field in FIELDS.values()},
                "optionReasons": [{"option": option, "assessment": reasons[option][0], "reason": reasons[option][1]} for option in sorted(reasons)],
                "references": refs,
                "claimReferences": [{"claimId": claim, "references": refs} for claim in claims],
                "visualEvidence": {
                    "sourceId": "ua:src:hsc-order-225", "sourcePage": page[0], "pageWithinPdf": page[1], "sourcePdfSha256": page[2],
                    "imageAssetSha256": hashes,
                    "comparison": "agent_matched" if hashes else "not_applicable",
                    "rightsStatus": "unresolved" if hashes else "not_applicable",
                    "checker": "agent", "checkedAt": args.date,
                },
                "answerSnapshot": {"option": answer, "text": question["options"][answer - 1]},
            }
            if question["id"] in index:
                old = target["explanations"][index[question["id"]]]
                same = {**record, "version": old["version"], "draftedAt": old["draftedAt"]} == old
                record["version"] = old["version"] if same or old["draftedAt"] == args.date else old["version"] + 1
                target["explanations"][index[question["id"]]] = record
            else:
                index[question["id"]] = len(target["explanations"])
                target["explanations"].append(record)
                added += 1
    save("verified-norms.json", register)
    save("question-explanations.json", target)
    published = sum(item["state"] == "published" for item in target["explanations"])
    print(f"added {added}, published {published}, norms {len(register['references'])}")


if __name__ == "__main__":
    main()
