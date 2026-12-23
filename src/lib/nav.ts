import type { IconName } from '@/components/Icon';

export interface NavLink { href: string; icon: IconName; label: string; hint?: string }

export const HOME: NavLink = { href: '/', icon: 'home', label: 'Accueil' };
export const LIBRARY: NavLink = { href: '/bibliotheque', icon: 'book', label: 'Bibliothèque', hint: 'Les leçons' };
export const CIVIC: NavLink = { href: '/civique', icon: 'flag', label: 'Test civique', hint: 'Préparer l’examen civique' };
export const REVIEW: NavLink = { href: '/revision', icon: 'repeat', label: 'Révision' };
export const PRACTICE: NavLink[] = [
  { href: '/frappe', icon: 'keyboard', label: 'Frappe', hint: 'Écrire vite et sans faute' },
  { href: '/dictee', icon: 'headphones', label: 'Dictée', hint: 'Écouter puis écrire' },
  { href: '/vocabulaire', icon: 'cards', label: 'Vocabulaire', hint: 'Fiches et exercices de mots' },
  { href: '/grammaire', icon: 'pen', label: 'Grammaire', hint: 'Règles et conjugaison' },
];
export const PROGRESS: NavLink[] = [
  { href: '/tableau-de-bord', icon: 'chart', label: 'Tableau de bord' },
  { href: '/historique', icon: 'clock', label: 'Historique' },
];
export const OTHER: NavLink[] = [
  { href: '/parametres', icon: 'settings', label: 'Paramètres' },
  { href: '/a-propos', icon: 'info', label: 'À propos' },
];
