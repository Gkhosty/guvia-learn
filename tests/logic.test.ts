import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { correct } from '@/lib/correction';
import { course, ruleExercises, ruleSections, sentences } from '@/lib/content';
import { mergeProgress, parseBackup, restore } from '@/lib/progress';
import { segment } from '@/lib/speech';
import { buildCards, statusOf } from '@/lib/srs';
import { buckets, typingStats } from '@/lib/stats';
import { isSyncRequest, migrate, sync, type Query } from '@/lib/sync-server';
import { countKeystrokes, wordSpans, wpm } from '@/lib/typing';
import type { Attempt, Session } from '@/lib/types';

const DAY = 86_400_000;
const T0 = new Date(2026, 0, 5, 10).getTime();
const attempt = (ts: number, ok: boolean, id = `${ts}`): Attempt =>
  ({ id, ts, itemId: 'x', mode: 'grammaire', correct: ok, given: 'a', expected: 'a', errors: [] });
const session = (p: Partial<Session>): Session =>
  ({ id: 's', ts: T0, mode: 'frappe', durationMs: 60000, device: 'physique', wpm: 40, accuracy: 90, wordsCorrect: 10, errorCount: 1, ...p });

describe('correction', () => {
  const type = (given: string, expected: string) => correct(given, [expected]).errors;
  it('classe les erreurs', () => {
    expect(type('Il est a Paris.', 'Il est à Paris.')).toEqual(['homophone']);
    expect(type('Une ecole', 'Une école')).toEqual(['accent']);
    expect(type('Elle est parti.', 'Elle est partie.')).toEqual(['accord']);
    expect(type('Nous finirez', 'Nous finirons')).toEqual(['conjugaison']);
    expect(type('il vient', 'Il vient')).toEqual(['majuscule']);
    expect(type('Il vient', 'Il vient.')).toEqual(['ponctuation']);
    expect(type('Je ne sais', 'Je ne sais pas')).toEqual(['mot-oublie']);
    expect(type('Je ne sais pas du', 'Je ne sais pas')).toEqual(['mot-ajoute']);
    expect(type('le développment', 'le développement')).toEqual(['orthographe']);
  });
  it('accepte les variantes, l’apostrophe courbe et, en mode souple, le point final', () => {
    expect(correct('Il écoute de la musique en travaillant', ['Il travaille en écoutant de la musique.', 'Il écoute de la musique en travaillant.'], true).correct).toBe(true);
    expect(correct('C’est bon.', ["C'est bon."]).correct).toBe(true);
  });
  it('chaque réponse officielle est acceptée par le correcteur', () => {
    for (const e of course.exercises) for (const a of e.answers) expect(correct(a, e.answers, true).correct, e.id).toBe(true);
  });
});

describe('frappe', () => {
  it('garde les fautes corrigées', () => {
    expect(countKeystrokes('', 'x', 'a')).toEqual({ typed: 1, wrong: 1 });
    expect(countKeystrokes('x', '', 'a')).toEqual({ typed: 0, wrong: 0 });
    expect(countKeystrokes('ac', 'abc', 'abc')).toEqual({ typed: 1, wrong: 0 });
  });
  it('évalue chaque mot', () => {
    expect(wordSpans('le chat dort', 'le chot ').map((w) => w.status)).toEqual(['correct', 'incorrect', 'current']);
  });
  it('calcule les MPM', () => expect(wpm(200, 60000)).toBe(40));
});

describe('répétition espacée', () => {
  it('monte à 1, 3, 7, 14 jours et retombe après une erreur', () => {
    const list = [attempt(T0, true), attempt(T0 + DAY, true), attempt(T0 + 4 * DAY, true), attempt(T0 + 11 * DAY, true)];
    const card = buildCards(list).get('x')!;
    expect(card.level).toBe(4);
    expect(statusOf(card, T0 + 12 * DAY)).toBe('maitrise');
    expect(statusOf(card, T0 + 30 * DAY)).toBe('a-reviser');
    expect(buildCards([...list, attempt(T0 + 12 * DAY, false)]).get('x')!.level).toBe(0);
  });
  it('ignore le bachotage et la frappe', () => {
    expect(buildCards([attempt(T0, true, 'a'), attempt(T0 + 1, true, 'b')]).get('x')!.level).toBe(1);
    expect(buildCards([{ ...attempt(T0, false), mode: 'frappe' }]).size).toBe(0);
  });
});

