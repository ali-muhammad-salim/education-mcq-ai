"""Transcribe Chemistry question regions and export only figures and graphical choices."""
from pathlib import Path
import json
import re
from collections import Counter

import pymupdf as fitz


ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
DATA = ROOT / 'data/chemistry'
SOURCES = json.loads((DATA / 'hssc_exam_papers.json').read_text(encoding='utf8'))
OVERRIDES = DATA / 'hssc_transcription_overrides.json'
SUP = str.maketrans('0123456789+-−–()', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁻⁽⁾')
SUB = str.maketrans('0123456789+-−–()', '₀₁₂₃₄₅₆₇₈₉₊₋₋₋₍₎')
SYMBOLS = dict(zip('', '+−→─⇌×÷=<>°Δπσλαβγδμνκ≈≤≥≠·•←'))
SYMBOLS.update({'\uf0ba': '≡', '\uf0ce': '∈'})
FOOTER = re.compile(r'^(?:Page \d+ of \d+|PLEASE TURN OVER|END OF PAPER|[HS]\d{4}-\d{7}|Chemistry Model Paper|DO NOT WRITE|SPACE FOR ROUGH WORK)', re.I)
QUESTION = re.compile(r'^(\d{1,2})\.$')
OPTION = re.compile(r'^[A-D]\.?$')


def cleaned(text):
    s = ''.join(SYMBOLS.get(c, c) for c in text).replace('\u00ad', '')
    return re.sub(r'[ \t]+', ' ', s)


def spans(page):
    output = []
    for b in page.get_text('dict', flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES)['blocks']:
        for line in b.get('lines', []):
            if line['dir'] != (1, 0):
                continue
            for span in line['spans']:
                if span['text'].strip() and not re.fullmatch(r'[_\s]+', span['text']):
                    output.append(span)
    return output


def in_box(span, box):
    x, y = span['origin']
    return box.x0 - 0.4 <= x < box.x1 and box.y0 <= y < box.y1


def lines(spans, box, normal_size):
    rows = {}
    small = []
    for s in sorted((s for s in spans if in_box(s, box)), key=lambda s: s['origin'][1]):
        x, y = s['origin']
        if s['size'] < normal_size * .81:
            small.append(s)
            continue
        row = next((key for key in reversed(rows) if abs(y-key) <= 2.1), None)
        rows.setdefault(y if row is None else row, []).append(s)
    for s in small:
        x, y = s['origin']
        near = [key for key in rows if abs(y-key) <= 7 and any(
            a['bbox'][0] - 16 <= x <= a['bbox'][2] + 4 for a in rows[key]
        )]
        row = min(near, key=lambda key: abs(y-key)) if near else y
        rows.setdefault(row, []).append(s)
    for y, values in sorted(rows.items()):
        chars = ''
        previous = None
        for s in sorted(values, key=lambda part: part['origin'][0]):
            text = cleaned(s['text'])
            baseline = s['origin'][1]
            if s['size'] < normal_size * .81 and re.fullmatch(r'[0-9+−–()\-]+', text.strip()):
                text = text.strip().translate(SUP if baseline < y-2 else SUB)
            if previous and s['bbox'][0] - previous['bbox'][2] > 2.1 and not chars.endswith(' ') and not text.startswith(' '):
                chars += ' '
            chars += text
            previous = s
        text = re.sub(r'\s+', ' ', chars).strip()
        if text and not FOOTER.match(text):
            yield values[0]['bbox'][0], y, text


def join(rows):
    output = ''
    for _, _, text in rows:
        paragraph = re.match(r'^(?:\(?Note\b|[IVX]{1,4}\.\s|[a-z]\.[ \t]|[•□]|[ivx]{1,4}\.\s)', text)
        output += ('\n' if output and paragraph else ' ' if output else '') + text
    output = re.sub(r'(?<=[₀-₉⁰-⁹⁺⁻])(?=[a-z]{3})', ' ', output.strip())
    output = re.sub(r'(?<=[a-z])([⁰-⁹]+)\s+(?=(?:[.?!]|$))', r'\1', output)
    output = re.sub(r'(?<![a-z])(?:[A-Z][a-z]?[\d₀-₉]*){1,9}(?![A-Za-z\d])',
                    lambda m: (m[0].translate(SUB) if re.search(r'[A-Za-z]\d',m[0]) and
                               not re.match(r'^[XYZAB]\d+$',m[0]) else m[0]),output)
    return output


def arrows(spans_, drawings):
    glyphs = []
    for path in drawings:
        colour = path.get('fill')
        r = path['rect']
        if path['type'] != 'f' or not colour or max(colour)>.15 or not (5<r.width<15 and 2.5<r.height<8):
            continue
        if len(path['items']) not in (3,4,5) or not all(i[0]=='l' for i in path['items']):
            continue
        shaft = next((d['rect'] for d in drawings if 9<d['rect'].width<130 and d['rect'].height<2 and
                      r.y0<=d['rect'].y0<=r.y1 and (abs(r.x0-d['rect'].x1)<4 or abs(r.x1-d['rect'].x0)<4)),None)
        if shaft is None:
            continue
        x = (shaft.x0+shaft.x1)/2
        base = min((s for s in spans_ if abs(s['origin'][1]-shaft.y0)<9 and
                    s['bbox'][2]<=x+3 and s['bbox'][2]>shaft.x0-30),key=lambda s: abs(s['origin'][1]-shaft.y0-3),default=None)
        if base:
            y = base['origin'][1]
            glyphs.append({'text':' → ' if shaft.x0<r.x0 else ' ← ', 'size':base['size'],
                           'origin':(x,y),'bbox':(x,y-5,x+6,y+2)})
    return spans_ + glyphs


def contained(rect, box, margin=2):
    return (rect.x0 >= box.x0-margin and rect.x1 <= box.x1+margin and
            rect.y0 >= box.y0-margin and rect.y1 <= box.y1+margin)


def graphics(page, drawings, box):
    regions = [fitz.Rect(i['bbox']) for i in page.get_image_info() if contained(fitz.Rect(i['bbox']), box)]
    for path in drawings:
        r = path['rect']
        if not contained(r, box) or r.width > box.width-8 or r.height > box.height-3:
            continue
        if path['type'] == 'f' and all(i[0] in ('re', 'qu') for i in path['items']):
            continue
        if r.width < 2.1 and r.height < 2.1:
            continue
        if path['type'] == 's' and len(path['items']) == 1:
            op = path['items'][0][0]
            if op in ('re', 'qu') or (op == 'l' and (r.width < .4 or r.height < .4)):
                continue
        regions.append(r)
    return regions


def union(regions):
    result = fitz.Rect(regions[0])
    for r in regions[1:]:
        result.include_rect(r)
    return result


def save(page, code, name, area):
    target = PUBLIC / 'paper-crops' / code / f'{name}.webp'
    target.parent.mkdir(exist_ok=True)
    clip = fitz.Rect(area.x0-3, area.y0-3, area.x1+3, area.y1+3) & page.rect
    page.get_pixmap(matrix=fitz.Matrix(2.5, 2.5), clip=clip).pil_save(target, quality=94)
    return '/' + target.relative_to(PUBLIC).as_posix()


def render_region(page, spans_, draws, area, size, code, name, alt):
    text_rows = list(lines(spans_, area, size))
    objects = graphics(page, draws, area)
    if not objects:
        return join(text_rows), None
    figure = union(objects)
    if figure.width < 14 or figure.height < 13:
        return join(text_rows), None
    if alt.startswith('Option ') and area.width < 230 and area.height < 170:
        # The cell contains one alternative. Keep atom labels and charges
        # positioned beyond the strokes of a structural formula.
        url = save(page, code, name, area)
        return '', f'![{alt}]({url})'
    # Figure labels occupy indented or centred lines. Exclude surrounding question prose.
    labels = [s for s in spans_ if in_box(s, area) and figure.y0-14 <= s['origin'][1] <= figure.y1+17
              and figure.x0-50 <= s['origin'][0] <= figure.x1+24
              and len(s['text'].strip()) < 40]
    for s in labels:
        figure.include_rect(fitz.Rect(s['bbox']))
    figure &= area
    url = save(page, code, name, figure)
    kept = [s for s in spans_ if not (in_box(s, figure) and len(s['text'].strip()) < 40)]
    before = join(row for row in lines(kept, area, size) if row[1] < figure.y0 + 5)
    after = join(row for row in lines(kept, area, size) if row[1] >= figure.y0 + 5)
    if alt.startswith('Figure for question'):
        return '\n\n'.join(t for t in (before,f'![{alt}]({url})',after) if t), None
    return join(lines(kept, area, size)), f'![{alt}]({url})'


def cell_box(t):
    return fitz.Rect(t.x0+2, t.y0+1, t.x1-1, t.y1-1)


def table_content(page, table, spans_, draws, size, code, number):
    cells = [[fitz.Rect(c) if c else None for c in row.cells] for row in table.rows]
    raw = [[join(lines(spans_, cell_box(c), size)) if c else '' for c in row] for row in cells]
    labels = [(i, j, t[0]) for i, row in enumerate(raw) for j, t in enumerate(row) if OPTION.fullmatch(t)]
    if {letter for _, _, letter in labels} != set('ABCD'):
        return None, raw
    options = {}
    option_rows = {i for i, _, _ in labels}
    vertical = len(option_rows) == 4 and len({j for _,j,_ in labels}) == 1
    if vertical:
        for i, j, letter in labels:
            chunks = []
            for k, c in enumerate(cells[i]):
                if not c or k == j:
                    continue
                title = raw[0][k] if min(option_rows) > 0 else ''
                body, image = render_region(page, spans_, draws, cell_box(c), size, code, f'figure-q{number}-{letter.lower()}-{k}', title or f'Option {letter} diagram')
                chunks.extend([f'{title}: {body}' if title and body else body, image])
            options[letter] = '\n'.join(t for t in chunks if t)
    else:
        for i, j, letter in labels:
            c = cells[i-1][j] if i > 0 and i-1 not in option_rows else None
            if c:
                body, image = render_region(page, spans_, draws, cell_box(c), size, code, f'figure-q{number}-{letter.lower()}', f'Option {letter} diagram')
                options[letter] = image or body
    return options, raw


def table_markdown(row_data):
    width = max(map(len, row_data))
    cells = [[x.replace('|', '\\|') for x in row] for row in row_data if any(row)]
    if not cells:
        return ''
    return '\n'.join('| ' + ' | '.join(row) + ' |' for row in [cells[0], ['---']*width, *cells[1:]])


def question_content(page, source, number, box, spans_, draws, tables, size, marker, multiple_choice):
    candidates = [t for t in tables if contained(fitz.Rect(t.bbox), box) and t.col_count > 1]
    referenced_tables = []
    options = {}
    inline_tables = []
    for table in candidates:
        ta = fitz.Rect(table.bbox)
        choice_table, raw = table_content(page, table, spans_, draws, size, source, number)
        if choice_table and multiple_choice:
            options.update(choice_table)
            referenced_tables.append(table)
        elif len([row for row in raw if sum(bool(cell) for cell in row)>=2])>=2 and any(
                re.search(r'[A-Za-z]{3}', cell) for row in raw for cell in row):
            content = table_markdown(raw)
            if content:
                inline_tables.append((ta.y0, content))
                referenced_tables.append(table)
    def outside_tables(x):
        return not any(in_box(x, fitz.Rect(t.bbox)) for t in referenced_tables)
    clean_spans = arrows([s for s in spans_ if outside_tables(s) and s is not marker], draws)
    clean_draws = [d for d in draws if not any(contained(d['rect'], fitz.Rect(t.bbox), .3) for t in referenced_tables)]
    # The printed labels sit on the same left axis for normal vertical choices.
    labels = []
    for word in page.get_text('words', clip=box):
        if not re.fullmatch(r'[A-D]\.', word[4]) or any(fitz.Rect(table.bbox).contains(fitz.Point(word[0],word[1])) for table in referenced_tables):
            continue
        label_span = next((s for s in clean_spans if abs(s['origin'][0]-word[0])<2 and abs(s['bbox'][1]-word[1])<3
                           and s['text'].lstrip().startswith(word[4])), None)
        if label_span:
            y = label_span['origin'][1]
            if label_span['text'].strip()!=word[4]:
                remainder = label_span['text'].lstrip()[len(word[4]):]
                split = {**label_span,'origin':(word[2]+2,y),'text':remainder}
                clean_spans = [split if s is label_span else s for s in clean_spans]
        else:
            y = word[3]-3
        labels.append({'origin':(word[0],y), 'text':word[4]})
    labels.sort(key=lambda s: (s['origin'][1], s['origin'][0]))
    if multiple_choice and not options and len(labels) == 4 and [l['text'].strip()[0] for l in labels] == list('ABCD'):
        for i, label in enumerate(labels):
            x, y = label['origin']
            following = labels[i+1] if i+1 < 4 else None
            above = labels[i-1] if i else None
            left = x+8
            right = following['origin'][0]-3 if following and abs(following['origin'][1]-y)<4 else box.x1
            if above and abs(above['origin'][1]-y)<4 or right < box.x1:
                lower = next((s['origin'][1]-7 for s in labels[i+1:] if s['origin'][1]>y+4), box.y1)
            else:
                lower = following['origin'][1]-7 if following else box.y1
            letter = label['text'].strip()[0]
            area = fitz.Rect(left, y-7, right, lower)
            text, image = render_region(page, clean_spans, clean_draws, area, size, source, f'figure-q{number}-{letter.lower()}', f'Option {letter} diagram')
            options[letter] = image or text
        box = fitz.Rect(box.x0, box.y0, box.x1, labels[0]['origin'][1]-8)
    # Order prose and tables by their position in the source. A separate figure is
    # placed in the text so any follow-up instruction stays below the figure.
    chunks = []
    top = box.y0
    for i,(at, content) in enumerate([*inline_tables, (box.y1, None)]):
        if at > top:
            area = fitz.Rect(box.x0, top, box.x1, min(at, box.y1))
            text, image = render_region(page, clean_spans, clean_draws, area, size, source, f'figure-q{number}-{i}', f'Figure for question {number}')
            chunks.extend(t for t in [text, image] if t)
        if content:
            chunks.append(content)
        top = at
    text = '\n\n'.join(chunks)
    if multiple_choice and not any(options.values()) and re.search(r'\b(?:diagram|figure|graph|spectrum|image)\b', text, re.I):
        bare = {w[4] for w in page.get_text('words', clip=box) if w[4] in 'ABCD'}
        if bare==set('ABCD') and '![' in text:
            options = {letter: letter for letter in 'ABCD'}
    return {'stem': text, **({'choices': options} if multiple_choice else {})}


def mcq_paper(source):
    records = {}
    with fitz.open(PUBLIC / source['pdf'].lstrip('/')) as pdf:
        for page in list(pdf)[1:]:
            spans_ = spans(page)
            expected = {q['number'] for q in source['questions'] if q['page']==page.number+1}
            starts = sorted((w for w in page.get_text('words') if 24 < w[0] < 87 and 62 < w[1] < 783
                             and QUESTION.fullmatch(w[4]) and w[4][:-1] in expected), key=lambda w: w[1])
            if not starts:
                continue
            draws = page.get_drawings()
            tables = page.find_tables(paths=draws).tables
            for i, start in enumerate(starts):
                n = start[4][:-1]
                marker = next((s for s in spans_ if abs(s['origin'][0]-start[0]) < 1.5 and
                               abs(s['bbox'][1]-start[1]) < 3 and s['text'].lstrip().startswith(start[4])),None)
                working = spans_
                if marker and marker['text'].strip() != start[4]:
                    replacement = {**marker, 'text': marker['text'].lstrip()[len(start[4]):].lstrip()}
                    working = [replacement if s is marker else s for s in spans_]
                end = starts[i+1][1]+1 if i+1<len(starts) else 790
                area = fitz.Rect(start[0]-3, start[1]-2, page.rect.width-22, end)
                records[n] = question_content(page, source['code'], n, area, working, draws, tables, marker['size'] if marker else 12, marker, True)
    return records


def written_box(crop, pixmap):
    import cv2
    import numpy as np

    template = cv2.imread(str(crop), cv2.IMREAD_GRAYSCALE)
    page = np.frombuffer(pixmap.samples, dtype=np.uint8).reshape(pixmap.height, pixmap.width)
    if template is None or template.shape[1] > pixmap.width:
        return []
    width = template.shape[1]
    steps = range(0, template.shape[0], 26)
    segments = []
    for y in steps:
        band = template[y:y+26, 4:width-4]
        if band.shape[0] < 10 or np.count_nonzero(band < 110) < 40:
            continue
        _, goodness, _, (x, top) = cv2.minMaxLoc(cv2.matchTemplate(page, band, cv2.TM_CCOEFF_NORMED))
        if goodness < .65:
            continue
        if segments and abs((top-y) - segments[-1][4]) <= 4:
            segments[-1][3] = top+band.shape[0]
        else:
            segments.append([max(0,x-4), top, x+width-4, top+band.shape[0], top-y])
    return [fitz.Rect(x/2.5, (y-2)/2.5, x1/2.5, (y1+4)/2.5) for x,y,x1,y1,_ in segments if y1-y>=17]


def written_paper(source):
    content = {}
    with fitz.open(PUBLIC / source['pdf'].lstrip('/')) as original:
        marking_file = source.get('marking')
        marking = fitz.open(PUBLIC / marking_file.lstrip('/')) if marking_file else None
        for q in source['questions']:
            code = source['code']
            n = q['number']
            from_notes = marking and source['year'] >= 2023
            page = marking[q['page']-1] if from_notes else original[(q.get('originalPage') or q['page'])-1]
            areas = []
            if from_notes:
                marker = page.search_for('Question Text')
                if marker:
                    marker = marker[0]
                    fill_tables = [path['rect'] for path in page.get_drawings() if path.get('fill') and path['rect'].width>400 and
                                   abs(path['rect'].y0-marker.y0)<2 and path['rect'].height>5]
                    bounds = max(fill_tables,key=lambda r:r.height,default=None)
                    end = min((r.y0 for term in ('SLO No','SLO(s)','SLO Text','Cognitive Level','Max Marks')
                               for r in page.search_for(term) if r.y0>marker.y0+3), default=795)
                    top = bounds.y0-1 if bounds else marker.y0-2
                    end = bounds.y1+1 if bounds else end
                    x = 119 if marker.x0<43 and source['year']<=2024 else 113 if marker.x0<115 else marker.x1+3
                    areas.append(fitz.Rect(x, top, page.rect.width-23, end))
            else:
                crop = PUBLIC / q['image'].lstrip('/')
                pixmap=page.get_pixmap(matrix=fitz.Matrix(2.5,2.5), colorspace=fitz.csGRAY)
                areas = written_box(crop,pixmap)
            if not areas:
                print('No written region',code,n,flush=True)
                continue
            found = []
            page_spans = spans(page)
            page_drawings = page.get_drawings()
            tables = page.find_tables(paths=page_drawings).tables
            for index, box in enumerate(areas):
                working = [s for s in page_spans if not re.fullmatch(
                    r'Q\.\d+\.?|EITHER|OR|\(Total \d+ Marks?\)|Question \d+[a-z]?:|Space for (?:drawing|answer|reaction|mechanism)',
                    s['text'].strip(), re.I)]
                size = Counter(round(s['size'],1) for s in working if in_box(s, box)).most_common(1)
                result = question_content(page, code, f'{n}-part{index+1}', box, working, page_drawings, tables, size[0][0] if size else 12, None, False)
                found.append(result['stem'])
            content[n] = {'stem': '\n\n'.join(s for s in found if s)}
        if marking:
            marking.close()
    return content


def apply_overrides(output):
    if not OVERRIDES.exists():
        return
    corrections = json.loads(OVERRIDES.read_text(encoding='utf8'))
    sources_by_code = {s['code']: s for s in SOURCES}
    for code, changes in corrections.items():
        if code not in output:
            continue
        source = sources_by_code[code]
        with fitz.open(PUBLIC / source['pdf'].lstrip('/')) as pdf:
            for number, change in changes.items():
                row = output[code].setdefault(number,{})
                row.update({key: value for key,value in change.items() if key not in ('optionFigures','inlineFigures','figure','figurePage','replace')})
                question = next(q for q in source['questions'] if q['number']==number)
                has_figures = any(key in change for key in ('optionFigures', 'inlineFigures', 'figure'))
                page = pdf[(change.get('figurePage') or question.get('originalPage') or question['page'])-1] if has_figures else None
                for letter, clip in change.get('optionFigures',{}).items():
                    url = save(page,code,f'figure-q{number}-choice-{letter.lower()}',fitz.Rect(clip))
                    row.setdefault('choices',{})[letter] = f'![Option {letter} diagram]({url})'
                if 'figure' in change:
                    url = save(page,code,f'figure-q{number}-source',fitz.Rect(change['figure']))
                    row['stem'] = row['stem'].replace('{{figure}}',f'![Figure for question {number}]({url})')
                for name, figure in change.get('inlineFigures', {}).items():
                    url = save(page, code, f'figure-q{number}-{name}', fitz.Rect(figure['clip']))
                    marker = '{{'+name+'}}'
                    markdown = f"![{figure['alt']}]({url})"
                    row['stem'] = row['stem'].replace(marker, markdown)
                    for letter, text in row.get('choices', {}).items():
                        row['choices'][letter] = text.replace(marker, markdown)
                for fragment, replacement in change.get('replace',{}).items():
                    row['stem'] = row['stem'].replace(fragment,replacement)


if __name__ == '__main__':
    import argparse
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--part', type=int, choices=(1, 2))
    cli.add_argument('--output', type=Path, default=DATA / 'hssc_question_transcripts.json')
    cli.add_argument('--overrides-only', action='store_true')
    cli.add_argument('codes', nargs='*')
    args = cli.parse_args()
    file = args.output
    output = json.loads(file.read_text(encoding='utf8')) if file.exists() else {}
    for source in [] if args.overrides_only else SOURCES:
        if (args.codes and source['code'] not in args.codes) or (args.part and source['part'] != args.part):
            continue
        output[source['code']] = mcq_paper(source) if source['part']==1 else written_paper(source)
        print(source['code'], len(output[source['code']]), flush=True)
    apply_overrides(output)
    file.write_text(json.dumps(output, ensure_ascii=False, indent=2)+'\n', encoding='utf8')
