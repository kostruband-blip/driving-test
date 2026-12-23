#!/usr/bin/env python3
"""Turns the official HSC MIA exam ticket PDFs into the site's question files.

    python tools/ua-bank/import_bank.py /path/to/folder-with-pdfs

Reads the ticket PDFs (with a text layer), the transcribed answer key
(answers.json) and the explicit corrections (overrides.json). Writes
content/ua/questions/*.json, public/media/ua/q/*.webp and manifest.json.
Anything that does not add up stops the import.
"""

import argparse
import hashlib
import io
import json
import re
import sys
from pathlib import Path

import pdfplumber
import pypdfium2 as pdfium

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
QUESTIONS_DIR = ROOT / "content/ua/questions"
MEDIA_DIR = ROOT / "public/media/ua/q"

SOURCE_ID = "ua:src:hsc-order-225"
MAX_WIDTH_PX = 800
WEBP_QUALITY = 80

# Sections in document order. 8 and 16 exist only as 8.1/8.2 and 16.1/16.2.
SECTION_IDS = [
    part
    for n in range(1, 64)
    for part in ([f"{n}.1", f"{n}.2"] if n in (8, 16) else [str(n)])
]

# The sections of category B (1-39 are common, 44-47 are for B1 and B) and their topics.
TOPIC_OF = {
    **{str(n): f"pdr-{n}" for n in range(1, 35) if n not in (8, 16)},
    "8.1": "pdr-8",
    "8.2": "pdr-8",
    "16.1": "pdr-16",
    "16.2": "pdr-16",
    "35": "safety",
    "36": "law",
    "37": "first-aid",
    "38": "ethics",
    "39": "europrotocol",
    "44": "category-b",
    "45": "vehicle",
    "46": "law",
    "47": "safety",
}

QUESTION_START = re.compile(r"^(\d{1,3})\s*\.\s*(.*)$")
OPTION_START = re.compile(r"^(\d)\s*([).])\s*(.*)$")
CAPTION = re.compile(r"[\dА-ЯІЇЄ .,()\-–]{1,40}")


def fail(message):
    sys.exit(f"import_bank: {message}")


def is_upper_case(text):
    letters = re.findall(r"[^\W\d_]", text)
    return bool(letters) and sum(c.isupper() for c in letters) / len(letters) > 0.9


def join_lines(lines):
    """Joins wrapped lines and words split at their hyphen ("дорожньо- транспортній")."""
    text = re.sub(r"\s+", " ", " ".join(lines)).strip()
    text = re.sub(r"(?<=[^\W\d_]) (?=[?!,;:])", "", text)
    # "авто- та мототранспорт" keeps its space; everything else is one word.
    return re.sub(r"(?<=[^\W\d_])- (?!(?:та|і|й|або|чи) )(?=[^\W\d_])", "-", text)


def read_pages(files):
    """Text lines and images of all files, in reading order, with global page numbers."""
    elements, pages = [], []
    for path in files:
        with pdfplumber.open(path) as pdf:
            for index, page in enumerate(pdf.pages):
                pages.append((path, index))
                number = len(pages)
                items = []
                # Running page numbers overlap the first line of some pages ("6автомобіля").
                body = page.filter(lambda c: not (c.get("tag") == "Artifact" and "Calibri" in c.get("fontname", "")))
                for line in body.extract_text_lines(layout=False):
                    text = line["text"].strip()
                    if not text:
                        continue
                    box = (line["x0"], line["top"], line["x1"], line["bottom"])
                    items.append((round(line["top"]), line["x0"], number, "text", text, box))
                for image in page.images:
                    box = (image["x0"], image["top"], image["x1"], image["bottom"])
                    pixels = image.get("srcsize", (0, 0))[0]
                    items.append((round(image["top"]), image["x0"], number, "image", pixels, box))
                elements += sorted(items, key=lambda item: item[:2])
                page.flush_cache()
    return elements, pages


