export type Block =
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'list'; items: string[] }
  | { id: string; type: 'table'; head: string[]; rows: string[][] };

export interface Section { id: string; chapter: string; title: string; page: number; doc?: string; seance?: number; blocks: (Block & { page: number })[] }
export interface Chapter { id: string; title: string; page: number }
export interface Example { id: string; page: number; section: string; text: string; doc?: string }
export interface Word {
  id: string; page: number; word: string; theme: string; doc?: string;
  /** Définition présente dans le document source (A2, B1). */
  definition?: string;
  added?: { category: string; gender: string; plural: string; definition: string; example: string };
}
export interface Expression { id: string; page: number; theme: string; text: string; doc?: string }
export interface Rule { id: string; page: number; chapter: string; title: string; doc?: string; sectionIds?: string[]; seance?: string }
export interface Exercise {
  id: string; page: number; rule: string; origin: 'pdf' | 'genere';
  instruction: string; prompt: string; answers: string[]; explanation: string; doc?: string;
  /** Réponse à choisir parmi des propositions. */
  choices?: string[];
  /** Texte à lire pour répondre. */
  context?: string;
  /** Production libre : modèle affiché puis auto-évaluation. */
  open?: boolean;
}
export interface Course {
  id: string; titre: string; niveau: string; pages: number;
  chapters: Chapter[]; sections: Section[]; rules: Rule[]; words: Word[]; expressions: Expression[];
  examples: Example[]; exercises: Exercise[];
  anomalies: { page: number; sujet: string; note: string; doc?: string }[];
  documents?: { id: string; title: string; pages: number }[];
  coverage?: { doc: string; pages: number; caracteres: number; ecarts: number }[];
}

export type Mode = 'frappe' | 'dictee' | 'vocabulaire' | 'grammaire' | 'revision';
export type Device = 'physique' | 'tactile';
// `rev` : date de restauration d'un événement ; prime sur `ts` face à une réinitialisation.
export interface Attempt {
  id: string; ts: number; rev?: number; itemId: string; mode: Mode; correct: boolean;
  given: string; expected: string; errors: string[];
}
export interface Session {
  id: string; ts: number; rev?: number; mode: Mode; durationMs: number; device: Device;
  wpm: number | null; accuracy: number; wordsCorrect: number; errorCount: number;
  /** Absent sur les séances enregistrées avant l'ajout des niveaux : elles sont en B2. */
  level?: string;
}
export interface Progress { resetAt: number; attempts: Attempt[]; sessions: Session[] }
