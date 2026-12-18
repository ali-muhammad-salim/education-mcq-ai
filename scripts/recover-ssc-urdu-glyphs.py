"""Recover the character sequences for embedded Nastaleeq glyphs.

Use text traces from papers with valid Unicode mappings to decode legacy
PDFs that retain glyph indices but omit reliable Unicode mapping.
"""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
import re
import unicodedata

import pymupdf


def glyph_family(name):
    return re.sub(r"[^a-z]", "", name.lower())


def clusters(span):
    groups = []
    for code, glyph, (x, y), _ in span["chars"]:
        char = chr(code)
        if glyph < 0 and groups:
            groups[-1][3] += char
        else:
            groups.append([glyph, x, y, char])
    return groups


def build_dictionary(pdf_paths):
    candidates = defaultdict(Counter)
    seen = defaultdict(set)
    for path in pdf_paths:
        with pymupdf.open(path) as doc:
            for pg in doc:
                for span in pg.get_texttrace():
                    family = glyph_family(span["font"])
                    if family not in {"jameelnoorinastaleeq", "noorehira"}:
                        continue
                    groups = clusters(span)
                    reliable = any(re.search(r"[\u0621-\u06d3]", item[3]) for item in groups)
                    if not reliable:
                        continue
                    for glyph, x, y, text in groups:
                        if glyph >= 0 and "\ufffd" not in text:
                            normalized = unicodedata.normalize("NFKC", text)
                            if normalized.isspace() or all(char.isascii() or '\u0600' <= char <= '\u06ff' for char in normalized):
                                key = family, glyph
                                rounded = path, pg.number, round(x, 1), round(y, 1)
                                if rounded in seen[key]:
                                    continue
                                seen[key].add(rounded)
                                candidates[key][normalized] += 1
    mapping = defaultdict(dict)
    for (family, glyph), counter in candidates.items():
        best, count = counter.most_common(1)[0]
        if count * 2 > sum(counter.values()):
            mapping[family][glyph] = best
    nastaleeq = mapping["jameelnoorinastaleeq"]
    # Verify these positions against the embedded Jameel Noori Nastaleeq font
    # and the printed digits and option labels in the 2018 papers.
    nastaleeq[3] = " "
    nastaleeq[296] = " "
    for digit in range(10):
        nastaleeq[19 + digit] = str(digit)
    for index, letter in enumerate("ABCD", start=36):
        nastaleeq[index] = letter
    return mapping


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("pdf_dir", type=Path)
    parser.add_argument("mapping", type=Path)
    args = parser.parse_args()
    paths = sorted(args.pdf_dir.glob("*Urdu*.pdf"))
    mapping = build_dictionary(paths)
    args.mapping.write_text(json.dumps(mapping, ensure_ascii=False), encoding="utf8")
    print({family: len(glyphs) for family, glyphs in mapping.items()})


if __name__ == "__main__":
    main()
