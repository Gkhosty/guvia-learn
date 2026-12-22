'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createContent, type Content } from './content';
import { AVAILABLE, type AvailableLevel } from './levels';
import { useStore } from './store';
import type { Course } from './types';

// Chargement à la demande : un apprenant B2 ne télécharge pas les livrets A2/B1.
const LOADERS: Record<AvailableLevel, () => Promise<{ default: unknown }>> = {
  a2: () => import('@/data/a2.json'),
  b1: () => import('@/data/b1.json'),
  b2: () => import('@/data/delf-b2.json'),
};
const cache = new Map<AvailableLevel, Promise<Content>>();

export function loadContent(level: AvailableLevel): Promise<Content> {
  let pending = cache.get(level);
  if (!pending) {
    pending = LOADERS[level]().then((m) => createContent(level, m.default as Course));
    pending.catch(() => cache.delete(level));
    cache.set(level, pending);
  }
  return pending;
}

function useLoaded(levels: AvailableLevel[]): { contents: Content[] | null; failed: boolean } {
  const key = levels.join();
  const [state, setState] = useState<{ key: string; contents: Content[] | null; failed: boolean }>({ key, contents: null, failed: false });
  useEffect(() => {
    let active = true;
    Promise.all((key.split(',') as AvailableLevel[]).map(loadContent)).then(
      (contents) => active && setState({ key, contents, failed: false }),
      () => active && setState({ key, contents: null, failed: true }),
    );
    return () => { active = false; };
  }, [key]);
  return state.key === key ? state : { contents: null, failed: false };
}

const Context = createContext<Content | null>(null);
const Loading = ({ failed }: { failed: boolean }) => (
  <p className="muted" role={failed ? 'alert' : 'status'}>{failed ? 'Contenu indisponible. Vérifie ta connexion et recharge la page.' : 'Chargement du contenu…'}</p>
);

/** Fournit le contenu du niveau courant aux pages d'entraînement. */
export function LevelContent({ children }: { children: ReactNode }) {
  const { settings } = useStore();
  const { contents, failed } = useLoaded([settings.level]);
  return contents ? <Context.Provider value={contents[0]!}>{children}</Context.Provider> : <Loading failed={failed} />;
}

export function useContent(): Content {
  const content = useContext(Context);
  if (!content) throw new Error('useContent hors de LevelContent');
  return content;
}

export function AllContents({ children }: { children: (contents: Content[]) => ReactNode }) {
  const { contents, failed } = useLoaded(AVAILABLE);
  return contents ? <>{children(contents)}</> : <Loading failed={failed} />;
}
