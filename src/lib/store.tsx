'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { isAvailable, type AvailableLevel } from './levels';
import { effectiveTs, EMPTY, isSession, mergeProgress, restore } from './progress';
import type { SyncResponse } from './sync-server';
import type { Attempt, Device, Progress, Session } from './types';

export interface Settings { theme: 'auto' | 'clair' | 'sombre'; rate: number; voice: string; device: 'auto' | Device; syncKey: string; level: AvailableLevel }
const DEFAULTS: Settings = { theme: 'auto', rate: 0.9, voice: '', device: 'auto', syncKey: '', level: 'b2' };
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

/** Récupère les séances interrompues (onglet fermé, rechargement) avant d'avoir été enregistrées. */
async function recoverPending() {
  for (const key of Object.keys(localStorage).filter((k) => k.startsWith(PENDING_PREFIX))) {
    const session: unknown = JSON.parse(localStorage.getItem(key)!);
    if (isSession(session)) await tx('sessions', 'readwrite', (s) => void s.put(session));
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
  synchronize: () => Promise<void>;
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
    tx(store, 'readwrite', (s) => void s.put(value)).then(() => channel.current?.postMessage('update')).catch(report);
  }, [report]);

  const addAttempt = useCallback<Store['addAttempt']>((a) => persist('attempts', { ...a, id: uid(), ts: Date.now() }), [persist]);
  const addSession = useCallback<Store['addSession']>((s) => persist('sessions', { level: settings.level, ...s, id: uid(), ts: Date.now(), device }), [persist, device, settings.level]);

  const saveSession = useCallback((session: Session) => {
    setProgress((p) => ({ ...p, sessions: [...p.sessions.filter((x) => x.id !== session.id), session] }));
    tx('sessions', 'readwrite', (s) => void s.put(session)).then(() => channel.current?.postMessage('update')).catch(report);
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
    await tx('meta', 'readwrite', (s) => { s.delete('cursor'); s.delete('pushed'); });
    await refresh();
    channel.current?.postMessage('update');
  }, [refresh]);

  const synchronize = useCallback(async () => {
    const local = await load();
    const pushed = new Set(await tx<string[] | undefined>('meta', 'readonly', (s) => s.get('pushed')));
    let cursor = (await tx<number | undefined>('meta', 'readonly', (s) => s.get('cursor'))) ?? 0;
    const attempts = local.attempts.filter((x) => !pushed.has(x.id));
    const sessions = local.sessions.filter((x) => !pushed.has(x.id));
    let more = true;
    for (let i = 0; more || i < attempts.length || i < sessions.length; i += 500) {
      const batch = { attempts: attempts.slice(i, i + 500), sessions: sessions.slice(i, i + 500) };
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${settings.syncKey}` },
        body: JSON.stringify({ resetAt: local.resetAt, cursor, ...batch }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? `Erreur ${res.status}`);
      const remote = data as SyncResponse;
      await save(mergeProgress(await load(), remote));
      [...batch.attempts, ...batch.sessions, ...remote.attempts, ...remote.sessions].forEach((x) => pushed.add(x.id));
      cursor = remote.cursor;
      more = remote.more;
      await tx('meta', 'readwrite', (s) => { s.put([...pushed], 'pushed'); s.put(cursor, 'cursor'); });
    }
    await refresh();
    channel.current?.postMessage('update');
  }, [settings.syncKey, refresh]);

  const value = useMemo(
    () => ({ ready, error, progress, settings, device, addAttempt, addSession, saveSession, updateSettings, importProgress, reset, synchronize }),
    [ready, error, progress, settings, device, addAttempt, addSession, saveSession, updateSettings, importProgress, reset, synchronize],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useStore(): Store {
  const store = useContext(Context);
  if (!store) throw new Error('useStore hors de StoreProvider');
  return store;
}
