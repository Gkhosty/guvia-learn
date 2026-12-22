"""Extrait les livrets A2/B1 (un PDF par module) vers content/<niveau>/course.json.

Usage : python3 -I scripts/extract-livrets.py <dossier contenant a2-m1.pdf ... b1-m4.pdf>
Aucun contenu n'est rédigé ici : tout vient des PDF. Un exercice dont le corrigé ne s'apparie pas
est écarté et listé dans le rapport.
"""
import collections, json, logging, re, subprocess, sys, unicodedata
from pathlib import Path
import pdfplumber

logging.getLogger('pdfminer').setLevel(logging.ERROR)
ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])

STEPS = ['JE ME PRÉPARE', 'JE DÉCOUVRE', 'JE COMPRENDS', 'JE M’ENTRAÎNE', 'JE FAIS SEUL(E)', 'JE VÉRIFIE', 'DANS MA VIE']
STEP_TITLES = ['Je me prépare', 'Je découvre', 'Je comprends', 'Je m’entraîne', 'Je fais seul(e)', 'Je vérifie', 'Dans ma vie']
BLANK = '___'


def clean(s):
    return re.sub(r'\s+', ' ', unicodedata.normalize('NFC', s or '')).strip()


def visual_lines(page):
    """Lignes de texte avec leurs segments (séparés par de grands blancs) et leur graisse."""
    # Texte imprimé à l'envers (« Pour vérifier ») : remis dans le bon sens.
    flipped = [c for c in page.chars if c['matrix'][0] < 0]
    normal = page.filter(lambda o: not (o.get('object_type') == 'char' and o['matrix'][0] < 0))
    rows = []
    for w in sorted(normal.extract_words(x_tolerance=1.2, extra_attrs=['fontname', 'size']), key=lambda w: (w['bottom'], w['x0'])):
        if rows and abs(w['bottom'] - rows[-1][0]['bottom']) <= 6:
            rows[-1].append(w)
        else:
            rows.append([w])
    lines = []
    for words in rows:
        words.sort(key=lambda w: w['x0'])
        segments, prev = [], None
        for w in words:
            if prev is None or w['x0'] - prev > 25:
                segments.append({'x': w['x0'], 'words': [], 'bold': []})
            segments[-1]['words'].append(w['text'])
            segments[-1]['bold'].append('Bold' in w['fontname'])
            prev = w['x1']
        lines.append({'top': min(w['top'] for w in words), 'x': words[0]['x0'],
                      'segments': [{'x': s['x'], 'text': clean(' '.join(s['words'])), 'bold': all(s['bold'])} for s in segments],
                      'text': clean(' '.join(w['text'] for w in words))})
    if flipped:
        rows = collections.defaultdict(list)
        for c in flipped:
            rows[round(c['top'])].append(c)
        for top, row in rows.items():
            row.sort(key=lambda c: -c['x0'])
            text, prev = '', None
            for c in row:
                if prev is not None and prev - c['x1'] > 1.5:
                    text += ' '
                text += c['text']
                prev = c['x0']
            text = clean(text)
            lines.append({'top': top, 'x': 40, 'segments': [{'x': 40, 'text': text, 'bold': False}], 'text': text})
    return sorted(lines, key=lambda l: l['top'])


def is_furniture(text, top, height):
    """En-têtes et pieds de page répétés (identiques sur chaque page)."""
    return (top > height - 45 and re.match(r'^(Page \d+|Emmaüs Solidarité Compétences)', text)) or \
           (top < 62 and re.match(r'^(Séance \d+ · |Module \d+ · )', text))


def words_in(page, box):
    """Mots dont le centre est dans la zone, dans l'ordre de lecture."""
    words = [w for w in page.extract_words(x_tolerance=1.2)
             if box[1] <= (w['top'] + w['bottom']) / 2 <= box[3] and box[0] - 2 <= w['x0'] <= box[2]]
    return sorted(words, key=lambda w: (round(w['top'] / 4), w['x0']))