describe('statistiques et sauvegarde', () => {
  it('sépare tactile et clavier physique', () => {
    const list = [session({}), session({ id: 't', device: 'tactile', wpm: 20 })];
    expect(typingStats(list, 'physique')).toEqual({ average: 40, record: 40, count: 1 });
    expect(buckets(list, 'jour', 'tactile')[0]!.wpm).toBe(20);
  });
  it('fusionne sans doublon et respecte la réinitialisation', () => {
    const a = { resetAt: 0, attempts: [attempt(10, true)], sessions: [] };
    expect(mergeProgress(a, a).attempts).toHaveLength(1);
    expect(mergeProgress(a, { resetAt: 20, attempts: [], sessions: [] }).attempts).toHaveLength(0);
  });
  it('restaure une sauvegarde après un effacement, sans doublon', () => {
    const backup = { resetAt: 0, attempts: [attempt(10, true)], sessions: [] };
    const wiped = { resetAt: 20, attempts: [], sessions: [] };
    const once = mergeProgress(wiped, restore(backup, 20, 30));
    expect(once.attempts).toHaveLength(1);
    expect(once.attempts[0]!.ts).toBe(10);
    expect(mergeProgress(once, restore(backup, 20, 40)).attempts).toHaveLength(1);
  });
  it('refuse une sauvegarde corrompue', () => {
    expect(() => parseBackup('{"resetAt":0,"attempts":[{"id":1}],"sessions":[]}')).toThrow();
  });
});

describe('synchronisation (PostgreSQL réel en mémoire)', () => {
  it('transfère entre deux appareils, sans doublon, et propage la réinitialisation', async () => {
    const pg = new PGlite();
    const query: Query = async (sql, params) => (await pg.query(sql, params)).rows as Record<string, unknown>[];
    await migrate(query);
    const first = { resetAt: 0, cursor: 0, attempts: [attempt(T0, true)], sessions: [session({})] };
    expect(isSyncRequest(first)).toBe(true);
    await sync(query, first);
    await sync(query, first);
    const other = await sync(query, { resetAt: 0, cursor: 0, attempts: [], sessions: [] });
    expect(other.attempts).toHaveLength(1);
    expect(other.sessions).toHaveLength(1);
    const wiped = await sync(query, { resetAt: T0 + 1, cursor: 0, attempts: [], sessions: [] });
    expect(wiped.attempts).toHaveLength(0);
    expect((await sync(query, first)).attempts).toHaveLength(0);
  }, 30_000);
});

describe('intégrité du contenu', () => {
  it('contient les 22 pages, 28 exercices et un complément par mot', () => {
    const pages = new Set(course.sections.flatMap((s) => s.blocks.map((b) => b.page)));
    expect(pages.size).toBe(22);
    expect(course.exercises.filter((e) => e.origin === 'pdf')).toHaveLength(28);
    expect(course.words.every((w) => w.added?.definition)).toBe(true);
  });
  it('chaque règle a des explications et des exercices', () => {
    for (const r of course.rules) {
      expect(ruleSections(r).some((s) => s.blocks.length), r.id).toBe(true);
      expect(ruleExercises(r.id).length, r.id).toBeGreaterThan(0);
    }
  });
  it('fournit assez de phrases, découpables sans perte', () => {
    expect(sentences.length).toBeGreaterThan(80);
    for (const s of sentences) expect(segment(s.text).join(' ').replace(/\s/g, '')).toBe(s.text.replace(/\s/g, ''));
  });
});
