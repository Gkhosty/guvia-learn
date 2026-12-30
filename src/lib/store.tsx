'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { isAvailable, type AvailableLevel } from './levels';
import { clearResults } from './civique-storage';
import { clearDecks } from './draw';
import { effectiveTs, EMPTY, isAttempt, isSession, mergeProgress, restore } from './progress';
import type { Attempt, Device, Progress, Session } from './types';

export interface Settings { theme: 'auto' | 'clair' | 'sombre'; rate: number; voice: string; device: 'auto' | Device; level: AvailableLevel;
  lessonView: 'page' | 'texte'; goalMinutes: number; lastLesson: { path: string; title: string } | null }
const DEFAULTS: Settings = { theme: 'auto', rate: 0.9, voice: '', device: 'auto', level: 'b2', lessonView: 'page', goalMinutes: 10, lastLesson: null };
const SETTINGS_KEY = 'fr-b2-settings';

type StoreName = 'attempts' | 'sessions' | 'meta';
let database: Promise<IDBDatabase> | undefined;

const openDb = () =>
  (database ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('fr-b2', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('attempts', { keyPath: 'id' });
      req.result.createObjectStore('sessions', { keyPath: 'id' });
      req.result.createObjectStore('meta');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));

async function tx<T>(store: StoreName, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = run(t.objectStore(store));
    t.oncomplete = () => resolve(req?.result as T);
    t.onerror = t.onabort = () => reject(t.error);
  });
}

export const PENDING_PREFIX = 'fr-b2-serie-';
const JOURNAL_PREFIX = 'fr-b2-journal-';

/**
 * IndexedDB abandonne une écriture non validée quand la page se ferme. L'élément est donc d'abord copié,
 * de façon synchrone, dans localStorage (une clé par élément), puis retiré après validation.
 */
async function write(store: 'attempts' | 'sessions', value: Attempt | Session) {
  const key = `${JOURNAL_PREFIX}${store}-${value.id}`;
  const copy = JSON.stringify(value);
  try {
    localStorage.setItem(key, copy);
  } catch {
    // Stockage plein ou bloqué : on tente quand même IndexedDB, qui signalera son propre échec.
  }
  await tx(store, 'readwrite', (s) => void s.put(value));
  // Une version plus récente du même élément, encore en cours d'écriture, garde sa copie.
  if (localStorage.getItem(key) === copy) localStorage.removeItem(key);
}

function readEntry(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null; // entrée abîmée : irrécupérable
  }
}

/** Récupère les réponses et les séances dont l'écriture a été interrompue (navigation, onglet fermé). */
async function recoverPending() {
  for (const key of Object.keys(localStorage)) {
    const journal = key.startsWith(JOURNAL_PREFIX);
    if (!journal && !key.startsWith(PENDING_PREFIX)) continue;
    const value = readEntry(key);
    if (journal && key.startsWith(`${JOURNAL_PREFIX}attempts-`)) {
      if (isAttempt(value)) await tx('attempts', 'readwrite', (s) => void s.put(value));
    } else if (isSession(value)) {
      await tx('sessions', 'readwrite', (s) => void s.put(value));
    }
    localStorage.removeItem(key);
  }
}

async function load(): Promise<Progress> {
  const [resetAt, attempts, sessions] = await Promise.all([
    tx<number | undefined>('meta', 'readonly', (s) => s.get('resetAt')),
    tx<Attempt[]>('attempts', 'readonly', (s) => s.getAll()),
    tx<Session[]>('sessions', 'readonly', (s) => s.getAll()),
  ]);
  return mergeProgress({ resetAt: resetAt ?? 0, attempts, sessions }, EMPTY);
}

/** Écrit l'état fusionné ; `put` par identifiant n'écrase jamais les événements d'un autre onglet. */
async function save(p: Progress) {
  await tx('meta', 'readwrite', (s) => void s.put(p.resetAt, 'resetAt'));
  for (const name of ['attempts', 'sessions'] as const) {
    await tx(name, 'readwrite', (s) => {
      s.openCursor().onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (cursor) {
          if (effectiveTs(cursor.value) <= p.resetAt) cursor.delete();
          cursor.continue();
        }
      };
      p[name].forEach((x) => s.put(x));
    });
  }
}