def parse(elements):
    """Splits the reading flow into sections, questions, options and pictures."""
    sections, question, next_section = [], None, 0
    for _, _, page, kind, data, box in elements:
        if kind == "image":
            if question is None:
                fail(f"page {page}: a picture outside any question")
            if question["options"]:
                fail(f"page {page}: a picture after the options")
            question["images"].append({"page": page, "box": box, "pixels": data})
            continue

        text = data
        if next_section < len(SECTION_IDS):
            expected = re.escape(SECTION_IDS[next_section])
            heading = re.match(rf"^{expected}\s*\.?\s+(.*)$", text) or re.match(rf"^{expected}\s*\.\s*(.*)$", text)
            if heading and is_upper_case(heading[1]):
                sections.append({"id": SECTION_IDS[next_section], "title": [heading[1]], "questions": []})
                next_section += 1
                question = None
                continue
        if not sections:
            continue
        section = sections[-1]
        if not section["questions"] and is_upper_case(text) and not text[0].isdigit():
            section["title"].append(text)
            continue

        number = len(section["questions"]) + 1
        start = QUESTION_START.match(text)
        if start and int(start[1]) == number:
            question = {"number": number, "text": [start[2]], "options": [], "images": [], "captions": [], "lines": [], "page": page}
            section["questions"].append(question)
            continue
        if question is None:
            fail(f"page {page}: text outside any question: {text!r}")

        option = OPTION_START.match(text)
        if option and int(option[1]) == len(question["options"]) + 1:
            # "1)" is the usual marker; a few questions use "1." instead.
            dotted = option[2] == "."
            if not dotted or not question["options"] or question["dotted"]:
                question.setdefault("dotted", dotted)
                question["options"].append([option[3]])
                question["lines"].append((page, box))
                continue

        # Labels printed right under a picture ("5.34  5.53") belong to the picture.
        under_picture = any(
            i["page"] == page and box[1] < i["box"][3] + 30 and box[3] > i["box"][1] + 2 for i in question["images"]
        )
        if under_picture and not question["options"] and CAPTION.fullmatch(text):
            question["captions"].append((page, box))
            continue
        (question["options"][-1] if question["options"] else question["text"]).append(text)
        question["lines"].append((page, box))

    for section in sections:
        section["title"] = join_lines(section["title"])
        for question in section["questions"]:
            question["text"] = join_lines(question["text"])
            question["options"] = [join_lines(option) for option in question["options"]]
    return sections


def apply_spelling(sections, spelling):
    """Fixes words the source file itself has glued together. Every entry must be used."""
    for wrong, right in spelling:
        used = 0
        for section in sections:
            for question in section["questions"]:
                used += question["text"].count(wrong) + sum(o.count(wrong) for o in question["options"])
                question["text"] = question["text"].replace(wrong, right)
                question["options"] = [o.replace(wrong, right) for o in question["options"]]
        if not used:
            fail(f"spelling fix {wrong!r} matches nothing")


def apply_overrides(sections, overrides):
    """Corrections are exact: they apply only to the text they were written for."""
    by_ref = {f"{s['id']}#{q['number']}": q for s in sections for q in s["questions"]}
    for override in overrides:
        question = by_ref.get(override["ref"]) or fail(f"override for unknown question {override['ref']}")
        found = {"text": question["text"], "options": question["options"]}
        if found != override["expect"]:
            fail(f"override {override['ref']} no longer matches the source:\n{json.dumps(found, ensure_ascii=False)}")
        question.update(override["replace"])


def drop_bullet_images(question):
    """Some option numbers are tiny pictures of digits; they are not illustrations."""

    def inside(a, b):
        return a[0] >= b[0] and a[1] >= b[1] and a[2] <= b[2] and a[3] <= b[3]

    kept, dropped = [], 0
    for image in question["images"]:
        x0, top, x1, bottom = image["box"]
        alone = not any(other is not image and inside(image["box"], other["box"]) for other in question["images"])
        if x1 - x0 < 12 and bottom - top < 14 and alone:
            dropped += 1
        else:
            kept.append(image)
    question["images"] = kept
    return dropped


def picture_regions(question):
    """One region per page: side by side pictures and their labels keep the printed layout."""
    regions = []
    for page in sorted({image["page"] for image in question["images"]}):
        images = [i for i in question["images"] if i["page"] == page]
        boxes = [i["box"] for i in images] + [box for p, box in question["captions"] if p == page]
        union = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
        # Text of the question must never be swallowed by a picture region.
        swallowed = any(
            p == page and union[0] < (b[0] + b[2]) / 2 < union[2] and union[1] < (b[1] + b[3]) / 2 < union[3]
            for p, b in question["lines"]
        )
        density = max(i["pixels"] / (i["box"][2] - i["box"][0]) for i in images)
        if swallowed:
            fail(f"page {page}: text lies inside the pictures of a question")
        regions.append((page, union, density))
    return regions


class Renderer:
    def __init__(self, pages):
        self.pages = pages
        self.documents = {}

    def render(self, number, box, density):
        path, index = self.pages[number - 1]
        document = self.documents.setdefault(path, pdfium.PdfDocument(path))
        page = document[index]
        width, height = page.get_size()
        x0, top, x1, bottom = box
        x0, top = max(x0, 0), max(top, 0)
        x1, bottom = min(x1, width), min(bottom, height)
        scale = min(density, MAX_WIDTH_PX / (x1 - x0))
        bitmap = page.render(scale=scale, crop=(x0, height - bottom, width - x1, top))
        image = bitmap.to_pil().convert("RGB")
        buffer = io.BytesIO()
        image.save(buffer, "WEBP", quality=WEBP_QUALITY, method=6)
        data = buffer.getvalue()
        name = f"{hashlib.sha256(data).hexdigest()[:16]}.webp"
        (MEDIA_DIR / name).write_bytes(data)
        return {"src": f"media/ua/q/{name}", "width": image.width, "height": image.height}


