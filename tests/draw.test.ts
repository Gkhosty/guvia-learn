import { describe, expect, it } from 'vitest';
import { draw } from '@/lib/draw';

const box = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};
const id = (x: string) => x;

describe('tirage sans répétition', () => {
  it('montre tous les textes avant d’en répéter un, sans doublon immédiat au tour suivant', () => {
    const memory = box();
    const items = ['a', 'b', 'c', 'd', 'e'];
    let previous = '';
    for (let turn = 0; turn < 20; turn++) {
      const cycle = items.map(() => draw('t', items, id, 1, memory)[0]!);
      expect([...cycle].sort()).toEqual(items);
      expect(cycle[0]).not.toBe(previous);
      previous = cycle.at(-1)!;
    }
  });
  it('tire des groupes sans mot en double', () => {
    const memory = box();
    const words = Array.from({ length: 20 }, (_, i) => `m${i}`).concat('m0', 'm1');
    for (let turn = 0; turn < 10; turn++) expect(new Set(draw('w', words, id, 8, memory)).size).toBe(8);
  });
  it('rend toujours le nombre demandé, même avec une petite liste', () => {
    const memory = box();
    for (let turn = 0; turn < 10; turn++) expect(new Set(draw('e', ['a', 'b', 'c', 'd', 'e'], id, 4, memory)).size).toBe(4);
  });
  it('fonctionne même avec une mémoire abîmée', () => {
    const memory = box();
    memory.setItem('fr-b2-vus-t', '{oups');
    expect(draw('t', ['a'], id, 1, memory)).toEqual(['a']);
  });
});
