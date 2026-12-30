import type { Attempt } from './types';

export const INTERVALS = [1, 3, 7, 14];
export type Status = 'nouveau' | 'apprentissage' | 'maitrise' | 'a-reviser';
export interface Card { level: number; due: number; errors: number; total: number }

export const STATUS_LABELS: Record<Status, string> = {
  nouveau: 'Non étudié', apprentissage: 'En apprentissage', maitrise: 'Maîtrisé', 'a-reviser': 'À réviser',
};

function addDays(ts: number, days: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/**
 * Reconstruit l'état de chaque élément à partir de l'historique. Une réussite avant l'échéance
 * ne fait pas monter de niveau (sinon on « maîtrise » un mot en le répétant quatre fois de suite).
 * La frappe est exclue : une faute de clavier n'est pas une lacune.
 */
export function buildCards(attempts: Attempt[]): Map<string, Card> {
  const cards = new Map<string, Card>();
  for (const a of [...attempts].sort((x, y) => x.ts - y.ts)) {
    if (a.mode === 'frappe') continue;
    const c = cards.get(a.itemId) ?? { level: 0, due: 0, errors: 0, total: 0 };
    c.total++;
    if (!a.correct) {
      c.errors++;
      c.level = 0;
      c.due = a.ts;
    } else if (c.level === 0 || a.ts >= c.due) {
      c.level++;
      c.due = addDays(a.ts, INTERVALS[Math.min(c.level, INTERVALS.length) - 1]!);
    }
    cards.set(a.itemId, c);
  }
  return cards;
}

export function statusOf(card: Card | undefined, now: number): Status {
  if (!card) return 'nouveau';
  if (card.due <= now) return 'a-reviser';
  return card.level >= INTERVALS.length ? 'maitrise' : 'apprentissage';
}

/** D'abord les éléments à revoir, puis les nouveaux, puis les réussis dont l'échéance est la plus proche. */
export function byWeakness(cards: Map<string, Card>, now = Date.now()) {
  const rank = (c: Card | undefined) => (!c ? 1 : c.due <= now ? 0 : 2);
  return (a: string, b: string) => {
    const x = cards.get(a);
    const y = cards.get(b);
    return rank(x) - rank(y) || (x?.due ?? 0) - (y?.due ?? 0);
  };
}
