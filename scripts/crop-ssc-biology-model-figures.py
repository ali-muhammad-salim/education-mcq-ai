"""Render the individually reviewed figure regions from the Biology model PDFs."""
import json
from pathlib import Path

import pymupdf

root = Path(__file__).resolve().parents[1]
materials = root / 'public/materials/ssc/biology'
written = json.loads((root / 'data/biology/ssc_model_written.json').read_text(encoding='utf-8'))
mcqs = json.loads((root / 'data/biology/ssc_model_mcq_crops.json').read_text(encoding='utf-8'))
# The printed graph/diagram grids use a separate image for each option.
option_regions = {
    ('IX', '16'): [(91, 283, 324, 474), (342, 283, 562, 474), (79, 518, 321, 713), (338, 518, 562, 713)],
    ('IX', '22'): [(94, 145, 319, 311), (333, 145, 558, 311), (94, 367, 320, 534), (333, 367, 558, 534)],
    ('X', '11'): [(106, 340, 326, 459), (335, 340, 551, 459), (106, 488, 326, 619), (335, 488, 551, 619)],
    ('X', '29'): [(94, 313, 250, 460), (299, 314, 468, 463), (94, 494, 254, 640), (297, 492, 467, 639)],
}
stimulus_regions = {
    ('IX', '16'): (115, 113, 330, 212),
    ('X', '29'): (71, 113, 504, 262),
}

def save_region(source, box, filename):
    region = pymupdf.Rect(box)
    assert source.rect.contains(region), filename
    source.get_pixmap(matrix=pymupdf.Matrix(2, 2), clip=region).save(materials / filename)

for grade, questions in written.items():
    written_crops = {row[0]: [row[1], *row[6]] for row in questions if len(row) == 7}
    for part, crops in [('i', mcqs[grade]), ('ii', written_crops)]:
        stem = f'biology-model-paper-{grade.lower()}-paper-{part}'
        with pymupdf.open(materials / f'{stem}.pdf') as paper:
            for number, (page, *coordinates) in crops.items():
                source = paper[page - 1]
                panels = option_regions.get((grade, number)) if part == 'i' else None
                if panels is None:
                    save_region(source, coordinates, f'{stem}-q{number}.png')
                    continue
                for letter, box in zip('abcd', panels):
                    save_region(source, box, f'{stem}-q{number}-{letter}.png')
                stimulus = stimulus_regions.get((grade, number))
                if stimulus:
                    save_region(source, stimulus, f'{stem}-q{number}.png')
