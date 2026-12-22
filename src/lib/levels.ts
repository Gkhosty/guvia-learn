/**
 * Registre des niveaux. Ajouter C1/C2 : passer `available` à true, ajouter le contenu dans
 * content/<niveau>/ et le chargeur dans lib/content-loader.ts. Aucun autre composant à modifier.
 */
export const LEVELS = [
  { id: 'a2', code: 'A2', label: 'Élémentaire', available: true },
  { id: 'b1', code: 'B1', label: 'Intermédiaire', available: true },
  { id: 'b2', code: 'B2', label: 'Intermédiaire avancé', available: true },
  { id: 'c1', code: 'C1', label: 'Autonome', available: false },
  { id: 'c2', code: 'C2', label: 'Maîtrise', available: false },
] as const;

export type LevelId = (typeof LEVELS)[number]['id'];
export type AvailableLevel = Extract<(typeof LEVELS)[number], { available: true }>['id'];

export const AVAILABLE = LEVELS.filter((l) => l.available).map((l) => l.id) as AvailableLevel[];
export const isAvailable = (v: unknown): v is AvailableLevel => AVAILABLE.includes(v as AvailableLevel);
export const levelInfo = (id: LevelId) => LEVELS.find((l) => l.id === id)!;

/** Les identifiants B2 historiques n'ont pas de préfixe : aucune migration des données existantes. */
export const levelOfItem = (itemId: string): AvailableLevel => {
  const prefix = itemId.slice(0, itemId.indexOf(':'));
  return isAvailable(prefix) ? prefix : 'b2';
};
export const levelOfSession = (s: { level?: string }): AvailableLevel => (isAvailable(s.level) ? s.level : 'b2');
/** Niveau d'une page de leçon (`/bibliotheque/a2-m1-s3`, `/bibliotheque/ch2`), sinon null. */
export const levelOfLesson = (path: string): AvailableLevel | null => {
  const match = path.match(/^\/bibliotheque\/(?:(a2|b1)-m\d+-|ch\d+)/);
  return match ? ((match[1] as AvailableLevel | undefined) ?? 'b2') : null;
};
export const typingId = (level: AvailableLevel, kind: string) => (level === 'b2' ? `frappe-${kind}` : `${level}:frappe-${kind}`);