def write_topic(slug, questions):
    head = {"jurisdictionId": "ua", "categoryId": "ua:B", "topicId": f"ua:t:{slug}", "sourceId": SOURCE_ID}
    lines = ",\n".join(f"  {json.dumps(q, ensure_ascii=False, separators=(',', ':'))}" for q in questions)
    body = json.dumps(head, ensure_ascii=False, indent=2)[:-2]
    (QUESTIONS_DIR / f"{slug}.json").write_text(f'{body},\n  "questions": [\n{lines}\n  ]\n}}\n', encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("pdf_dir", type=Path, help="folder with the POLOTNO ticket PDFs")
    args = parser.parse_args()

    files = sorted(args.pdf_dir.glob("POLOTNO*.pdf"), key=lambda p: p.name)
    if not files:
        fail(f"no POLOTNO*.pdf files in {args.pdf_dir}")
    answers = json.loads((HERE / "answers.json").read_text(encoding="utf-8"))["answers"]
    corrections = json.loads((HERE / "overrides.json").read_text(encoding="utf-8"))
    overrides = corrections["overrides"]

    elements, pages = read_pages(files)
    sections = parse(elements)
    if [s["id"] for s in sections] != SECTION_IDS:
        fail(f"expected {len(SECTION_IDS)} sections, found {[s['id'] for s in sections]}")
    apply_overrides(sections, overrides)
    apply_spelling(sections, corrections["spelling"])

    QUESTIONS_DIR.mkdir(parents=True, exist_ok=True)
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    for stale in [*QUESTIONS_DIR.glob("*.json"), *MEDIA_DIR.glob("*.webp")]:
        stale.unlink()

    renderer = Renderer(pages)
    topics, bullets = {}, 0
    for section in sections:
        if section["id"] not in TOPIC_OF:
            continue
        key = answers.get(section["id"], "")
        if len(key) != len(section["questions"]):
            fail(f"section {section['id']}: {len(section['questions'])} questions but {len(key)} answers")
        for question, answer in zip(section["questions"], map(int, key)):
            ref = f"{section['id']}#{question['number']} (page {question['page']})"
            if not 2 <= len(question["options"]) <= 5 or not all(question["options"]) or not question["text"]:
                fail(f"{ref}: needs a text and 2-5 options")
            if not 1 <= answer <= len(question["options"]):
                fail(f"{ref}: answer {answer} of {len(question['options'])} options")
            bullets += drop_bullet_images(question)
            entry = {
                "id": f"ua:q:{section['id']}-{question['number']}",
                "section": section["id"],
                "number": question["number"],
                "text": question["text"],
                "images": [renderer.render(*region) for region in picture_regions(question)],
                "options": question["options"],
                "answer": answer,
            }
            topics.setdefault(TOPIC_OF[section["id"]], []).append(entry)

    for slug, questions in topics.items():
        write_topic(slug, questions)

    pictures = list(MEDIA_DIR.glob("*.webp"))
    pages_per_file = {}
    for page_path, _ in pages:
        pages_per_file[page_path] = pages_per_file.get(page_path, 0) + 1
    first_global_page = {}
    next_global_page = 1
    for source_path in files:
        first_global_page[source_path] = next_global_page
        next_global_page += pages_per_file[source_path]
    manifest = {
        "note": "Written by import_bank.py. Input files, counts and corrections of the last import.",
        "sourceId": SOURCE_ID,
        "files": [{"name": p.name, "sha256": hashlib.sha256(p.read_bytes()).hexdigest(), "pageCount": pages_per_file[p], "firstGlobalPage": first_global_page[p]} for p in files],
        "questions": sum(len(q) for q in topics.values()),
        "questionsWithPictures": sum(1 for q in (x for t in topics.values() for x in t) if q["images"]),
        "pictureFiles": len(pictures),
        "pictureBytes": sum(p.stat().st_size for p in pictures),
        "mediaFiles": [{"name": p.name, "sha256": hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted(pictures)],
        "sections": {s["id"]: len(s["questions"]) for s in sections if s["id"] in TOPIC_OF},
        "excludedSections": {s["id"]: len(s["questions"]) for s in sections if s["id"] not in TOPIC_OF},
        "corrections": [f"{o['ref']}: {o['reason']}" for o in overrides],
        "spellingFixes": len(corrections["spelling"]),
        "droppedBulletPictures": bullets,
    }
    (HERE / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    summary = {k: manifest[k] for k in ("questions", "questionsWithPictures", "pictureFiles", "pictureBytes")}
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == "__main__":
    main()
