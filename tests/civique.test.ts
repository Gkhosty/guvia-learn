import { describe, expect, it } from 'vitest';
import { BOOKLET_EXAM, mixedExam, pickSeries, QUESTIONS, SERIES_SIZE, THEMES, typingText } from '@/lib/civique';
import { textKey } from '@/lib/draw';

describe('test civique', () => {
  it('a des questions complètes et des identifiants uniques', () => {
    const all = [...QUESTIONS, ...BOOKLET_EXAM];
    expect(QUESTIONS).toHaveLength(451);
    expect(new Set(QUESTIONS.map((q) => textKey(q.question))).size).toBe(QUESTIONS.length);
    const official = QUESTIONS.filter((q) => q.source);
    expect(official).toHaveLength(207);
    for (const q of official) expect(q.source).toMatch(/^https:\/\//);
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
    for (const q of all) {
      expect(q.question).not.toBe('');
      expect(q.options.filter(Boolean)).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect([0, 1, 2, 3]).toContain(q.answer);
    }
  });
  it('compose les examens comme l’examen officiel', () => {
    for (const exam of [BOOKLET_EXAM, mixedExam(), mixedExam(() => 0)]) {
      expect(exam).toHaveLength(40);
      for (const t of THEMES) expect(exam.filter((q) => q.theme === t.id)).toHaveLength(t.quota);
      expect(exam.filter((q) => q.situation)).toHaveLength(12);
    }
  });
  it('forme un texte de frappe avec la question et la bonne réponse', () => {
    expect(typingText(QUESTIONS.find((q) => q.id === 'Q1')!)).toBe('Quelle est la devise de la France ? Liberté, Égalité, Fraternité.');
  });
  it('repropose d’abord les questions ratées', () => {
    const missed = QUESTIONS.filter((q) => q.theme === 1).slice(-3).map((q) => q.id);
    const series = pickSeries(1, Object.fromEntries(missed.map((id) => [id, false])));
    expect(series).toHaveLength(SERIES_SIZE);
    expect(series.slice(0, 3).map((q) => q.id).sort()).toEqual([...missed].sort());
  });
});
