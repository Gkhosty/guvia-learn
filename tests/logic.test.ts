import { countWords } from '@/lib/text';
import { isSession } from '@/lib/progress';
import { levelOfItem, levelOfSession } from '@/lib/levels';
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { correct } from '@/lib/correction';
import { createContent } from '@/lib/content';
import b2Data from '@/data/delf-b2.json';
import a2Data from '@/data/a2.json';
import b1Data from '@/data/b1.json';
import type { Course } from '@/lib/types';
import { mergeProgress, parseBackup, restore } from '@/lib/progress';
import { segment } from '@/lib/speech';
import { buildCards, statusOf } from '@/lib/srs';
import { buckets, streak, todayMs, typingStats } from '@/lib/stats';
import { isSyncRequest, migrate, sync, type Query } from '@/lib/sync-server';
import { countKeystrokes, wordSpans, wpm } from '@/lib/typing';
import type { Attempt, Session } from '@/lib/types';

const DAY = 86_400_000;
const T0 = new Date(2026, 0, 5, 10).getTime();
const attempt = (ts: number, ok: boolean, id = `${ts}`): Attempt =>
  ({ id, ts, itemId: 'x', mode: 'grammaire', correct: ok, given: 'a', expected: 'a', errors: [] });
const session = (p: Partial<Session>): Session =>
  ({ id: 's', ts: T0, mode: 'frappe', durationMs: 60000, device: 'physique', wpm: 40, accuracy: 90, wordsCorrect: 10, errorCount: 1, ...p });

const { course, ruleExercises, ruleSections, sentences } = createContent('b2', b2Data as Course);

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
  it('ne supprime rien quand la sauvegarde a été remise à zéro plus récemment', () => {
    const local = { resetAt: 0, attempts: [attempt(10, true)], sessions: [] };
    for (const resetAt of [20, 1e15]) {
      const merged = mergeProgress(local, restore({ resetAt, attempts: [], sessions: [] }, local.resetAt, 30));
      expect(merged.attempts).toHaveLength(1);
      expect(merged.resetAt).toBe(0);
    }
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

describe('niveaux A2/B1', () => {
  const b2 = createContent('b2', b2Data as Course);
  const levels = [createContent('a2', a2Data as unknown as Course), createContent('b1', b1Data as unknown as Course)];

  it('garde les identifiants B2 sans préfixe et préfixe les autres', () => {
    expect(b2.trackedIds.every((id) => levelOfItem(id) === 'b2' && !id.includes(':'))).toBe(true);
    for (const c of levels) expect(c.trackedIds.every((id) => levelOfItem(id) === c.level && id.length <= 64)).toBe(true);
  });

  it('accepte le corrigé de chaque exercice saisi', () => {
    for (const c of levels) {
      const refused = c.course.exercises.filter((e) => !e.open && !e.choices && !correct(e.answers[0]!, e.answers, true).correct);
      expect(refused.map((e) => e.id)).toEqual([]);
    }
  });

  it('a autant de champs que de parties dans le corrigé', () => {
    for (const c of levels) {
      const wrong = c.course.exercises.filter((e) => !e.open && !e.choices)
        .filter((e) => { const blanks = e.prompt.split('___').length - 1; return blanks < 1 || (blanks > 1 && e.answers[0]!.split(' ; ').length !== blanks); });
      expect(wrong.map((e) => `${e.id} ${e.prompt} ${e.answers}`)).toEqual([]);
    }
  });

  it('a une règle non vide par séance et des textes pour chaque longueur de dictée', () => {
    for (const c of levels) {
      expect(c.course.rules).toHaveLength(48);
      for (const r of c.course.rules) {
        expect(c.ruleExercises(r.id).length).toBeGreaterThan(0);
        expect(c.ruleSections(r).flatMap((s) => s.blocks).length).toBeGreaterThan(0);
      }
      for (const [min, max] of Object.values(c.ranges)) {
        expect(c.sentences.filter((s) => countWords(s.text) >= min && countWords(s.text) <= max).length).toBeGreaterThan(5);
      }
      expect(c.trackedIds.every((id) => c.chapterOf(id) !== '')).toBe(true);
    }
  });

  it('accepte les séances anciennes (sans niveau) et nouvelles', () => {
    const old = { id: 'x', ts: 1, mode: 'frappe', durationMs: 1, device: 'physique', wpm: 1, accuracy: 1, wordsCorrect: 1, errorCount: 0 };
    expect(isSession(old)).toBe(true);
    expect(isSession({ ...old, level: 'a2' })).toBe(true);
    expect(isSession({ ...old, level: 5 })).toBe(false);
    expect(levelOfSession({})).toBe('b2');
  });
});

describe('série de jours et temps du jour', () => {
  const at = (day: number, hour = 10) => new Date(2026, 2, day, hour).getTime();
  const session = (ts: number): Session => ({ id: String(ts), ts, mode: 'dictee', durationMs: 60_000, device: 'tactile', wpm: null, accuracy: 100, wordsCorrect: 1, errorCount: 0 });

  it('compte les jours consécutifs, même à travers le changement d’heure', () => {
    const sessions = [27, 28, 29, 30].map((d) => session(at(d)));
    expect(streak(sessions, at(30, 23))).toBe(4);
    expect(streak(sessions, at(31, 1))).toBe(4);
  });
  it('retombe à zéro après un jour complet sans séance', () => {
    expect(streak([session(at(10))], at(12))).toBe(0);
    expect(streak([], at(12))).toBe(0);
  });
  it('additionne seulement les séances du jour', () => {
    expect(todayMs([session(at(11, 23)), session(at(12, 0)), session(at(12, 9))], at(12, 20))).toBe(120_000);
  });
});
