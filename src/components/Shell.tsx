'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { APP_NAME, TAGLINE } from '@/lib/brand';
import { LevelContent } from '@/lib/content-loader';
import { LEVELS, levelOfLesson, type AvailableLevel } from '@/lib/levels';
import { useStore } from '@/lib/store';
import { Wordmark } from './Brand';

const LINKS = [
  ['/', '🏠', 'Accueil'], ['/frappe', '⌨️', 'Frappe'], ['/dictee', '🎧', 'Dictée'], ['/revision', '🔁', 'Révision'],
  ['/vocabulaire', '📒', 'Vocabulaire'], ['/grammaire', '📐', 'Grammaire'], ['/bibliotheque', '📚', 'Bibliothèque'],
  ['/tableau-de-bord', '📊', 'Tableau de bord'], ['/historique', '📈', 'Historique'], ['/couverture', '✅', 'Couverture'],
  ['/a-propos', 'ℹ️', 'À propos'], ['/parametres', '⚙️', 'Paramètres'],
] as const;

/** Pages qui affichent le contenu du niveau choisi. */
const LEVEL_PAGES = ['/frappe', '/dictee', '/revision', '/vocabulaire', '/grammaire'];

export function LevelSwitcher() {
  const { settings, updateSettings } = useStore();
  const path = usePathname();
  const router = useRouter();
  const choose = (level: AvailableLevel) => {
    updateSettings({ level });
    // Un chapitre ouvert appartient à l'ancien niveau.
    if (path.startsWith('/bibliotheque/')) router.push('/bibliotheque');
  };
  return (
    <div role="group" aria-label="Niveau CECRL" className="flex gap-1">
      {LEVELS.map((l) => (
        <button type="button" key={l.id} disabled={!l.available} aria-pressed={settings.level === l.id}
          title={l.available ? l.label : `${l.label} : bientôt disponible`}
          onClick={() => l.available && choose(l.id)}
          className={`btn min-w-11 !px-2 font-semibold ${settings.level === l.id ? 'btn-active' : ''}`}>{l.code}</button>
      ))}
    </div>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { ready, error, settings, updateSettings } = useStore();
  const lessonLevel = levelOfLesson(path);
  // Ouvrir une leçon sélectionne son niveau. `settings.level` est volontairement hors dépendances :
  // sinon un clic sur un autre niveau serait annulé avant la navigation.
  useEffect(() => {
    if (ready && lessonLevel) updateSettings({ level: lessonLevel });
  }, [ready, lessonLevel, updateSettings]);
  const [more, setMore] = useState(false);
  const active = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  const item = ([href, icon, label]: (typeof LINKS)[number], compact = false) => (
    <Link key={href} href={href} onClick={() => setMore(false)} aria-current={active(href) ? 'page' : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 ${compact ? 'flex-col justify-center gap-0 py-1 text-center text-xs' : 'text-sm'} ${active(href) ? 'bg-indigo-100 font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
      <span aria-hidden>{icon}</span>{label}
    </Link>
  );
  const usesLevel = LEVEL_PAGES.includes(path);

  return (
    <div className="wide:flex">
      <a href="#contenu" className="btn-primary sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50">Aller au contenu</a>
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-3 wide:block dark:border-slate-800 dark:bg-slate-900">
        <Link href="/" className="mb-3 block px-1 pt-1"><Wordmark /></Link>
        <nav aria-label="Navigation principale" className="flex flex-col gap-1">{LINKS.map((l) => item(l))}</nav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
          <Link href="/" aria-label={`${APP_NAME}, accueil`} className="wide:hidden"><Wordmark /></Link>
          <p className="muted hidden wide:block">{TAGLINE}</p>
          {ready && <LevelSwitcher />}
        </header>
        <main id="contenu" tabIndex={-1} className="mx-auto w-full max-w-4xl px-4 pt-4 pb-28 wide:pb-6">
          {error && <p role="alert" className="mb-4 rounded-xl bg-red-100 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}
          {/* La clé vide l'état des exercices en cours quand le niveau change. */}
          {!ready ? <p className="muted" role="status">Chargement de ta progression…</p>
            : usesLevel ? <LevelContent key={settings.level}>{children}</LevelContent> : children}
        </main>
        <footer className="mx-auto max-w-4xl px-4 pb-24 text-center wide:pb-6">
          <p className="muted !text-xs">{APP_NAME} · Développé par Guvia · Plateforme d’entraînement, sans certification officielle. <Link href="/a-propos" className="underline">À propos</Link></p>
        </footer>
      </div>
      <nav aria-label="Navigation mobile" className="bottom-nav fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] wide:hidden dark:border-slate-800 dark:bg-slate-900">
        {more && <div className="grid max-h-[60dvh] grid-cols-4 gap-1 overflow-y-auto border-b border-slate-200 p-2 dark:border-slate-800">{LINKS.slice(4).map((l) => item(l, true))}</div>}
        <div className="grid grid-cols-5 gap-1 p-1">
          {LINKS.slice(0, 4).map((l) => item(l, true))}
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex min-h-11 cursor-pointer flex-col items-center justify-center text-xs"><span aria-hidden>☰</span>Plus</button>
        </div>
      </nav>
    </div>
  );
}
