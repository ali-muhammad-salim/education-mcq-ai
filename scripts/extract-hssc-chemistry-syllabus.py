"""Extract the learning outcomes in AKU-EB's 2025 HSSC Chemistry syllabus."""
import json
from pathlib import Path
import re

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / 'public/materials/hssc/chemistry'
SOURCE = FOLDER / 'chemistry-hssc-syllabus-2025.pdf'
DATA = ROOT / 'data/chemistry/hssc_syllabus_2025.json'
NUMBER = re.compile(r'\d+\.\d+\.\d+')
HEADING = re.compile(r'\d+\.(?:\d+)?')
LEVEL = re.compile(r'\*|FA\d*|A|An|E|C')
SYMBOL = re.compile(r'[\ue000-\uf8ff\ufffd]')
# A few cells have a vertically offset cognitive level or line of text.
MARK_OFFSETS = {'3.2.4': 14, '4.3.2': 14}


def extract(pdf, start, stop, practical_page, assessment_page):
    units = []
    for page_number in range(start, stop + 1):
        page = pdf[page_number - 1]
        words = page.get_text('words')
        headings = sorted([w for w in words if 60 < w[0] < 115 and HEADING.fullmatch(w[4])], key=lambda w: w[1])
        codes = sorted([w for w in words if 294 < w[0] < 325 and NUMBER.fullmatch(w[4])], key=lambda w: w[1])
        marks = [w for w in words if w[0] > 645 and LEVEL.fullmatch(w[4])]
        for heading in headings:
            top = heading[1]
            next_heading = next((word[1] for word in headings if word[1] > top + 2), 560)
            title = ' '.join(page.get_textbox(pymupdf.Rect(heading[2] + .2, top - .4, 289, min(next_heading - .4, top + 51))).split())
            if heading[4].endswith('.'):
                units.append({'unitNumber': int(heading[4][:-1]), 'name': title, 'subtopics': []})
            else:
                units[-1]['subtopics'].append({'subtopicNumber': heading[4], 'name': f'{heading[4]} {title}', 'slos': []})
        bottom_lines = sorted(d['rect'].y0 for d in page.get_drawings() if d['rect'].height < 2 and d['rect'].width > 540)
        for index, word in enumerate(codes):
            code = word[4]
            topic_code = code.rsplit('.', 1)[0]
            topic = next(t for unit in units for t in unit['subtopics'] if t['subtopicNumber'] == topic_code)
            near = word[1] + MARK_OFFSETS.get(code, 0)
            candidates = [mark for mark in marks if abs(mark[1] - near) < 8]
            assert len(candidates) == 1, (page_number, code, near, candidates)
            mark = candidates[0]
            level = ('R' if mark[0] < 693 else 'U') if mark[4] == '*' else mark[4].rstrip('0123456789')
            top = word[1] - .35
            ceiling = codes[index + 1][1] if index + 1 < len(codes) else next((y for y in reversed(bottom_lines) if y > top + 12), 541)
            region = pymupdf.Rect(340, top, 657, ceiling - .35)
            text = page.get_textbox(region)
            spans = [s for block in page.get_text('dict', clip=region)['blocks'] for line in block.get('lines', []) for s in line['spans']]
            formatted = bool(SYMBOL.search(text) or any(s['flags'] & 1 or 'Symbol' in s['font'] for s in spans))
            body = '\n'.join(' '.join(l.split()) for l in text.splitlines() if l.strip())
            assert body, (page_number, code)
            outcome = {'code': code, 'description': body, 'cognitiveLevel': level, 'sourcePage': page_number}
            if formatted:
                within = min((s['bbox'][1] for s in spans if s['bbox'][1] < top and s['bbox'][3] > top + 7), default=top)
                picture = pymupdf.Rect(region.x0, min(top, within - .3), region.x1, region.y1)
                image = FOLDER / 'syllabus-rows' / (code + '.png')
                image.parent.mkdir(exist_ok=True, parents=True)
                page.get_pixmap(matrix=pymupdf.Matrix(2.5, 2.5), clip=picture).save(image)
                outcome['sourceImage'] = f'/materials/hssc/chemistry/syllabus-rows/{code}.png'
                description = re.match(r"^[A-Za-z][A-Za-z ,;’'-]+", body)
                outcome['description'] = description[0].strip() if description else topic['name']
            topic['slos'].append(outcome)
    return {'units': units, 'practicalPage': practical_page, 'assessmentPage': assessment_page}


if __name__ == '__main__':
    with pymupdf.open(SOURCE) as pdf:
        results = {11: extract(pdf, 10, 30, 59, 64), 12: extract(pdf, 31, 57, 61, 65)}
    assert [u['unitNumber'] for grade in results.values() for u in grade['units']] == list(range(1, 23))
    for grade, contents in results.items():
        outcomes = [s for unit in contents['units'] for topic in unit['subtopics'] for s in topic['slos']]
        assert len(outcomes) == len({s['code'] for s in outcomes})
        print(grade, len(contents['units']), len(outcomes))
    DATA.write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
