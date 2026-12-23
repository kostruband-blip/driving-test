#!/usr/bin/env python3
"""Re-render every imported image crop from the original ticket PDFs and compare exact bytes."""
import argparse
import hashlib
import json
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools" / "ua-bank"))
import import_bank as ib  # noqa: E402


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pdf-dir", type=Path, default=ROOT / "reference" / "raw-pdfs")
    args = parser.parse_args()

    pdfs = sorted(args.pdf_dir.glob("POLOTNO*.pdf"), key=lambda path: path.name)
    if not pdfs:
        raise SystemExit(f"No POLOTNO*.pdf files in {args.pdf_dir}")
    elements, pages = ib.read_pages(pdfs)
    sections = ib.parse(elements)
    corrections = json.loads((ROOT / "tools/ua-bank/overrides.json").read_text(encoding="utf-8"))
    ib.apply_overrides(sections, corrections["overrides"])
    ib.apply_spelling(sections, corrections["spelling"])

    original_media = ib.MEDIA_DIR
    rendered_count = 0
    source_picture_count = 0
    with tempfile.TemporaryDirectory(prefix="gdt-image-rebuild-") as temp:
        ib.MEDIA_DIR = Path(temp)
        renderer = ib.Renderer(pages)
        try:
            for section in sections:
                if section["id"] not in ib.TOPIC_OF:
                    continue
                for question in section["questions"]:
                    ib.drop_bullet_images(question)
                    regions = ib.picture_regions(question)
                    if regions:
                        source_picture_count += 1
                    for region in regions:
                        generated = renderer.render(*region)
                        rendered_path = Path(temp) / Path(generated["src"]).name
                        expected_path = original_media / Path(generated["src"]).name
                        if not expected_path.is_file():
                            raise SystemExit(f"Missing imported media file: {expected_path}")
                        generated_bytes = rendered_path.read_bytes()
                        expected_bytes = expected_path.read_bytes()
                        if generated_bytes != expected_bytes:
                            raise SystemExit(f"Rendered crop differs from imported media: section {section['id']}#{question['number']} -> {expected_path.name}")
                        rendered_count += 1
        finally:
            ib.MEDIA_DIR = original_media

    manifest = json.loads((ROOT / "tools/ua-bank/manifest.json").read_text(encoding="utf-8"))
    expected_count = manifest["questionsWithPictures"]
    if source_picture_count != expected_count:
        raise SystemExit(f"Expected {expected_count} image questions, found {source_picture_count}")
    print(f"Verified {rendered_count} source-derived WebP crops across {source_picture_count} image questions; byte-for-byte matches.")


if __name__ == "__main__":
    main()
