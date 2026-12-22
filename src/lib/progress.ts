import type { Attempt, Progress, Session } from './types';

export const EMPTY: Progress = { resetAt: 0, attempts: [], sessions: [] };

type Event = { id: string; ts: number; rev?: number };
export const effectiveTs = (e: Event) => e.rev ?? e.ts;

const union = <T extends Event>(a: T[], b: T[], resetAt: number) =>
  [...new Map([...a, ...b].filter((x) => effectiveTs(x) > resetAt).map((x) => [x.id, x])).values()].sort((x, y) => x.ts - y.ts);

/** Fusion idempotente : les événements sont immuables, la réinitialisation la plus récente l'emporte. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const resetAt = Math.max(a.resetAt, b.resetAt);
  return { resetAt, attempts: union(a.attempts, b.attempts, resetAt), sessions: union(a.sessions, b.sessions, resetAt) };
}

/**
 * Prépare l'import d'une sauvegarde : un import ajoute, il ne supprime jamais. La réinitialisation du
 * fichier est donc ignorée, et les événements antérieurs à un effacement local sont restaurés sous un
 * identifiant dérivé (importer deux fois le même fichier ne crée pas de doublon).
 */
export function restore(backup: Progress, resetAt: number, now: number): Progress {
  const revive = <T extends Event>(e: T): T =>
    effectiveTs(e) > resetAt ? e : { ...e, id: `${e.id.split('~')[0]}~${resetAt}`.slice(0, 64), rev: Math.max(now, resetAt + 1) };
  return { resetAt, attempts: backup.attempts.map(revive), sessions: backup.sessions.map(revive) };
}

const str = (v: unknown, max = 2000): v is string => typeof v === 'string' && v.length <= max;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const MODES = ['frappe', 'dictee', 'vocabulaire', 'grammaire', 'revision'];
const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

export function isAttempt(v: unknown): v is Attempt {
  const a = obj(v);
  return str(a.id, 64) && num(a.ts) && (a.rev === undefined || num(a.rev)) && str(a.itemId, 64) && MODES.includes(a.mode as string) &&
    typeof a.correct === 'boolean' && str(a.given) && str(a.expected) &&
    Array.isArray(a.errors) && a.errors.length <= 200 && a.errors.every((e) => str(e, 32));
}

export function isSession(v: unknown): v is Session {
  const s = obj(v);
  return str(s.id, 64) && num(s.ts) && (s.rev === undefined || num(s.rev)) && MODES.includes(s.mode as string) && num(s.durationMs) &&
    (s.device === 'physique' || s.device === 'tactile') && (s.wpm === null || num(s.wpm)) &&
    num(s.accuracy) && num(s.wordsCorrect) && num(s.errorCount) && (s.level === undefined || str(s.level, 2));
}

/** Valide un fichier de sauvegarde : une donnée invalide fait échouer tout l'import. */
export function parseBackup(json: string): Progress {
  const data = obj(JSON.parse(json));
  if (!num(data.resetAt) || !Array.isArray(data.attempts) || !Array.isArray(data.sessions) ||
      !data.attempts.every(isAttempt) || !data.sessions.every(isSession)) {
    throw new Error('Ce fichier n’est pas une sauvegarde valide.');
  }
  return { resetAt: data.resetAt, attempts: data.attempts, sessions: data.sessions };
}
