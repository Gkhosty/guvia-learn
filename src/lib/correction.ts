import { collapse, stripAccents } from './text';

export type ErrorType =
  | 'majuscule' | 'accent' | 'homophone' | 'accord' | 'conjugaison'
  | 'orthographe' | 'ponctuation' | 'mot-oublie' | 'mot-ajoute';

export interface Diff { given: string; expected: string; type: ErrorType | null; detail: string }
export interface Correction { correct: boolean; expected: string; diffs: Diff[]; errors: ErrorType[] }

export const ERROR_LABELS: Record<ErrorType, string> = {
  majuscule: 'Majuscule', accent: 'Accent', homophone: 'Homophone', accord: 'Accord (probable)',
  conjugaison: 'Conjugaison (probable)', orthographe: 'Orthographe', ponctuation: 'Ponctuation',
  'mot-oublie': 'Mot oublié', 'mot-ajoute': 'Mot ajouté',
};

const HOMOPHONES = [
  ['a', 'à'], ['et', 'est'], ['ou', 'où'], ['on', 'ont'], ['son', 'sont'], ['ce', 'se'], ["c'", "s'"],
  ['ces', 'ses'], ['leur', 'leurs'], ['la', 'là'], ['peu', 'peut'],
];
const VERB_ENDING = /^(e|es|ent|ons|ez|ais|ait|ions|iez|aient|ai|as|a|ont|é|ée|és|ées|er|is|it|u|s|t|x)$/;
const PUNCT = /^[^\p{L}\p{N}]+$/u;

export const tokenize = (s: string) =>
  collapse(s).match(/[\p{L}\p{N}]+'|[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*|[^\s\p{L}\p{N}]/gu) ?? [];

function levenshtein(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length]!;
}

/** Détail des lettres en trop / manquantes, après retrait du préfixe et du suffixe communs. */
export function letterDetail(given: string, expected: string): string {
  let start = 0;
  while (start < given.length && given[start] === expected[start]) start++;
  let end = 0;
  while (end < given.length - start && end < expected.length - start && given.at(-1 - end) === expected.at(-1 - end)) end++;
  const extra = given.slice(start, given.length - end);
  const missing = expected.slice(start, expected.length - end);
  if (extra && missing) return `« ${extra} » au lieu de « ${missing} »`;
  if (missing) return `Il manque « ${missing} »`;
  return extra ? `« ${extra} » est en trop` : '';
}

function classify(given: string, expected: string): { type: ErrorType; detail: string } {
  if (PUNCT.test(expected) || PUNCT.test(given)) return { type: 'ponctuation', detail: `Attendu « ${expected} »` };
  const g = given.toLowerCase();
  const e = expected.toLowerCase();
  if (g === e) return { type: 'majuscule', detail: `Attendu « ${expected} »` };
  if (HOMOPHONES.some((pair) => pair.includes(g) && pair.includes(e))) {
    return { type: 'homophone', detail: `« ${given} » et « ${expected} » se prononcent de façon proche (p. 16 du cours).` };
  }
  if (stripAccents(g) === stripAccents(e)) return { type: 'accent', detail: `Vérifie les accents : « ${expected} »` };
  let p = 0;
  while (p < g.length && g[p] === e[p]) p++;
  const [endG, endE] = [g.slice(p), e.slice(p)];
  if (p >= 2 && /^(|e|s|es)$/.test(endG) && /^(|e|s|es)$/.test(endE)) return { type: 'accord', detail: letterDetail(g, e) };
  if (p >= 2 && (!endG || VERB_ENDING.test(endG)) && (!endE || VERB_ENDING.test(endE))) {
    return { type: 'conjugaison', detail: letterDetail(g, e) };
  }
  return { type: 'orthographe', detail: letterDetail(g, e) };
}

/** Alignement mot à mot (distance d'édition pondérée par la ressemblance des mots). */
function align(given: string[], expected: string[]): Diff[] {
  const sub = (a: string, b: string) =>
    a === b ? 0 : PUNCT.test(a) !== PUNCT.test(b) ? 3 : 0.5 + levenshtein(a.toLowerCase(), b.toLowerCase()) / Math.max(a.length, b.length);
  const n = given.length;
  const m = expected.length;
  const cost = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      cost[i]![j] = Math.min(cost[i - 1]![j]! + 1, cost[i]![j - 1]! + 1, cost[i - 1]![j - 1]! + sub(given[i - 1]!, expected[j - 1]!));
    }
  }
  const out: Diff[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const g = given[i - 1];
    const e = expected[j - 1];
    if (i > 0 && j > 0 && cost[i]![j] === cost[i - 1]![j - 1]! + sub(g!, e!)) {
      out.push(g === e ? { given: g!, expected: e!, type: null, detail: '' } : { given: g!, expected: e!, ...classify(g!, e!) });
      i--; j--;
    } else if (j > 0 && cost[i]![j] === cost[i]![j - 1]! + 1) {
      out.push({ given: '', expected: e!, type: PUNCT.test(e!) ? 'ponctuation' : 'mot-oublie', detail: `Il manque « ${e} »` });
      j--;
    } else {
      out.push({ given: g!, expected: '', type: PUNCT.test(g!) ? 'ponctuation' : 'mot-ajoute', detail: `« ${g} » est en trop` });
      i--;
    }
  }
  return out.reverse();
}

/**
 * Compare la réponse à toutes les variantes acceptées et garde la plus proche.
 * `lenient` ignore la casse initiale et le point final (réponses courtes d'exercice).
 */
export function correct(given: string, accepted: string[], lenient = false): Correction {
  const prepare = (s: string) => {
    const c = collapse(s);
    return lenient ? c.replace(/[.\s]+$/, '').replace(/^./, (x) => x.toLowerCase()) : c;
  };
  const results = accepted.map((expected) => {
    const diffs = align(tokenize(prepare(given)), tokenize(prepare(expected)));
    const errors = diffs.flatMap((d) => (d.type ? [d.type] : []));
    return { correct: errors.length === 0, expected, diffs, errors };
  });
  return results.reduce((best, r) => (r.errors.length < best.errors.length ? r : best));
}
