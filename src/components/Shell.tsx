'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { APP_NAME, TAGLINE } from '@/lib/brand';
import { LevelContent } from '@/lib/content-loader';
import { LEVELS, levelOfLesson, type AvailableLevel } from '@/lib/levels';
import { CIVIC, HOME, LIBRARY, OTHER, PRACTICE, PROGRESS, REVIEW, type NavLink } from '@/lib/nav';
import { useStore } from '@/lib/store';
import { Icon } from './Icon';
import { Wordmark } from './Brand';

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

const GROUPS: [string, NavLink[]][] = [['', [HOME]], ['Apprendre', [LIBRARY, CIVIC]], ['S’entraîner', [...PRACTICE, REVIEW]], ['Mes progrès', PROGRESS], ['', OTHER]];
const MORE = [CIVIC, ...PROGRESS, ...OTHER];
const matches = (path: string, href: string) => (href === '/' ? path === '/' : path.startsWith(href));

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { ready, error, settings, updateSettings } = useStore();
  const [more, setMore] = useState(false);
  const lessonLevel = levelOfLesson(path);
  // Ouvrir une leçon sélectionne son niveau. `settings.level` est volontairement hors dépendances :
  // sinon un clic sur un autre niveau serait annulé avant la navigation.
  useEffect(() => {
    if (ready && lessonLevel) updateSettings({ level: lessonLevel });
  }, [ready, lessonLevel, updateSettings]);
  useEffect(() => setMore(false), [path]);
  useEffect(() => {
    if (!more) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setMore(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [more]);

  const item = ({ href, icon, label }: NavLink, compact = false, active = matches(path, href)) => (
    <Link key={href} href={href} onClick={() => setMore(false)} aria-current={active ? 'page' : undefined}
      className={`flex min-h-11 items-center rounded-xl ${compact ? 'flex-col justify-center gap-0.5 px-1 py-1 text-center text-xs' : 'gap-3 px-3 text-sm'} ${active ? 'bg-indigo-100 font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
      <Icon name={icon} />{label}
    </Link>
  );
  const usesLevel = LEVEL_PAGES.includes(path);
  const practising = path === '/entrainement' || PRACTICE.some((l) => matches(path, l.href));

  return (
    <div className="wide:flex">
      <a href="#contenu" className="btn-primary sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50">Aller au contenu</a>
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-3 wide:block dark:border-slate-800 dark:bg-slate-900">
        <Link href="/" className="mb-3 block px-1 pt-1"><Wordmark /></Link>
        <nav aria-label="Navigation principale" className="flex flex-col gap-1">
          {GROUPS.map(([title, links], i) => (
            <div key={i} className="flex flex-col gap-1">
              {title ? <p className="mt-3 px-3 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">{title}</p> : i > 0 && <hr className="my-2 border-slate-200 dark:border-slate-800" />}
              {links.map((l) => item(l))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
          <Link href="/" aria-label={`${APP_NAME}, accueil`} className="wide:hidden"><Wordmark /></Link>
          <p className="muted hidden wide:block">{TAGLINE}</p>
          {ready && !path.startsWith('/civique') && <LevelSwitcher />}
        </header>
        <main id="contenu" tabIndex={-1} className="mx-auto w-full max-w-4xl px-4 pt-4 pb-6">
          {error && <p role="alert" className="mb-4 rounded-xl bg-red-100 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}
          {/* La clé vide l'état des exercices en cours quand le niveau change. */}
          {!ready ? <p className="muted" role="status">Chargement de ta progression…</p>
            : usesLevel ? <LevelContent key={settings.level}>{children}</LevelContent> : children}
        </main>
        <footer className="mx-auto max-w-4xl px-4 pt-4 pb-24 text-center wide:pb-6">
          <nav aria-label="Informations" className="flex flex-wrap justify-center gap-x-2">
            {[['/a-propos', 'À propos'], ['/confidentialite', 'Confidentialité'], ['/accessibilite', 'Accessibilité']].map(([href, label]) => (
              <Link key={href} href={href!} className="muted inline-flex min-h-11 items-center px-2 underline">{label}</Link>
            ))}
          </nav>
          <p className="muted !text-xs">© {APP_NAME} · Développé par Guvia · Plateforme d’entraînement, sans certification officielle.</p>
        </footer>
      </div>
      <nav aria-label="Navigation mobile" className="bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] wide:hidden dark:border-slate-800 dark:bg-slate-900">
        {more && <div className="grid grid-cols-2 gap-1 border-b border-slate-200 p-2 dark:border-slate-800">{MORE.map((l) => item(l))}</div>}
        <div className="grid grid-cols-5 gap-1 p-1">
          {item(HOME, true)}
          {item({ ...LIBRARY, label: 'Cours' }, true)}
          {item({ href: '/entrainement', icon: 'pen', label: 'Exercices' }, true, practising)}
          {item({ ...REVIEW, label: 'Réviser' }, true)}
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex min-h-11 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-xs"><Icon name="menu" />Plus</button>
        </div>
      </nav>
    </div>
  );
}
