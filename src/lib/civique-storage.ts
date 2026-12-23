export interface CivicResults { last: Record<string, boolean>; exams: { ts: number; score: number; mixed: boolean }[] }

const KEY = 'fr-b2-civique';
const EMPTY_RESULTS: CivicResults = { last: {}, exams: [] };

export function loadResults(): CivicResults {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as CivicResults | null;
    return v && typeof v.last === 'object' && v.last && Array.isArray(v.exams) ? v : EMPTY_RESULTS;
  } catch {
    return EMPTY_RESULTS;
  }
}

/** Renvoie faux si le navigateur refuse d'écrire (stockage plein ou bloqué). */
export function saveResults(update: (previous: CivicResults) => CivicResults): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(update(loadResults())));
    return true;
  } catch {
    return false;
  }
}

export function clearResults() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Stockage bloqué : il n'y a rien à effacer.
  }
}
