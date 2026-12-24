#!/usr/bin/env python3
"""Write content/ua/question-languages.json from ru.tsv. Run from the repository root.

ru.tsv: one text per line, `Ukrainian<TAB>Russian`, for the questions and the options alike. A text
without words (a distance, a letter, a number) needs no line. The Ukrainian side is the key: when the
official text changes, the build stops until the line is updated.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).parent
CONTENT = HERE.parents[1] / "content" / "ua"
DATE = "2026-12-23"
CYRILLIC_WORD = re.compile("[а-яіїєґ]{2}", re.I)


def main():
    russian = {}
    for number, line in enumerate((HERE / "ru.tsv").read_text(encoding="utf-8").splitlines(), 1):
        parts = line.split("\t")
        if len(parts) != 2 or not all(parts) or parts[0] in russian:
            sys.exit(f"ru.tsv:{number}: expected one new 'uk<TAB>ru': {line}")
        if re.search("[іїєґ]", parts[1], re.I):
            sys.exit(f"ru.tsv:{number}: Ukrainian letters in the translation: {parts[1]}")
        if re.findall(r"\d+", parts[0]) != re.findall(r"\d+", parts[1]):
            sys.exit(f"ru.tsv:{number}: the numbers differ: {line}")
        russian[parts[0]] = parts[1]

    used = set()

    def translate(text, question_id):
        if text in russian:
            used.add(text)
            return russian[text]
        if CYRILLIC_WORD.search(text):
            sys.exit(f"{question_id}: no translation: {text}")
        return text

    records = []
    for topic in json.loads((CONTENT / "topics.json").read_text(encoding="utf-8")):
        bank = json.loads((CONTENT / "questions" / f"{topic['id'].removeprefix('ua:t:')}.json").read_text(encoding="utf-8"))
        for question in bank["questions"]:
            options = [translate(option, question["id"]) for option in question["options"]]
            if len(set(options)) != len(set(question["options"])):
                sys.exit(f"{question['id']}: different options became the same: {options}")
            records.append({
                "questionId": question["id"],
                "language": "ru",
                "version": 1,
                "translatedAt": DATE,
                "translator": "agent",
                "reviewState": "published",
                "translatedText": translate(question["text"], question["id"]),
                "translatedOptions": options,
                "sourceIds": [bank["sourceId"]],
            })
    if russian.keys() - used:
        sys.exit("not in the bank: " + "\n".join(sorted(russian.keys() - used)))
    layer = {"schemaVersion": 1, "jurisdictionId": "ua", "records": records}
    (CONTENT / "question-languages.json").write_text(json.dumps(layer, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(records)} questions, {len(russian)} texts")


main()
