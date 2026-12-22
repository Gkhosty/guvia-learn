import data from '@/data/delf-b2.json';
import type { Course, Exercise, Rule, Section, Word } from './types';

export const course = data as Course;

export const wordById = new Map(course.words.map((w) => [w.id, w]));
export const exerciseById = new Map(course.exercises.map((e) => [e.id, e]));
export const ruleById = new Map(course.rules.map((r) => [r.id, r]));

/** Phrases du PDF utilisables telles quelles en frappe et en dictée (sans flèches, parenthèses ni trous). */
export const sentences = [...course.examples, ...course.expressions.map((e) => ({ ...e, section: '' }))]
  .filter((s) => /^[\p{Lu}]/u.test(s.text) && /[.!?]$/.test(s.text) && !/[→(\[\/]|\.\.\./.test(s.text))
  .filter((s, i, all) => all.findIndex((o) => o.text === s.text) === i);
export const sentenceById = new Map(sentences.map((s) => [s.id, s]));

export function ruleSections(rule: Rule): Section[] {
  if (rule.id === 'regle-3') return course.sections.filter((s) => s.chapter === 'ch3');
  const start = course.sections.findIndex((s) => s.page === rule.page && s.title === rule.title);
  if (rule.id === 'regle-orthographe') return [course.sections[start]!];
  const out = [course.sections[start]!];
  for (const s of course.sections.slice(start + 1)) {
    if (s.chapter !== rule.chapter || /^\d+\.\d+/.test(s.title)) break;
    out.push(s);
  }
  return out;
}

export const ruleExercises = (ruleId: string): Exercise[] => course.exercises.filter((e) => e.rule === ruleId);

export const chapterOf = (itemId: string): string => {
  if (wordById.has(itemId)) return 'ch4';
  const exercise = exerciseById.get(itemId);
  if (exercise) return ruleById.get(exercise.rule)!.chapter;
  const sentence = sentenceById.get(itemId);
  if (!sentence) return '';
  if (itemId.startsWith('expr-')) return course.sections.find((s) => s.blocks.some((b) => b.page === sentence.page))!.chapter;
  return course.sections.find((s) => s.id === sentence.section)!.chapter;
};

export const trackedIds = [...course.words.map((w) => w.id), ...course.exercises.map((e) => e.id), ...sentences.map((s) => s.id)];

export const wordAnswers = (w: Word) => [...new Set([w.word, w.word.replace(/\s*\([^)]*\)/g, '')])];
