"""Extract logical RTL text from ligature clusters in AKU-EB Nastaleeq PDFs."""
import argparse
import json
from pathlib import Path
import re
import unicodedata

import pymupdf


def logical_lines(page, glyph_map=None, legacy=False):
    rows = []
    glyph_map = glyph_map or {}
    positions = set()
    for span in page.get_texttrace():
        if abs(span["dir"][1]) > 0.02 or span.get("opacity", 1) < 0.5:
            continue
        chars = []
        for code, glyph, (x, y), rect in span["chars"]:
            char = chr(code)
            if glyph < 0 and chars:
                chars[-1][2] += char
            else:
                chars.append([x, rect[2], char, y, glyph])
        family = re.sub(r"[^a-z]", "", span["font"].lower())
        for x, right, char, y, glyph in chars:
            if legacy and family in glyph_map:
                char = glyph_map[family].get(str(glyph), "\ufffd")
            pos = (round(x, 1), round(y, 1), char)
            if pos in positions:
                continue
            positions.add(pos)
            if not 69 < y < page.rect.height - 51:
                continue
            row = next((r for r in rows if abs(r[0] - y) <= 3), None)
            if row is None:
                row = [y, []]
                rows.append(row)
            row[1].append((x, right, char))
    for y, chars in sorted(rows):
        chars.sort(reverse=True, key=lambda c: c[0])
        if not chars:
            continue
        runs = []
        for x, right, char in chars:
            if not char.strip():
                if not runs or runs[-1] != " ":
                    runs.append(" ")
            elif char.isascii() and char.isdigit():
                if runs and runs[-1].isdigit():
                    runs[-1] = char + runs[-1]
                else:
                    runs.append(char)
            else:
                runs.append(char)
        text = unicodedata.normalize("NFKC", "".join(runs)).strip()
        if text:
            yield y, text


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("pdf")
    parser.add_argument("--page", type=int, default=2)
    parser.add_argument("--glyphs", type=Path)
    parser.add_argument("--legacy", action="store_true")
    args = parser.parse_args()
    mapping = json.loads(args.glyphs.read_text(encoding="utf8")) if args.glyphs else None
    with pymupdf.open(args.pdf) as doc:
        for y, text in logical_lines(doc[args.page - 1], mapping, args.legacy):
            print(f"{y:6.1f} {text}")


if __name__ == "__main__":
    main()