interface Store {
  ready: boolean; error: string; progress: Progress; settings: Settings; device: Device;
  addAttempt: (a: Omit<Attempt, 'id' | 'ts'>) => void;
  addSession: (s: Omit<Session, 'id' | 'ts' | 'device'>) => void;
  saveSession: (s: Session) => void;
  updateSettings: (s: Partial<Settings>) => void;
  importProgress: (p: Progress) => Promise<void>;
  reset: () => Promise<void>;
}
const Context = createContext<Store | null>(null);

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>(EMPTY);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [coarse, setCoarse] = useState(false);
  const channel = useRef<BroadcastChannel | null>(null);

  const report = useCallback((e: unknown) => {
    console.error(e);
    setError('Impossible d’enregistrer la progression sur cet appareil (stockage bloqué ou plein).');
  }, []);
  const refresh = useCallback(() => load().then(setProgress).catch(report), [report]);

  useEffect(() => {
    setCoarse(window.matchMedia('(pointer: coarse)').matches);
    try {
      const stored = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') };
      // Ancienne clé de synchronisation : ce secret ne doit pas rester dans le navigateur.
      if ('syncKey' in stored) {
        delete stored.syncKey;
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(stored));
      }
      setSettings(isAvailable(stored.level) ? stored : { ...stored, level: DEFAULTS.level });
    } catch {
      setSettings(DEFAULTS);
    }
    recoverPending().catch(report).then(refresh).finally(() => setReady(true));
    navigator.storage?.persist?.().catch(() => undefined);
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel('fr-b2');
      channel.current.onmessage = refresh;
    }
    return () => channel.current?.close();
  }, [refresh, report]);

  useEffect(() => {
    if (!ready) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => document.documentElement.classList.toggle('dark', settings.theme === 'sombre' || (settings.theme === 'auto' && media.matches));
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.theme, ready]);

  const device: Device = settings.device === 'auto' ? (coarse ? 'tactile' : 'physique') : settings.device;

  const persist = useCallback((store: 'attempts' | 'sessions', value: Attempt | Session) => {
    setProgress((p) => ({ ...p, [store]: [...p[store], value] }));
    write(store, value).then(() => channel.current?.postMessage('update')).catch(report);
  }, [report]);

  const addAttempt = useCallback<Store['addAttempt']>((a) => persist('attempts', { ...a, id: uid(), ts: Date.now() }), [persist]);
  const addSession = useCallback<Store['addSession']>((s) => persist('sessions', { level: settings.level, ...s, id: uid(), ts: Date.now(), device }), [persist, device, settings.level]);

  const saveSession = useCallback((session: Session) => {
    setProgress((p) => ({ ...p, sessions: [...p.sessions.filter((x) => x.id !== session.id), session] }));
    write('sessions', session).then(() => channel.current?.postMessage('update')).catch(report);
  }, [report]);

  const updateSettings = useCallback<Store['updateSettings']>((patch) => {
    setSettings((current) => {
      const next = { ...current, ...patch };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch (e) {
        report(e);
      }
      return next;
    });
  }, [report]);

  const importProgress = useCallback(async (incoming: Progress) => {
    const current = await load();
    await save(mergeProgress(current, restore(incoming, current.resetAt, Date.now())));
    await refresh();
    channel.current?.postMessage('update');
  }, [refresh]);

  const reset = useCallback(async () => {
    await save({ ...EMPTY, resetAt: Date.now() });
    updateSettings({ lastLesson: null });
    clearResults();
    clearDecks();
    await refresh();
    channel.current?.postMessage('update');
  }, [refresh, updateSettings]);

  const value = useMemo(
    () => ({ ready, error, progress, settings, device, addAttempt, addSession, saveSession, updateSettings, importProgress, reset }),
    [ready, error, progress, settings, device, addAttempt, addSession, saveSession, updateSettings, importProgress, reset],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useStore(): Store {
  const store = useContext(Context);
  if (!store) throw new Error('useStore hors de StoreProvider');
  return store;
}
