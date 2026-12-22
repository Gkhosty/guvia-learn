import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import type { Block, Course, Section } from '../src/lib/types';

const dir = 'content/delf-b2';
const read = (f: string) => readFileSync(`${dir}/${f}`, 'utf8');
const lines = (f: string) => read(f).split('\n').filter(Boolean).map((l) => l.split('|'));
const pad = (n: number) => String(n).padStart(2, '0');
const slug = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const course: Course = {
  ...JSON.parse(read('meta.json')),
  chapters: [], sections: [], rules: [], words: [], expressions: [], examples: [], exercises: [],
  anomalies: JSON.parse(read('anomalies.json')),
};

let page = 0;
let count = 0;
let section: Section | undefined;
let theme = '';
let table: (Block & { type: 'table'; page: number }) | undefined;
let list: (Block & { type: 'list'; page: number }) | undefined;

const nextId = () => `p${pad(page)}-b${pad(++count)}`;
const openSection = (title: string, chapter: string) => {
  section = { id: `s${course.sections.length + 1}`, chapter, title, page, blocks: [] };
  course.sections.push(section);
  table = list = undefined;
};
const chapterId = () => course.chapters.at(-1)?.id ?? 'ch0';

function collectExamples(text: string) {
  for (const m of text.replace(/\*\*[^*]+\*\*/g, "").matchAll(/\*([^*]+)\*/g)) {
    const n = course.examples.filter((e) => e.page === page).length + 1;
    course.examples.push({ id: `ex-p${pad(page)}-${pad(n)}`, page, section: section!.id, text: m[1]!.trim() });
  }
}
function addExpression(text: string, th: string) {
  const n = course.expressions.filter((e) => e.page === page).length + 1;
  course.expressions.push({ id: `expr-p${pad(page)}-${pad(n)}`, page, theme: th, text: text.trim() });
}
// Découpe sur les virgules et « / » hors parenthèses.
const splitItems = (s: string) =>
  s.split(/(?:,| \/ )(?![^()]*\))/).map((w) => w.trim()).filter(Boolean);

