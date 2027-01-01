import data from '@/data/civique.json';
import official from '@/data/civique-officiel.json';
import interview from '@/data/civique-entretien.json';
import type { CivicResults } from './civique-storage';

export interface CivicQuestion { id: string; theme: number; situation: boolean; page: number; question: string; options: string[]; answer: number; /** Question officielle : page qui justifie la réponse proposée (non officielle). */ source?: string }

/** Livret, liste officielle « naturalisation » (réponses proposées par un tiers), puis culture générale pour l'entretien (écrites pour Guvia Learn). */
export const QUESTIONS: CivicQuestion[] = [...data.questions, ...official, ...interview];
export const BOOKLET_EXAM: CivicQuestion[] = data.exam;
export const PASS_SCORE = 32;
export const EXAM_MINUTES = 45;
export const SERIES_SIZE = 10;

/** Pages du livret et répartition des 40 questions de l'examen officiel. */
export const THEMES = [
  { id: 1, title: 'Les valeurs et les symboles', from: 5, to: 19, quota: 11, situations: 4 },
  { id: 2, title: 'Les chefs et le vote', from: 20, to: 33, quota: 6, situations: 2 },
  { id: 3, title: 'Mes droits et mes devoirs', from: 34, to: 49, quota: 11, situations: 4 },
  { id: 4, title: 'Histoire, géographie, culture', from: 50, to: 67, quota: 8, situations: 1 },
  { id: 5, title: 'La vie en France', from: 68, to: 83, quota: 4, situations: 1 },
];

/** Texte à recopier en Frappe : la question suivie de sa bonne réponse, pour mémoriser les deux. */
export const typingText = (q: CivicQuestion) => `${q.question} ${q.options[q.answer]!.replace(/[^.!?…»)]$/, '$&.')}`;

export const shuffle = <T>(list: T[], random = Math.random) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
};

/** Série d'entraînement : d'abord les questions ratées, puis les nouvelles, puis les réussies. */
export function pickSeries(theme: number, last: CivicResults['last'], random = Math.random) {
  const rank = (q: CivicQuestion) => (last[q.id] === false ? 0 : last[q.id] === undefined ? 1 : 2);
  return shuffle(QUESTIONS.filter((q) => q.theme === theme), random).sort((a, b) => rank(a) - rank(b)).slice(0, SERIES_SIZE);
}

/** Examen mélangé : 40 questions dont 12 mises en situation, avec la répartition par thème. */
export function mixedExam(
  random = Math.random,
  take = (_deck: string, pool: CivicQuestion[], count: number) => shuffle(pool, random).slice(0, count),
) {
  return THEMES.flatMap((t) => {
    const pool = QUESTIONS.filter((q) => q.theme === t.id);
    return [
      ...take(`examen-${t.id}`, pool.filter((q) => !q.situation), t.quota - t.situations),
      ...take(`examen-situations-${t.id}`, pool.filter((q) => q.situation), t.situations),
    ];
  });
}
