"""Extract the AKU-EB HSSC Mathematics syllabus and preserve printed formulas."""
import json
from pathlib import Path
import re

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public/materials/hssc/mathematics"
PDF = PUBLIC / "mathematics-hssc-syllabus-2025.pdf"
OUTPUT = ROOT / "data/mathematics/hssc_syllabus_2025.json"
CODE = re.compile(r"\d+\.\d+\.\d+")
MARK = re.compile(r"\*|A|An|E|C|FA\d*")
SYMBOL = re.compile(r"[\ue000-\uf8ff\ufffd]")
WRAPPED_HEADINGS = {
    18: (6, "Mathematical Induction and Binomial Theorem"),
    23: (9, "Trigonometric Functions and their Graphs"),
    38: (15, "Higher Order Derivatives and their Applications"),
    43: (18, "Numerical Solution of Nonlinear Equations"),
}


def compact(text):
    return " ".join(text.split())


def extract_grade(pdf, start, end, assessment):
    units = []
    for page_number in range(start, end + 1):
        page = pdf[page_number - 1]
        words = page.get_text("words")
        codes = sorted(
            (w for w in words if 290 < w[0] < 345 and CODE.fullmatch(w[4])),
            key=lambda w: w[1],
        )
        marks = [w for w in words if w[0] > 665 and w[1] > 90 and MARK.fullmatch(w[4])]
        table = page.find_tables().tables[0]
        if page_number in WRAPPED_HEADINGS:
            number, title = WRAPPED_HEADINGS[page_number]
            units.append(dict(unitNumber=number, name=title, subtopics=[]))
        for row, cells in zip(table.rows, table.extract(), strict=True):
            label = compact(cells[0] or "")
            heading = re.fullmatch(r"(\d+)\. (.+)", label)
            if heading:
                units.append(dict(unitNumber=int(heading[1]), name=heading[2], subtopics=[]))
            topic = re.fullmatch(r"(\d+\.\d+) (.+)", label)
            if topic:
                if topic[1] == "4.1":
                    label = "4.1 Evaluation of ∑n, ∑n² and ∑n³"
                if topic[1] == "13.3":
                    label = "13.3 Graph of Functions"
                units[-1]["subtopics"].append(dict(subtopicNumber=topic[1], name=label, slos=[]))
        # The outcomes are in fixed columns. Text on continuation pages belongs
        # to the same subtopic, even when the subtopic label isn't printed again.
        for index, word in enumerate(codes):
            code = word[4]
            topic_number = code.rsplit(".", 1)[0]
            topic = next(t for unit in units for t in unit["subtopics"] if t["subtopicNumber"] == topic_number)
            edges = next(row.bbox for row in table.rows if row.bbox[1] <= (word[1] + word[3]) / 2 < row.bbox[3])
            next_y = codes[index + 1][1] if index + 1 < len(codes) else edges[3]
            # Formulae sometimes begin above the baseline (fractions, exponents).
            top = max(edges[1] + .35, word[1] - .35)
            bottom = min(edges[3] - .35, next_y - .35)
            rect = pymupdf.Rect(343, top, 664, bottom)
            text = page.get_textbox(rect)
            matched = [m for m in marks if abs(m[1] - word[1]) < 8]
            assert len(matched) == 1, (page_number, code)
            mark = matched[0]
            level = ("R" if mark[0] < 705 else "U" if mark[0] < 750 else "A") if mark[4] == "*" else mark[4].rstrip("0123456789")
            # Legacy Symbol fonts and stacked glyphs do not extract as valid math.
            spans = [s for b in page.get_text("dict", clip=rect)["blocks"] for l in b.get("lines", []) for s in l["spans"]]
            formula = SYMBOL.search(text) or any(s["flags"] & 1 or "Math" in s["font"] or "Symbol" in s["font"] for s in spans)
            lines = [compact(line) for line in text.splitlines() if line.strip()]
            description = "\n".join(lines)
            assert description, (page_number, code)
            outcome = dict(code=code, description=description, cognitiveLevel=level, sourcePage=page_number)
            if formula:
                # Include printable math at its original scale and retain the source page link.
                folder = PUBLIC / "syllabus-rows"
                folder.mkdir(exist_ok=True)
                first_line_top = min(
                    (s["bbox"][1] for s in spans if s["bbox"][1] < top and s["bbox"][3] > top + 7),
                    default=top,
                )
                image_rect = pymupdf.Rect(rect.x0, min(top, first_line_top - .25), rect.x1, rect.y1)
                page.get_pixmap(matrix=pymupdf.Matrix(2.5, 2.5), clip=image_rect).save(folder / f"{code}.png")
                outcome["sourceImage"] = f"/materials/hssc/mathematics/syllabus-rows/{code}.png"
                # Use the natural-language lead-in for search and accessible fallback.
                lead = re.match(r"^[A-Za-z][A-Za-z ,;’'-]+", lines[0])
                outcome["description"] = lead[0].strip() if lead else topic["name"]
            topic["slos"].append(outcome)
    return dict(units=units, assessmentPage=assessment)


if __name__ == "__main__":
    with pymupdf.open(PDF) as pdf:
        result = {
            11: extract_grade(pdf, 10, 27, 51),
            12: extract_grade(pdf, 28, 50, 52),
        }
    assert [u["unitNumber"] for g in result.values() for u in g["units"]] == list(range(1, 24))
    for grade, data in result.items():
        outcomes = [s for u in data["units"] for t in u["subtopics"] for s in t["slos"]]
        assert len(outcomes) == len({s["code"] for s in outcomes})
        print(grade, len(data["units"]), len(outcomes), sum("sourceImage" in s for s in outcomes))
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