for (const raw of read('cours.md').split('\n')) {
  const line = raw.trim();
  const marker = line.match(/^@page (\d+)$/);
  if (marker) { page = Number(marker[1]); count = 0; table = list = undefined; continue; }
  if (!line) { table = list = undefined; continue; }
  if (!section) openSection('Couverture', 'ch0');

  if (line.startsWith('# ')) {
    const title = line.slice(2);
    const num = title.match(/^(\d+)\./)![1]!;
    course.chapters.push({ id: `ch${num}`, title, page });
    openSection(title, `ch${num}`);
    continue;
  }
  if (line.startsWith('#')) { theme = line.replace(/^#+ /, ''); openSection(theme, chapterId()); continue; }

  collectExamples(line);
  if (line.startsWith('|')) {
    const cells = line.slice(1).split('|').map((c) => c.replaceAll('\\\\', '\n').trim());
    if (!table) {
      table = { id: nextId(), type: 'table', page, head: cells, rows: [] };
      section!.blocks.push(table);
    } else {
      table.rows.push(cells);
      // Tableaux dont les cellules sont des expressions à mémoriser.
      const [first = '', second = ''] = cells;
      const h = table.head.join('|');
      if (h === 'Fonction|Expressions' || h === 'Fonction|Connecteurs|Remarque') splitItems(second).forEach((e) => addExpression(e, first));
      if (h === 'Fonction|Formules' || h === 'Situation|Phrases utiles') second.split(' / ').forEach((e) => addExpression(e, first));
      if (h === 'Partie|Contenu|Phrases utiles') cells[2]!.split(' / ').forEach((e) => addExpression(e, first));
    }
    continue;
  }
  table = undefined;
  if (/^(- |\d+\. )/.test(line)) {
    if (!list) { list = { id: nextId(), type: 'list', page, items: [] }; section!.blocks.push(list); }
    list.items.push(line.replace(/^- /, ''));
    continue;
  }
  list = undefined;
  section!.blocks.push({ id: nextId(), type: 'text', page, text: line });
  if (line.startsWith('Mots : ')) {
    for (const word of splitItems(line.slice(7))) {
      const n = course.words.filter((w) => w.page === page).length + 1;
      course.words.push({ id: `mot-p${pad(page)}-${pad(n)}`, page, word, theme });
    }
  }
  // La liste d'expressions de l'éducation est à la page suivante : le thème reste courant.
  if (line.startsWith('Idées / expressions : ')) {
    for (const m of line.matchAll(/\*([^*]+)\*/g)) addExpression(m[1]!, theme);
  }
}

// Règles : sections de grammaire, connecteurs et orthographe.
const ruleKey = new Map<string, string>();
for (const s of course.sections) {
  const num = s.title.match(/^2\.(\d+)/);
  if (s.chapter === 'ch2' && num) {
    ruleKey.set(`2.${num[1]}`, `regle-2-${num[1]}`);
    course.rules.push({ id: `regle-2-${num[1]}`, page: s.page, chapter: 'ch2', title: s.title });
  }
}
const connect = course.sections.find((s) => s.chapter === 'ch3')!;
ruleKey.set('3', 'regle-3');
course.rules.push({ id: 'regle-3', page: connect.page, chapter: 'ch3', title: connect.title });
const spelling = course.sections.find((s) => s.title.startsWith("Les erreurs d'orthographe"))!;
ruleKey.set('orthographe', 'regle-orthographe');
course.rules.push({ id: 'regle-orthographe', page: spelling.page, chapter: spelling.chapter, title: spelling.title });

for (const [file, origin] of [['exercices.psv', 'pdf'], ['generes.psv', 'genere']] as const) {
  for (const cols of lines(file)) {
    const [num, p, key, instruction, prompt, answers, explanation] = cols as string[];
    const rule = ruleKey.get(key!);
    if (cols.length !== 7 || !rule) throw new Error(`Exercice invalide ${file}: ${cols.join('|')}`);
    course.exercises.push({
      id: origin === 'pdf' ? `exo-${pad(Number(num))}` : `gen-${num}`,
      page: Number(p), rule, origin, instruction: instruction!, prompt: prompt!,
      answers: answers!.split('~~'), explanation: explanation!,
    });
  }
}

const extras = new Map<string, string[][]>();
for (const cols of lines('complements.psv')) extras.set(cols[0]!, [...(extras.get(cols[0]!) ?? []), cols]);
for (const w of course.words) {
  const cols = extras.get(w.word)?.shift();
  if (!cols) throw new Error(`Complément manquant : ${w.word}`);
  const [, category, gender, plural, definition, example] = cols as string[];
  w.added = { category: category!, gender: gender!, plural: plural!, definition: definition!, example: example! };
}

const ids = [course.words, course.expressions, course.examples, course.exercises, course.rules, course.sections.flatMap((s) => s.blocks)]
  .flat().map((x) => x.id);
if (new Set(ids).size !== ids.length) throw new Error('Identifiants en double');
for (let p = 1; p <= course.pages; p++) {
  if (!course.sections.some((s) => s.blocks.some((b) => b.page === p))) throw new Error(`Page ${p} sans contenu`);
}

mkdirSync('src/data', { recursive: true });
writeFileSync('src/data/delf-b2.json', JSON.stringify(course));

const pdfEx = course.exercises.filter((e) => e.origin === 'pdf').length;
writeFileSync('docs/rapport-couverture.md', `# Rapport de couverture du PDF

- Pages analysées : ${course.pages} / ${course.pages}
- Chapitres : ${course.chapters.length}
${course.chapters.map((c) => `  - ${c.title} (p. ${c.page})`).join('\n')}
- Blocs de contenu : ${course.sections.flatMap((s) => s.blocks).length}
- Mots de vocabulaire : ${course.words.length}
- Expressions et formules : ${course.expressions.length}
- Règles : ${course.rules.length}
- Exemples et phrases modèles : ${course.examples.length}
- Exercices du PDF avec corrigés : ${pdfEx} / 28
- Exercices générés (hors PDF) : ${course.exercises.length - pdfEx}
- Problèmes de lecture : aucun. Le PDF contient une couche texte complète ; seuls deux mots sont coupés par la mise en page (p. 3 et 4).
- Contrôle : comparaison mot à mot de chaque page (\`scripts/verify-coverage.py\`) ; deux écarts attendus, dus à ces coupures.

## Éléments non interactifs
Les conseils de méthode, modèles, sujets d'oral et le planning sont intégralement consultables dans la bibliothèque, sans exercice noté.

## Points signalés
${course.anomalies.map((a) => `- ${a.page ? `p. ${a.page}` : 'Général'} – ${a.sujet} : ${a.note}`).join('\n')}

## Pages
| Page | Blocs | Mots | Exemples | Exercices |
|---|---|---|---|---|
${Array.from({ length: course.pages }, (_, i) => i + 1).map((p) => `| ${p} | ${course.sections.flatMap((s) => s.blocks).filter((b) => b.page === p).length} | ${course.words.filter((w) => w.page === p).length} | ${course.examples.filter((e) => e.page === p).length} | ${course.exercises.filter((e) => e.page === p && e.origin === 'pdf').length} |`).join('\n')}
`);
console.log(`mots ${course.words.length}, expressions ${course.expressions.length}, règles ${course.rules.length}, exemples ${course.examples.length}, exercices ${course.exercises.length}`);

// ---------- Niveaux A2 et B1 (JSON produit par scripts/extract-livrets.py) ----------
const livrets = (['a2', 'b1'] as const).map((level) => {
  const data = JSON.parse(readFileSync(`content/${level}/course.json`, 'utf8')) as Course;
  const all = [data.words, data.expressions, data.examples, data.exercises, data.rules, data.sections, data.sections.flatMap((s) => s.blocks)]
    .flat().map((x) => x.id);
  if (new Set(all).size !== all.length) throw new Error(`${level} : identifiants en double`);
  if (all.some((id) => !id.startsWith(level) || id.length > 60)) throw new Error(`${level} : identifiant hors format`);
  for (const e of data.exercises) {
    if (!e.answers[0]) throw new Error(`${level} : ${e.id} sans corrigé`);
    if (e.choices && !e.choices.includes(e.answers[0])) throw new Error(`${level} : ${e.id}, corrigé absent des propositions`);
  }
  writeFileSync(`src/data/${level}.json`, JSON.stringify(data));
  writeFileSync(`docs/rapport-couverture-${level}.md`, reportFor(data));
  return [level, data] as const;
});

function reportFor(d: Course): string {
  const blocks = d.sections.flatMap((s) => s.blocks);
  const count = (suffix: string) => d.exercises.filter((e) => e.id.includes(`-${suffix}-`)).length;
  return `# Rapport de couverture ${d.niveau}

- Documents : ${d.documents!.length}
- Pages analysées : ${d.coverage!.reduce((n, c) => n + c.pages, 0)} / ${d.pages}
- Chapitres (modules) : ${d.chapters.length} ; séances : ${d.rules.length}
${d.chapters.map((c) => `  - ${c.title}`).join('\n')}
- Blocs de contenu : ${blocks.length}
- Mots de vocabulaire avec définition du document : ${d.words.length}
- Expressions et « mots à connaître » : ${d.expressions.length}
- Règles (une par séance) : ${d.rules.length}
- Exemples et phrases : ${d.examples.length}
- Exercices notés, avec corrigés du document : ${d.exercises.length}
  - Vrai/Faux : ${count('vf')} ; compréhension ouverte : ${count('q')} ; niveau 1 : ${count('n1')} ; niveau 2 : ${count('n2')} ; niveau 3 : ${count('n3')} ; « Je fais seul(e) » : ${count('seul')}
- Exercices générés : 0

## Contrôle de couverture
Comparaison, page par page, des caractères (lettres et chiffres) avec une seconde extraction (pdftotext), hors en-têtes et pieds de page répétés.

| Document | Pages | Caractères contrôlés | Caractères manquants |
|---|---|---|---|
${d.coverage!.map((c) => `| ${c.doc} | ${c.pages} | ${c.caracteres} | ${c.ecarts} |`).join('\n')}

Ce contrôle prouve que le texte est présent, pas que la mise en page des tableaux et encadrés est identique à l'original. Les images et pictogrammes ne sont pas repris.

## Éléments restants (consultables dans la bibliothèque, non notés)
${d.anomalies.map((a) => `- ${a.doc}, p. ${a.page} – ${a.sujet} : ${a.note}`).join('\n') || '- Aucun'}
`;
}

// Résumé léger : l'accueil affiche la progression des niveaux sans télécharger leurs contenus.
const summarize = async () => {
  const { createContent } = await import('../src/lib/content');
  const summary = Object.fromEntries([...livrets, ['b2', course] as const].map(([level, data]) => {
    const content = createContent(level, data);
    return [level, {
      total: content.trackedIds.length,
      ids: level === 'b2' ? content.trackedIds : undefined,
      chapters: data.chapters.filter((c) => data.rules.some((r) => r.chapter === c.id)).map((c) => ({
        id: c.id, title: c.title,
        exercises: data.exercises.filter((e) => !e.open && data.rules.find((r) => r.id === e.rule)!.chapter === c.id).map((e) => e.id),
      })),
      rules: data.rules.map((r) => ({ title: r.title, exercises: content.ruleExercises(r.id).map((e) => e.id) })),
    }];
  }));
  writeFileSync('src/data/summary.json', JSON.stringify(summary));
};
await summarize();