def tables_of(page):
    """Tableaux à au moins deux colonnes : colonnes déduites de la ligne d'en-tête (robuste aux colonnes fantômes)."""
    out = []
    for t in page.find_tables():
        data = t.extract()
        head = next((i for i, r in enumerate(data) if sum(1 for c in r if c) >= 2), None)
        if head is None:
            continue
        starts = [cell[0] for cell, value in zip(t.rows[head].cells, data[head]) if cell and value]
        if starts and starts[0] - t.bbox[0] > 20:
            starts.insert(0, t.bbox[0])
        rows = []
        for row in t.rows[head:]:
            words = words_in(page, row.bbox)
            cells = [[] for _ in starts]
            for w in words:
                cells[max((i for i, x in enumerate(starts) if w['x0'] >= x - 8), default=0)].append(w['text'])
            if any(cells):
                rows.append([clean(' '.join(c)) for c in cells])
        if len(rows) >= 2:
            out.append({'bbox': (t.bbox[0], t.rows[head].bbox[1], t.bbox[2], t.bbox[3]), 'rows': rows})
    return out


def library_blocks(page, lines):
    """Contenu intégral de la page : tableaux à plusieurs colonnes + texte restant, dans l'ordre."""
    tables, boxes = [], []
    for t in tables_of(page):
        tables.append((t['bbox'][1], {'type': 'table', 'head': t['rows'][0], 'rows': t['rows'][1:]}))
        boxes.append(t['bbox'])
    out = list(tables)
    if boxes:
        def outside(o):
            if o.get('object_type') != 'char':
                return True
            x, y = (o['x0'] + o['x1']) / 2, (o['top'] + o['bottom']) / 2
            return not any(b[0] <= x <= b[2] and b[1] <= y <= b[3] for b in boxes)
        lines = visual_lines(page.filter(outside))
    for l in lines:
        if not is_furniture(l['text'], l['top'], page.height):
            out.append((l['top'], {'type': 'text', 'text': '   '.join(s['text'] for s in l['segments'])}))
    out.sort(key=lambda x: x[0])
    merged = []
    for _, b in out:
        last = merged[-1] if merged else None
        if b['type'] == 'text' and last and last['type'] == 'text' and re.match(r'^[a-zàâéèêëîïôûùç(]', b['text']) \
                and not re.search(r'[.!?:]$', last['text']):
            last['text'] += ' ' + b['text']
        else:
            merged.append(b)
    return merged


def numbered(text, expected_start=1):
    """Découpe « 1 xxx · 2 yyy · 3 … » en suivant la numérotation (les « · » internes sont conservés)."""
    items, n, pos = [], expected_start, 0
    marks = []
    while True:
        m = re.compile(rf'(?:^|·\s*|\s){n}[ .]\s*(?=\S)').search(text, pos) if n == expected_start else \
            re.compile(rf'·\s*{n}[ .]\s*(?=\S)').search(text, pos)
        if not m:
            break
        marks.append((m.start(), m.end()))
        pos = m.end()
        n += 1
    for i, (_, end) in enumerate(marks):
        stop = marks[i + 1][0] if i + 1 < len(marks) else len(text)
        items.append(text[end:stop].strip(' ·'))
    return items


def labelled(text, labels):
    """Découpe le bloc de corrigés selon ses étiquettes."""
    found = []
    for key, pattern in labels.items():
        m = re.search(pattern, text)
        if m:
            found.append((m.start(), m.end(), key))
    found.sort()
    return {key: text[end:(found[i + 1][0] if i + 1 < len(found) else len(text))].strip(' ·')
            for i, (_, end, key) in enumerate(found)}


def sentences_of(text):
    text = clean(text)
    return [s.strip(' «»"—–') for s in re.findall(r'[^.!?]+[.!?]+(?:\s*»)?', text)]


def usable_sentence(s):
    return bool(re.match(r'^[A-ZÀÂÉÈÊÎÔÛÇ]', s)) and re.search(r'[.!?]$', s) and not re.search(r'[→…\[\]_☐□/=:«»•▪●▲■|]|\.\.|\(', s) \
        and 2 <= len(s.split()) <= 45


