"""Build Urdu-medium SSC paper candidates from locally acquired original PDFs.

This produces review candidates in a separate directory. The live bank is not updated
by this script. Confirm subject, question boundaries, figures, and reading order before import.
"""
import argparse
import json
import re
from pathlib import Path

import pymupdf

from importlib.util import spec_from_file_location, module_from_spec
spec = spec_from_file_location("urdu_reader", Path(__file__).with_name("inspect-ssc-urdu.py"))
reader = module_from_spec(spec)
spec.loader.exec_module(reader)

QUESTION = re.compile(r"^(\d{1,2})\s*[۔.\-–]\s*(.*)$")
WRITTEN = re.compile(r"^(?:سوال\s*[۔.:]?\s*(\d{1,2})|\s*(\d{1,2})\s*سوال)\s*[۔.]?\s*(.*)$")
OPTION = re.compile(r"^([A-D])\s*[۔.]?\s*(.*)$")
RTL = re.compile(r"[\u0621-\u064a\u0671-\u06d3]")
CLEANUP = {" تینتین ": " تین ", " دو دو ": " دو ", " چارچار ": " چار ", " کوبیان ": " کو بیان ", " تھےجو ": " تھے جو ", " نمبرنمبر": " نمبر", "": "•"}


def clean(line):
    line = re.sub(r"\)([ A-Za-z0-9.+,%\-]+)\(", lambda m: " ("+m[1][::-1].strip()+") ", line)
    for bad, good in CLEANUP.items():
        line = line.replace(bad, good)
    return re.sub(r"\s+", " ", line).strip()


def read_paper(path, part, glyph_map=None, legacy=False):
    questions = []
    current = None
    slot = 0
    media_rows = []
    with pymupdf.open(path) as doc:
        for i, pg in enumerate(doc):
            if not i:
                continue
            for y, text in reader.logical_lines(pg, glyph_map, legacy):
                if text.count("_") > 10 or not text.strip():
                    continue
                if not RTL.search(text) and not re.search(r"[0-9A-Z]", text):
                    continue
                m = (QUESTION if part == 1 else WRITTEN).match(text)
                num = int(next(v for v in m.groups()[:-1] if v)) if m else 0
                if m and num == len(questions)+1:
                    slot = 0
                    current = {"n": num, "parts": [[] for _ in range(5 if part == 1 else 1)], "units": [], "page": i+1}
                    questions.append(current)
                    text = m.groups()[-1]
                    media_rows.append([i,y,current])
                elif current is None or m:
                    continue
                elif part == 1 and (choice := OPTION.match(text)) and ord(choice[1])-64 == slot+1:
                    slot += 1
                    text = choice[2]
                if current is not None and (RTL.search(text) or text.isdigit() or text.startswith(("•", ""))):
                    current["parts"][slot].append(clean(text))
            for im in pg.get_image_info():
                rect = pymupdf.Rect(im["bbox"])
                if rect.width < 42 or rect.height < 28:
                    continue
                preceding = [q for pi,y,q in media_rows if pi==i and y < rect.y0+2]
                if not preceding:
                    continue
                q = preceding[-1]
                q["needsFigureReview"] = True
    return questions


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("pdf_dir", type=Path)
    parser.add_argument("out_dir", type=Path)
    parser.add_argument("--glyphs", type=Path)
    args = parser.parse_args()
    mapping = json.loads(args.glyphs.read_text(encoding="utf8")) if args.glyphs else None
    args.out_dir.mkdir(parents=True, exist_ok=True)
    for src in sorted(Path("data/sscCore").glob("[ip]*.json")):
        ds = json.loads(src.read_text(encoding="utf8"))
        for paper in ds:
            if paper["lang"] != "Urdu" or not paper["part"]:
                continue
            pdf = args.pdf_dir / paper["url"].split("/")[-1]
            questions = read_paper(pdf, paper["part"], mapping, legacy=paper["year"] == 2018)
            if questions:
                (args.out_dir / (paper["id"]+".json")).write_text(json.dumps(questions, indent=2, ensure_ascii=False), encoding="utf8")
            print(paper["id"], len(questions), [q["n"] for q in questions if not all(q["parts"])], [q["n"] for q in questions if q.get("needsFigureReview")])


if __name__ == "__main__":
    main()
