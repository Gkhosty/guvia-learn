import { expect, it } from 'vitest';
import { byWeakness, type Card } from '@/lib/srs';

const card = (due: number): Card => ({ level: 1, due, errors: 1, total: 2 });

it('propose à revoir, puis les nouveaux, puis les réussis par échéance', () => {
  const cards = new Map([['plus-tard', card(300)], ['bientot', card(200)], ['a-revoir', card(50)]]);
  expect(['plus-tard', 'nouveau', 'bientot', 'a-revoir'].sort(byWeakness(cards, 100))).toEqual(['a-revoir', 'nouveau', 'bientot', 'plus-tard']);
});