class Level:
    def __init__(self, code):
        self.code = code
        self.course = {'id': code, 'titre': f'Livrets d’autonomie FLE {code.upper()}', 'niveau': code.upper(), 'pages': 0,
                       'documents': [], 'chapters': [], 'sections': [], 'rules': [], 'words': [], 'expressions': [],
                       'examples': [], 'exercises': [], 'anomalies': []}
        self.seen_words, self.seen_sentences = set(), set()

    def anomaly(self, doc, page, subject, note):
        self.course['anomalies'].append({'doc': doc, 'page': page, 'sujet': subject, 'note': note})

    def add_word(self, doc, page, theme, word, definition):
        word, definition = clean(word), clean(definition)
        key = word.lower().replace('’', "'")
        if not word or not definition or key in self.seen_words:
            return
        self.seen_words.add(key)
        n = len(self.course['words']) + 1
        self.course['words'].append({'id': f'{self.code}:mot-{n:04d}', 'doc': doc, 'page': page, 'word': word,
                                     'theme': theme, 'definition': definition})

    def add_expression(self, doc, page, theme, text):
        n = len(self.course['expressions']) + 1
        self.course['expressions'].append({'id': f'{self.code}:expr-{n:04d}', 'doc': doc, 'page': page, 'theme': theme, 'text': clean(text)})

    def add_sentences(self, doc, page, section, text):
        for s in sentences_of(text):
            if usable_sentence(s) and s not in self.seen_sentences:
                self.seen_sentences.add(s)
                n = len(self.course['examples']) + 1
                self.course['examples'].append({'id': f'{self.code}:ex-{n:05d}', 'doc': doc, 'page': page, 'section': section, 'text': s})


