'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useStore } from '@/lib/store';

const LINKS = [
  ['/', '🏠', 'Accueil'], ['/frappe', '⌨️', 'Frappe'], ['/dictee', '🎧', 'Dictée'], ['/revision', '🔁', 'Révision'],
  ['/vocabulaire', '📒', 'Vocabulaire'], ['/grammaire', '📐', 'Grammaire'], ['/bibliotheque', '📚', 'Bibliothèque'],
  ['/historique', '📈', 'Historique'], ['/couverture', '✅', 'Couverture'], ['/parametres', '⚙️', 'Paramètres'],
] as const;

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { ready, error } = useStore();
  const [more, setMore] = useState(false);
  const active = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  const item = ([href, icon, label]: (typeof LINKS)[number], compact = false) => (
    <Link key={href} href={href} onClick={() => setMore(false)} aria-current={active(href) ? 'page' : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 ${compact ? 'flex-col justify-center gap-0 py-1 text-xs' : 'text-sm'} ${active(href) ? 'bg-indigo-100 font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
      <span aria-hidden>{icon}</span>{label}
    </Link>
  );

  return (
    <div className="wide:flex">
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-3 wide:block dark:border-slate-800 dark:bg-slate-900">
        <p className="mb-3 px-3 pt-2 text-lg font-bold">Français B2</p>
        <nav aria-label="Navigation principale" className="flex flex-col gap-1">{LINKS.map((l) => item(l))}</nav>
      </aside>
      <main className="mx-auto w-full max-w-4xl px-4 pt-4 pb-28 wide:pb-10">
        {error && <p role="alert" className="mb-4 rounded-xl bg-red-100 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}
        {ready ? children : <p className="muted" role="status">Chargement de ta progression…</p>}
      </main>
      <nav aria-label="Navigation mobile" className="bottom-nav fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] wide:hidden dark:border-slate-800 dark:bg-slate-900">
        {more && <div className="grid grid-cols-3 gap-1 border-b border-slate-200 p-2 dark:border-slate-800">{LINKS.slice(4).map((l) => item(l, true))}</div>}
        <div className="grid grid-cols-5 gap-1 p-1">
          {LINKS.slice(0, 4).map((l) => item(l, true))}
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex min-h-11 cursor-pointer flex-col items-center justify-center text-xs"><span aria-hidden>☰</span>Plus</button>
        </div>
      </nav>
    </div>
  );
}
