#!/usr/bin/env python3
"""Write content/ua/topic-summaries.json from lessons.txt. Run from the repository root.

Questions are named by `q:` or picked: the first ones whose explanation relies on the norms of the
summary, one per norm in turn. Questions with a note about an inexact key are left out.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).parent
CONTENT = HERE.parents[1] / "content" / "ua"
SOURCES = {"key": "ua:src:hsc-order-225", "moz": "ua:src:moz-441", "kupap": "ua:src:kuap", "ins": "ua:src:law-3720", "mtsbu": "ua:src:mtsbu-europrotocol"}
QUESTIONS = 5


def load(name):
    return json.loads((CONTENT / name).read_text(encoding="utf-8"))


def pair(text):
    parts = [part.strip() for part in text.split("||")]
    if len(parts) != 2 or re.search("[ыэъё]", parts[0].lower()) or re.search("[іїєґ]", parts[1].lower()):
        sys.exit(f"expected 'uk || ru': {text}")
    return {"uk": parts[0], "ru": parts[1]}


def main():
    norms = {(r["sourceId"], r["point"]): r for r in load("verified-norms.json")["references"]}
    noted = {n["questionId"] for n in load("question-notes.json")["notes"]}
    explanations = {e["questionId"]: e for e in load("question-explanations.json")["explanations"]}
    lessons = []

    def refs_of(text):
        source = "ua:src:pdr-1306"
        if text.startswith("#"):
            name, text = text[1:].split(" ", 1)
            source = SOURCES[name]
        out = []
        for point in text.split(";"):
            norm = norms.get((source, point.strip()))
            if not norm:
                sys.exit(f"no verified norm {source} {point}")
            out.append({"sourceId": source, "point": norm["point"], "edition": norm["edition"], "url": norm["url"]})
        return out

    for line in (HERE / "lessons.txt").read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#"):
            continue
        if line.startswith("@"):
            lessons.append({"topicId": f"ua:t:{line[1:].strip()}", "version": 1, "state": "published", "publishedAt": "2026-12-23",
                            "essence": None, "points": [], "traps": [], "questionIds": []})
            continue
        kind, text = line.split(":", 1)
        lesson = lessons[-1]
        if kind == "e":
            lesson["essence"] = pair(text)
        elif kind == "q":
            lesson["questionIds"] = [f"ua:q:{n}" for n in text.split()]
        else:
            uk, norm, ru = re.fullmatch(r"\s*(.+?) \[(.+)\] \|\| (.+)", text).groups()
            lesson["points" if kind == "p" else "traps"].append({"text": pair(f"{uk} || {ru}"), "references": refs_of(norm)})

    for lesson in lessons:
        slug = lesson["topicId"].split(":")[-1]
        if lesson["questionIds"]:
            continue
        questions = [q["id"] for q in load(f"questions/{slug}.json")["questions"] if q["id"] not in noted]
        by_norm = {}
        for id_ in questions:
            by_norm.setdefault(explanations[id_]["references"][0]["point"], []).append(id_)
        points = [r["point"] for item in lesson["points"] + lesson["traps"] for r in item["references"]]
        queues = [by_norm[p] for p in dict.fromkeys(points) if p in by_norm]
        picked = []
        while len(picked) < QUESTIONS and any(queues):
            for queue in queues:
                if queue and len(picked) < QUESTIONS:
                    picked.append(queue.pop(0))
        picked += [id_ for id_ in questions if id_ not in picked][: QUESTIONS - len(picked)]
        lesson["questionIds"] = picked
        print(slug, picked)
    (CONTENT / "topic-summaries.json").write_text(json.dumps(
        {"schemaVersion": 1, "jurisdictionId": "ua", "summaries": lessons}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(len(lessons), "summaries")


main()