def process(level, module):
    code = level.code
    doc = f'{code}-m{module}'
    c = level.course
    with pdfplumber.open(SRC / f'{doc}.pdf') as pdf:
        pages = [(p, visual_lines(p)) for p in pdf.pages]
        chapter = f'{doc}'
        # Thème du module : couverture.
        cover = [l['text'] for l in pages[0][1]]
        if code == 'a2':
            i = cover.index('THÈME DU MODULE ' + str(module))
            title = ' '.join(x for x in cover[i + 1:i + 3] if x.isupper() or x.upper() == x).capitalize()
        else:
            toc = ' '.join(l['text'] for l in pages[1][1])
            title = clean(re.search(rf'Module {module} · (.+?) Comment', toc).group(1))
        c['chapters'].append({'id': chapter, 'title': f'Module {module} · {title}', 'page': 1})
        c['documents'].append({'id': doc, 'title': f'Livret d’autonomie FLE {code.upper()} – Module {module}', 'pages': len(pages)})
        c['pages'] += len(pages)

        seances = collections.OrderedDict()
        current, step = 0, -1
        section = None
        block_count = 0

        def open_section(title, page_no, seance):
            nonlocal section
            section = {'id': f'{doc}-s{len(c["sections"]) + 1}', 'chapter': chapter, 'title': title, 'page': page_no,
                       'doc': doc, 'seance': seance, 'blocks': []}
            c['sections'].append(section)

        for page_no, (page, lines) in enumerate(pages, 1):
            head = ' '.join(l['text'] for l in lines if l['top'] < 140)
            found_step = None
            if code == 'a2':
                for i, name in enumerate(STEPS):
                    if re.search(rf'(^|\s){i + 1} {re.escape(name)}', head):
                        found_step = i
                m = re.search(r'SÉANCE (\d+) ·', head)
            else:
                sm = re.search(r'étape (\d)/7', head)
                if sm:
                    found_step = int(sm.group(1)) - 1
                m = re.search(r'(?:^|\s)(\d{1,2}) Module \d ·', head) if sm else None
            if found_step is not None:
                step = found_step
                if m:
                    current = int(m.group(1))
                if current not in seances:
                    seances[current] = {'pages': collections.defaultdict(list), 'title': ''}
                seances[current]['pages'][step].append(page_no)
                open_section(f'Séance {current} · {STEP_TITLES[step]}', page_no, current)
            elif section is None or re.search(r'PARTIE 0|BILAN|MES MOTS|Aa|MÉMO|Bilan|Mes notes|Sommaire|CECRL|Bienvenue|Les mots pour', head) \
                    or (current == 12 and step == 6):
                first = next((l['text'] for l in lines if not is_furniture(l['text'], l['top'], page.height)), f'Page {page_no}')
                current_title = 'Ouverture et repères' if page_no < 7 else 'Bilan et mémo du module'
                if section is None or section['title'] != current_title:
                    open_section(current_title, page_no, 0)
                step = -1
            if section is None:
                open_section('Ouverture et repères', page_no, 0)
            blocks = library_blocks(page, lines)
            if not blocks:
                level.anomaly(doc, page_no, 'Page vide', 'Aucun texte en dehors de l’en-tête et du pied de page (débordement de mise en page).')
            for i, b in enumerate(blocks, 1):
                section['blocks'].append({'id': f'{doc}-p{page_no:02d}-b{i:02d}', 'page': page_no, **b})

        if sorted(seances) != list(range(1, 13)):
            raise SystemExit(f'{doc} : séances détectées {sorted(seances)}')

        # « Les mots que je dois connaître » (mot + exemple, sans définition dans le document).
        for page_no, (page, lines) in enumerate(pages, 1):
            head = ' '.join(l['text'] for l in lines if l['top'] < 140)
            if re.search(r'MOTS QUE JE DOIS|mots que je dois connaître', head) and page_no > 80:
                for t in page.find_tables():
                    head = next(((i, words_in(page, r.bbox)) for i, r in enumerate(t.rows[:4])
                                 if any(w['text'] == 'Exemple' for w in words_in(page, r.bbox))), None)
                    if head is None:
                        continue
                    start, header = head
                    example = next(w['x0'] for w in header if w['text'] == 'Exemple')
                    other = next((w['x0'] for w in header if w['text'] == 'Dans'), t.bbox[2])
                    for row in t.rows[start + 1:]:
                        words = words_in(page, row.bbox)
                        word = clean(' '.join(w['text'] for w in words if w['x0'] < example - 8))
                        sentence = clean(' '.join(w['text'] for w in words if example - 8 <= w['x0'] < other - 8))
                        if word and sentence:
                            level.add_expression(doc, page_no, f'Mots du module {module}', f'{word} — {sentence}')
                            level.add_sentences(doc, page_no, section['id'], sentence)

        for number, data in seances.items():
            build_seance(level, doc, module, number, data['pages'], pages, chapter)


def page_lines(pages, numbers):
    out = []
    for n in numbers:
        page, lines = pages[n - 1]
        out += [dict(l, page=n) for l in lines if not is_furniture(l['text'], l['top'], page.height)]
    return out


def completion(text):
    text = clean(text)
    return f'Je complète {text}' if text[:1].islower() else text or 'Complète.'


