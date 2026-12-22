import type { AvailableLevel } from './levels';
import { countWords } from './text';
import type { Course, Exercise, Rule, Section, Word } from './types';

export interface Sentence { id: string; page: number; text: string; chapter: string }
export type Content = ReturnType<typeof createContent>;

/** Phrases utilisables telles quelles en frappe et en dictée (sans flèches, parenthèses ni trous). */
const usable = (text: string) => /^[\p{Lu}]/u.test(text) && /[.!?]$/.test(text) && !/[→(\[\/]|\.\.\./.test(text);

/** Index d'un niveau. Les moteurs d'exercices ne connaissent que cet objet. */
export function createContent(level: AvailableLevel, course: Course) {
  const wordById = new Map(course.words.map((w) => [w.id, w]));
  const exerciseById = new Map(course.exercises.map((e) => [e.id, e]));
  const ruleById = new Map(course.rules.map((r) => [r.id, r]));
  const sectionById = new Map(course.sections.map((s) => [s.id, s]));
  const chapterOfPage = (page: number) => course.sections.find((s) => s.blocks.some((b) => b.page === page))!.chapter;

  const examples: Sentence[] = course.examples.map((e) => ({
    id: e.id, page: e.page, text: e.text, chapter: e.doc ?? sectionById.get(e.section)!.chapter,
  }));
  // B2 : les expressions rédigées en phrases sont aussi dictables. A2/B1 : les phrases sont déjà dans `examples`.
  const expressions: Sentence[] = level === 'b2'
    ? course.expressions.map((e) => ({ id: e.id, page: e.page, text: e.text, chapter: chapterOfPage(e.page) }))
    : [];
  // A2/B1 : les textes modèles des corrigés servent de paragraphes (les phrases isolées sont courtes).
  const paragraphs: Sentence[] = level === 'b2' ? [] : course.exercises
    .filter((e) => e.id.includes('-seul-') && !/[·→…_☐]/.test(e.answers[0]!) && countWords(e.answers[0]!) >= 20)
    .map((e) => ({ id: `${e.id}-par`, page: e.page, text: e.answers[0]!, chapter: e.doc! }));

  const sentences = [...examples, ...expressions]
    .filter((s) => usable(s.text))
    .filter((s, i, all) => all.findIndex((o) => o.text === s.text) === i)
    .concat(paragraphs);
  const sentenceById = new Map(sentences.map((s) => [s.id, s]));

  function ruleSections(rule: Rule): Section[] {
    if (rule.sectionIds) return rule.sectionIds.map((id) => sectionById.get(id)!);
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

  const chapterOf = (itemId: string): string => {
    const word = wordById.get(itemId);
    if (word) return word.doc ?? 'ch4';
    const exercise = exerciseById.get(itemId);
    if (exercise) return ruleById.get(exercise.rule)!.chapter;
    return sentenceById.get(itemId)?.chapter ?? '';
  };

  return {
    level, course, wordById, exerciseById, sentences, sentenceById, ruleSections, chapterOf,
    ruleExercises: (ruleId: string): Exercise[] => course.exercises.filter((e) => e.rule === ruleId),
    trackedIds: [...course.words.map((w) => w.id), ...course.exercises.map((e) => e.id), ...sentences.map((s) => s.id)],
    /** Tranches de longueur (en mots) des paragraphes : les livrets A2/B1 n'ont pas de phrases de plus de 30 mots. */
    ranges: {
      courtes: [1, 7], longues: [8, level === 'b2' ? 30 : 19], paragraphes: [level === 'b2' ? 31 : 20, 999],
    } as Record<'courtes' | 'longues' | 'paragraphes', [number, number]>,
  };
}

/** Variantes acceptées : sans la mention entre parenthèses, et chacun des synonymes séparés par « · ». */
export const wordAnswers = (w: Word) => [
  ...new Set([w.word, w.word.replace(/\s*\([^)]*\)/g, ''), ...(w.word.includes(' · ') ? w.word.split(' · ') : [])]),
];
