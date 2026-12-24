#!/usr/bin/env python3
"""Write content/ua/road-elements.json from signs.txt and markings.txt. Run from the repository root.

A sign borrows its picture from a question of section 33 that shows this sign alone.
Markings have no clean picture in the bank: `drawing` names a scheme the site draws itself.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).parent
CONTENT = HERE.parents[1] / "content" / "ua"
EDITION = "2026-11-19"


def rows(name):
    for line in (HERE / name).read_text(encoding="utf-8").splitlines():
        if line and not line.startswith("#"):
            cells = [cell.strip() for cell in line.split("|")]
            if len(cells) != 6:
                sys.exit(f"{name}: expected 6 cells: {line}")
            if re.search("[ыэъё]", (cells[2] + cells[4]).lower()) or re.search("[іїєґ]", (cells[3] + cells[5]).lower()):
                sys.exit(f"{name}: wrong language: {line}")
            yield cells


def main():
    groups = {g["code"]: g["id"] for g in json.loads((CONTENT / "groups.json").read_text(encoding="utf-8")) if g["kind"] == "sign"}
    markings = {g["code"]: g["id"] for g in json.loads((CONTENT / "groups.json").read_text(encoding="utf-8")) if g["kind"] == "marking"}
    questions = {q["id"]: q for q in json.loads((CONTENT / "questions" / "pdr-33.json").read_text(encoding="utf-8"))["questions"]}
    norms = {r["point"]: r for r in json.loads((CONTENT / "verified-norms.json").read_text(encoding="utf-8"))["references"]
             if r["sourceId"] == "ua:src:pdr-1306" and r["edition"] == EDITION}
    elements = []
    for name, section, by_code in (("signs.txt", "33", groups), ("markings.txt", "34", markings)):
        for code, second, uk, ru, meaning_uk, meaning_ru in rows(name):
            code, _, norm = code.partition(">")
            point = f"{section}.{norm or code}"
            if point not in norms:
                sys.exit(f"{code}: no verified norm {point}")
            element = {
                "id": f"ua:{'sign' if section == '33' else 'marking'}:{code}",
                "groupId": by_code[code.split(".")[0]],
                "code": code,
                "title": {"uk": uk, "ru": ru},
                "meaning": {"uk": meaning_uk, "ru": meaning_ru},
                "officialRef": {"sourceId": "ua:src:pdr-1306", "point": point, "url": norms[point]["url"]},
            }
            if section == "33":
                element["picture"] = {"questionId": f"ua:q:33-{second}", **questions[f"ua:q:33-{second}"]["images"][0]}
            elif second:
                element["drawing"] = second
            elements.append(element)
    (CONTENT / "road-elements.json").write_text(json.dumps(
        {"schemaVersion": 1, "jurisdictionId": "ua", "state": "published", "publishedAt": "2026-12-23", "elements": elements},
        ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(len(elements), "elements")


main()