def build_seance(level, doc, module, number, step_pages, pages, chapter):
    code, c = level.code, level.course
    key = f'm{module}-s{number:02d}'
    sections = [s for s in c['sections'] if s['doc'] == doc and s['seance'] == number]
    by_step = {s['title'].split(' · ')[1]: s for s in sections}
    missing = [t for t in STEP_TITLES if t not in by_step]
    if missing:
        level.anomaly(doc, step_pages[min(step_pages)][0], f'Séance {number}', f'Étapes non détectées : {", ".join(missing)}')
    L = {i: page_lines(pages, step_pages.get(i, [])) for i in range(7)}
    title_line = next((l['text'] for l in L[0] if 'apprendre' in l['text']), '')

    # Titre de la séance.
    if code == 'a2':
        head = ' '.join(l['text'] for l in pages[step_pages[0][0] - 1][1] if l['top'] < 62)
        name = clean(re.sub(r'^Séance \d+ · ', '', head))
    else:
        line = next((l for l in pages[step_pages[0][0] - 1][1] if '⏱ étape' in l['text']), None)
        name = line['segments'][0]['text'] if line else f'Séance {number}'

    # Règle (étape 3).
    texts3 = [l['text'] for l in L[2]]
    point = ''
    if code == 'a2':
        for i, t in enumerate(texts3):
            if t.startswith('LISEZ'):
                point = texts3[i + 1] if i + 1 < len(texts3) else ''
                break
    else:
        m = next((re.search(r'Je comprends (?!⏱)(.+)', t) for t in texts3 if re.match(r'^Je comprends \S', t)), None)
        point = m.group(1) if m else ''
    rule_id = f'{code}:regle-{key}'
    c['rules'].append({'id': rule_id, 'page': step_pages[2][0], 'chapter': chapter, 'doc': doc,
                       'title': f'S{number} · {point or name}',
                       'sectionIds': [by_step['Je comprends']['id']], 'seance': name})

    # Mots et définitions.
    for n in step_pages.get(2, []):
        page, lines = pages[n - 1]
        if code == 'a2':
            for t in tables_of(page):
                rows = t['rows']
                if clean(rows[0][0]).startswith('Mot ou expression'):
                    for row in rows[1:]:
                        level.add_word(doc, n, name, row[0], row[1])
        else:
            start = next((l['top'] for l in lines if 'MES MOTS' in l['text']), None)
            if start is None:
                continue
            columns = {0: [], 1: []}
            for l in lines:
                if l['top'] > start and not is_furniture(l['text'], l['top'], page.height):
                    for s in l['segments']:
                        columns[int(s['x'] > 270)].append(s)
            for column in columns.values():
                word, definition = '', ''
                for s in column:
                    if s['bold']:
                        level.add_word(doc, n, name, word, definition) if word and definition else None
                        word, definition = (s['text'] if definition or not word else f'{word} {s["text"]}'), ''
                    else:
                        definition = f'{definition} {s["text"]}'
                level.add_word(doc, n, name, word, definition)

    # Exemples des règles.
    for n in step_pages.get(2, []):
        for t in tables_of(pages[n - 1][0]):
            rows = t['rows']
            header = [clean(x) for x in rows[0]]
            for i, h in enumerate(header):
                if h.startswith('Exemple'):
                    for row in rows[1:]:
                        if i < len(row) and row[i]:
                            level.add_sentences(doc, n, by_step['Je comprends']['id'], row[i])

    # Texte à lire (étape 2).
    texts2 = L[1]
    context, statements, questions = [], [], []
    for l in texts2:
        t = l['text']
        if code == 'a2':
            sm = re.match(r'^(.+?)\s*☐ ?Vrai\s*☐ ?Faux$', t)
            if sm:
                statements.append((sm.group(1).strip(), l['page']))
        else:
            sm = re.match(r'^([1-9]) (.+?)\s*Vrai Faux On ne sait pas$', t)
            if sm:
                statements.append((sm.group(2).strip(), l['page']))
            qm = re.match(r'^([AB]) (.+\?.*)$', t)
            if qm:
                questions.append((qm.group(2).strip(), l['page']))
    collect = False
    for l in texts2:
        t = l['text']
        if code == 'a2' and re.match(r'^(LISEZ|OBSERVEZ|REGARDEZ)', t):
            collect = True
            continue
        if code == 'b1' and re.search(r'Document \d', t):
            collect = True
        elif t.startswith('COCHEZ') or re.search(r'☐|Vrai Faux', t):
            collect = False
        if collect:
            context.append(t)
    reading = '\n'.join(context)
    body = ' '.join(x for x in context[1:] if not (x.isupper() or re.match(r'^(T É M|[A-ZÉÈ ]{8,}$)', x)))
    if reading:
        level.add_sentences(doc, step_pages[1][0], by_step['Je découvre']['id'], body)
    else:
        level.anomaly(doc, step_pages[1][0], f'Séance {number}', 'Texte de lecture non isolé (visible dans la bibliothèque).')

    # Corrigés (étape 6).
    answers_text = ' '.join(l['text'] for l in L[5])
    answers_text = re.split(r'Les réponses libres|Est-ce que je peux|Mon bilan de la séance', answers_text)[0]
    free = r'\(exemple\) ?:'
    labels = ({'vf': r'Page 2 · Vrai ou Faux ?:', 'n1': r'Entourez ?:', 'n2': r'Complétez ?:', 'ordre': r'Ordre ?:',
               'n3': r'(?:Écrivez|Dites) ' + free, 'seul': r'(?:Mon|Ma) \w+ ' + free} if code == 'a2' else
              {'vf': r'Page 2 · Vrai / Faux ?:', 'q': r'Page 2 · Questions ?:', 'n1': r'Niveau 1 ?:', 'n2': r'Niveau 2 ?:',
               'n3': r'Niveau 3 ' + free, 'seul': r'Je fais seul\(e\) · exemple[^:]*:'})
    keys = labelled(answers_text, labels)

    def add(kind, index, page, instruction, prompt, answers, **extra):
        c['exercises'].append({'id': f'{code}:exo-{key}-{kind}-{index}', 'doc': doc, 'page': page, 'rule': rule_id,
                               'origin': 'pdf', 'instruction': instruction, 'prompt': prompt, 'answers': answers,
                               'explanation': f'Corrigé du livret, module {module}, page {step_pages[5][0]}.', **extra})

    def reject(kind, why, page):
        level.anomaly(doc, page, f'Séance {number} · {kind}', why + ' Exercice consultable dans la bibliothèque, non noté.')

    # Vrai / Faux.
    vf = numbered(keys.get('vf', ''))
    choices = ['Vrai', 'Faux'] if code == 'a2' else ['Vrai', 'Faux', 'On ne sait pas']
    if statements and len(vf) >= len(statements):
        for i, ((s, p), a) in enumerate(zip(statements, vf), 1):
            a = next((x for x in sorted(choices, key=len, reverse=True) if a.startswith(x)), None)
            if a:
                add('vf', i, p, 'Lis le texte : vrai ou faux ?', s, [a], choices=choices, context=reading)
            else:
                reject('Vrai/Faux', f'Corrigé illisible pour « {s} ».', p)
    else:
        reject('Vrai/Faux', f'{len(statements)} affirmations pour {len(vf)} réponses.', step_pages[1][0])

    # Questions ouvertes (B1).
    for i, ((q, p), a) in enumerate(zip(questions, numbered(keys.get('q', ''))), 1):
        add('q', i, p, 'Réponds à la question puis compare avec le corrigé.', q, [a], open=True, context=reading)

    # Niveaux 1, 2, 3.
    groups = {1: [], 2: [], 3: []}
    instructions = {1: '', 2: '', 3: ''}
    level_no = 0
    for l in L[3]:
        t = l['text']
        m = re.search(r'Niveau (\d)', t)
        if m and re.match(r'^[●▲■]?\s*Niveau', t):
            level_no = int(m.group(1))
            continue
        if not level_no or re.match(r'^(↓|POUR VÉRIFIER|_+$)', t):
            continue
        first = l['segments'][0]['text']
        im = re.match(r'^([1-9])[.]?(?:\s|$)', first)
        if im:
            segs = [dict(s) for s in l['segments']]
            segs[0]['text'] = segs[0]['text'][im.end():].strip()
            groups[level_no].append({'segments': [s for s in segs if s['text']], 'page': l['page']})
        elif groups[level_no]:
            groups[level_no][-1]['segments'] += l['segments']
        else:
            instructions[level_no] = clean(instructions[level_no] + ' ' + re.sub(r'^[✏✍]️?\s*', '', t))

    # Niveau 1 : choix entre deux formes.
    n1 = numbered(keys.get('n1', ''))
    for i, item in enumerate(groups[1], 1):
        segs = [s['text'] for s in item['segments']]
        if code == 'a2':
            # La dernière partie contient « forme A / forme B ».
            joined = ' | '.join(segs)
            last = segs[-1]
            if '/' in last and len(segs) > 1:
                prompt, options = ' '.join(segs[:-1]), [o.strip() for o in last.split('/') if o.strip()]
            else:
                mm = re.match(r'^(.*[.?!])\s+([^.?!]*/.*)$', ' '.join(segs))
                prompt, options = (mm.group(1), [o.strip() for o in mm.group(2).split('/')]) if mm else (joined, [])
        else:
            options = segs[-2:]
            prompt = f' {BLANK} '.join(segs[:-2]) if len(segs) > 3 else (segs[0] if len(segs) == 3 else '')
            if len(segs) == 3 and BLANK not in prompt:
                prompt = f'{BLANK} {prompt}'
        prompt = re.sub(r'[…]{2,}|\.{4,}', BLANK, prompt)
        answer = n1[i - 1] if i <= len(n1) else ''
        norm = lambda s: s.lower().replace('’', "'").strip(' .')
        match = next((o for o in options if norm(o) == norm(answer)), None)
        if prompt and len(options) >= 2 and match:
            add('n1', i, item['page'], clean(instructions[1]) or 'Choisis la bonne forme.', clean(prompt), [match], choices=options)
        else:
            reject('Niveau 1', f'Item {i} non apparié (corrigé « {answer} »).', item['page'])

    # Niveau 2 « remettre dans l'ordre » : le corrigé donne l'ordre final, pas une réponse par ligne.
    if keys.get('ordre'):
        ordered = numbered(keys['ordre'])
        shuffled = [clean(' '.join(s['text'] for s in item['segments']).replace('( )', '').replace('_', '')) for item in groups[2]]
        norm = lambda s: re.sub(r'\W', '', s.lower())
        if sorted(map(norm, shuffled)) == sorted(map(norm, ordered)):
            for i, sentence in enumerate(ordered, 1):
                match = next(x for x in shuffled if norm(x) == norm(sentence))
                add('n2', i, groups[2][0]['page'], 'Remets le récit dans l’ordre.', f'Quelle est la phrase n° {i} ?', [match], choices=shuffled)
        else:
            reject('Niveau 2', 'Phrases à remettre en ordre non appariées.', groups[2][0]['page'])
        groups[2] = []

    # Niveau 2 : à compléter.
    n2 = numbered(keys.get('n2', ''))
    for i, item in enumerate(groups[2], 1):
        prompt = f' {BLANK} '.join(s['text'] for s in item['segments'])
        prompt = re.sub(r'(?:…\s*){2,}|\.{4,}|_{3,}', BLANK, prompt)
        prompt = re.sub(rf'(?:{BLANK}\s*){{2,}}', BLANK + ' ', prompt)
        prompt = re.sub(rf'{BLANK}(?=\w)', BLANK + ' ', prompt)
        raw = [s['text'] for s in item['segments']]
        # Un blanc en fin de ligne n'a pas de texte après lui : on l'ajoute après le verbe ou la flèche.
        if BLANK not in prompt:
            prompt = f'{prompt} {BLANK}'
        elif re.search(r'(→|\([^)]*\))\s*[.?!]?$', prompt):
            prompt = re.sub(r'\s*([.?!]?)$', rf' {BLANK}\1', prompt)
        answer = n2[i - 1] if i <= len(n2) else ''
        blanks = prompt.count(BLANK)
        parts = [p.strip() for p in answer.split(' · ') if p.strip()]
        if not answer:
            reject('Niveau 2', f'Item {i} sans corrigé.', item['page'])
            continue
        if blanks > 1 and len(parts) == blanks:
            accepted = [' ; '.join(parts)]
        elif blanks == 1:
            accepted = [answer]
        else:
            add('n2', i, item['page'], completion(instructions[2]), clean(prompt.replace(BLANK, '…')), [answer], open=True)
            continue
        add('n2', i, item['page'], completion(instructions[2]), clean(prompt), accepted)

    # Niveau 3 et « Je fais seul(e) » : productions libres avec modèle.
    model = keys.get('n3', '')
    n3_instruction = clean(instructions[3] + ' ' + ' '.join(s['text'] for g in groups[3] for s in g['segments']))
    if n3_instruction and model:
        add('n3', 1, step_pages[3][-1], 'Production libre', n3_instruction, [model], open=True)
    seul = keys.get('seul', '')
    situation = []
    on = False
    for l in L[4]:
        t = l['text']
        if re.match(r'^(Situation$|🧭)', t) or 'Situation' == t.strip('🧭 '):
            on = True
            continue
        if re.search(r'^(Pour m’aider|Avant de finir|🔎|DITES|🎙|Nombre de mots)', t):
            on = False
        if on:
            situation.append(re.sub(r'^[✍🧭✏]️?\s*', '', t))
    if situation and seul:
        add('seul', 1, step_pages[4][0], 'Je fais seul(e)', clean(' '.join(situation)), [seul], open=True)
    elif situation:
        reject('Je fais seul(e)', 'Pas de modèle dans le corrigé.', step_pages[4][0])
    else:
        reject('Je fais seul(e)', 'Situation non isolée.', step_pages[4][0])
    for model_text in (model, seul):
        if model_text:
            level.add_sentences(doc, step_pages[5][0], by_step['Je vérifie']['id'], re.sub(r'^\(?exemple\)? ?:?', '', model_text))

    # « Je retiens » (étape 7).
    on = False
    for l in L[6]:
        if 'Je retiens' in l['text'] or 'JE RETIENS' in l['text']:
            on = True
            continue
        if re.search(r'Prochaine séance', l['text']):
            on = False
        if on:
            level.add_expression(doc, l['page'], f'Je retiens · module {module}', l['text'])
            level.add_sentences(doc, l['page'], by_step['Dans ma vie']['id'], l['text'])


