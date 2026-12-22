'use client';
import { useCallback, useEffect, useRef } from 'react';
import { PENDING_PREFIX, uid, useStore } from './store';
import type { Mode, Session } from './types';

/**
 * Regroupe des réponses en une séance d'historique. La séance en cours est copiée de façon synchrone
 * dans localStorage : IndexedDB ne garantit aucune écriture pendant la fermeture d'une page.
 */
export function useSeries(mode: Mode) {
  const { saveSession, device, settings: { level } } = useStore();
  const pending = useRef<Session | null>(null);
  const last = useRef(Date.now());
  const answers = useRef(0);
  const save = useRef(saveSession);
  save.current = saveSession;
  const key = PENDING_PREFIX + mode;

  const flush = useCallback(() => {
    if (!pending.current) return;
    save.current(pending.current);
    pending.current = null;
    localStorage.removeItem(key);
  }, [key]);

  const record = useCallback((ok: boolean, errors: number) => {
    const now = Date.now();
    const s = pending.current ?? { id: uid(), ts: now, mode, device, level, durationMs: 0, wpm: null, accuracy: 0, wordsCorrect: 0, errorCount: 0 };
    const count = pending.current ? answers.current + 1 : 1;
    answers.current = count;
    const right = s.wordsCorrect + (ok ? 1 : 0);
    pending.current = {
      ...s,
      durationMs: s.durationMs + Math.min(now - last.current, 120_000), // une longue pause ne compte pas
      wordsCorrect: right,
      errorCount: s.errorCount + errors,
      accuracy: Math.round((right / count) * 100),
    };
    last.current = now;
    localStorage.setItem(key, JSON.stringify(pending.current));
    if (count >= 10) flush();
  }, [mode, device, level, key, flush]);

  useEffect(() => {
    last.current = Date.now();
    return flush;
  }, [flush]);

  return record;
}
