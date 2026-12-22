#!/usr/bin/env python3
"""Render source PDF pages containing selected UA bank questions for audit comparison."""
import argparse
import os
import pickle
import sys
from pathlib import Path

import pypdfium2 as pdfium

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools" / "ua-bank"))
import import_bank as ib  # noqa: E402

CACHE = Path(os.environ.get("AUDIT_PAGE_CACHE", "/tmp/gdt-audit-pages.pkl"))
OUTPUT = Path(os.environ.get("AUDIT_PAGE_OUTPUT", "/tmp/gdt-audit-pages"))


def index(pdf_dir: Path):
    if CACHE.exists():
        return pickle.loads(CACHE.read_bytes())
    files = sorted(pdf_dir.glob("POLOTNO*.pdf"), key=lambda p: p.name)
    if not files:
        raise SystemExit(f"No POLOTNO*.pdf source files in {pdf_dir}")
    elements, pages = ib.read_pages(files)
    sections = ib.parse(elements)
    by_question = {}
    for section in sections:
        for question in section["questions"]:
            by_question[f"{section['id']}#{question['number']}"] = sorted(
                {question["page"]}
                | {page for page, _ in question["lines"]}
                | {image["page"] for image in question["images"]}
            )
    result = ([(str(path), page_index) for path, page_index in pages], by_question)
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    CACHE.write_bytes(pickle.dumps(result))
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("questions", nargs="+", help="question IDs such as 8.1#53")
    parser.add_argument("--pdf-dir", type=Path, default=ROOT / "reference" / "raw-pdfs")
    args = parser.parse_args()
    pages, by_question = index(args.pdf_dir)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for question_id in args.questions:
        if question_id not in by_question:
            raise SystemExit(f"Unknown question ID: {question_id}")
        for page_number in by_question[question_id]:
            pdf_path, index_in_pdf = pages[page_number - 1]
            page = pdfium.PdfDocument(pdf_path)[index_in_pdf]
            rendered = OUTPUT / f"page-{page_number:03d}.jpg"
            page.render(scale=1.4).to_pil().convert("RGB").save(rendered, quality=88)
            print(question_id, "page", page_number, rendered)
