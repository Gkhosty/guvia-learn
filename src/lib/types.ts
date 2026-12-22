export type Block =
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'list'; items: string[] }
  | { id: string; type: 'table'; head: string[]; rows: string[][] };

export interface Section { id: string; chapter: string; title: string; page: number; blocks: (Block & { page: number })[] }
export interface Chapter { id: string; title: string; page: number }
export interface Example { id: string; page: number; section: string; text: string }
export interface Word {
  id: string; page: number; word: string; theme: string;
  added?: { category: string; gender: string; plural: string; definition: string; example: string };
}
export interface Expression { id: string; page: number; theme: string; text: string }
export interface Rule { id: string; page: number; chapter: string; title: string }
export interface Exercise {
  id: string; page: number; rule: string; origin: 'pdf' | 'genere';
  instruction: string; prompt: string; answers: string[]; explanation: string;
}
export interface Course {
  id: string; titre: string; niveau: string; pages: number;
  chapters: Chapter[]; sections: Section[]; rules: Rule[]; words: Word[]; expressions: Expression[];
  examples: Example[]; exercises: Exercise[];
  anomalies: { page: number; sujet: string; note: string }[];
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
}
export interface Progress { resetAt: number; attempts: Attempt[]; sessions: Session[] }