# ---------- Contrôle de couverture : comparaison mot à mot avec une seconde extraction (pdftotext) ----------
def tokens(text):
    text = unicodedata.normalize('NFC', text).lower().replace('’', "'")
    return collections.Counter(c for c in text if c.isalnum())


def coverage(level):
    report = []
    for d in level.course['documents']:
        by_page = collections.defaultdict(list)
        for s in level.course['sections']:
            if s['doc'] == d['id']:
                for b in s['blocks']:
                    by_page[b['page']].append(b['text'] if b['type'] == 'text' else ' '.join([*b['head'], *(x for r in b['rows'] for x in r)]))
        total = missing = 0
        gaps = []
        for p in range(1, d['pages'] + 1):
            raw = subprocess.run(['pdftotext', '-f', str(p), '-l', str(p), '-layout', str(SRC / f'{d["id"]}.pdf'), '-'], capture_output=True, text=True).stdout
            kept = [l for l in raw.split('\n') if not re.match(r'^\s*(Page \d+\s*$|Emmaüs Solidarité Compétences|(Séance|Module) \d+ · )', l)
                    and not (len(l) - len(l.lstrip()) > 40 and re.match(r'^\s*(Séance|Module) \d+ · ', l))]
            a, b = tokens('\n'.join(kept)), tokens(' '.join(by_page[p]))
            lost = a - b
            total += sum(a.values())
            missing += sum(lost.values())
            if lost:
                gaps.append({'page': p, 'caracteres': ''.join(lost.elements())[:40]})
        report.append({'doc': d['id'], 'pages': d['pages'], 'caracteres': total, 'ecarts': missing, 'pagesAVerifier': gaps})
    return report


for code in ('a2', 'b1'):
    level = Level(code)
    for module in range(1, 5):
        process(level, module)
    level.course['coverage'] = coverage(level)
    out = ROOT / 'content' / code
    out.mkdir(parents=True, exist_ok=True)
    (out / 'course.json').write_text(json.dumps(level.course, ensure_ascii=False, indent=0), encoding='utf-8')
    k = level.course
    print(code, {n: len(k[n]) for n in ('chapters', 'sections', 'rules', 'words', 'expressions', 'examples', 'exercises', 'anomalies')})
    for r in k['coverage']:
        print('  ', r['doc'], r['pages'], 'car.', r['caracteres'], 'écarts', r['ecarts'], 'pages à vérifier', [g['page'] for g in r['pagesAVerifier']][:15])
    kinds = collections.Counter(e['id'].split('-')[-2] for e in k['exercises'])
    print('  exercices', dict(kinds))
    print('  anomalies', collections.Counter(re.sub(r'\d+', 'N', a['sujet'] + ' | ' + a['note'][:40]) for a in k['anomalies']).most_common(14))
