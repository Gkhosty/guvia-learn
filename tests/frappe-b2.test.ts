import { describe, expect, it } from 'vitest';
import extra from '@/data/b2-frappe.json';
import b2 from '@/data/delf-b2.json';
import { createContent } from '@/lib/content';
import { textKey } from '@/lib/draw';
import { countWords } from '@/lib/text';
import type { Course } from '@/lib/types';

const { sentences, ranges } = createContent('b2', b2 as Course);

describe('textes de frappe B2 ajoutés', () => {
  it('ne doublent ni le livret ni eux-mêmes', () => {
    const keys = [...new Set(sentences.map((s) => textKey(s.text))), ...extra.map((x) => textKey(x.text))];
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('sont des phrases longues ou des paragraphes, saisissables au clavier', () => {
    for (const { text } of extra) {
      expect(countWords(text)).toBeGreaterThanOrEqual(ranges.longues[0]!);
      expect(text).toMatch(/^[\p{Lu}].*[.!?]$/u);
      expect(text).not.toMatch(/[’“”…—→]|  /);
    }
  });
});
