'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Segments courts : permettent l'écoute fractionnée et évitent la coupure des longues lectures dans Chrome. */
export function segment(text: string, size = 6): string[] {
  return (text.match(/[^,;:.!?]+[,;:.!?]*\s*/g) ?? [text]).flatMap((part) => {
    const words = part.trim().split(/\s+/);
    const n = Math.ceil(words.length / size);
    const len = Math.ceil(words.length / n);
    return Array.from({ length: n }, (_, i) => words.slice(i * len, (i + 1) * len).join(' '));
  }).filter(Boolean);
}

export function useSpeech(preferred: string) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [state, setState] = useState<'arret' | 'lecture' | 'pause'>('arret');
  const [supported, setSupported] = useState(true);
  const queue = useRef<{ parts: string[]; index: number; rate: number; run: number }>({ parts: [], index: 0, rate: 1, run: 0 });

  useEffect(() => {
    if (!('speechSynthesis' in window)) { setSupported(false); return; }
    const update = () => setVoices(speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('fr')));
    update();
    speechSynthesis.addEventListener('voiceschanged', update);
    return () => { speechSynthesis.removeEventListener('voiceschanged', update); speechSynthesis.cancel(); };
  }, []);

  const playFrom = useCallback((index: number, run: number) => {
    const q = queue.current;
    if (run !== q.run) return;
    const part = q.parts[index];
    if (part === undefined) { q.index = 0; setState('arret'); return; }
    q.index = index;
    const u = new SpeechSynthesisUtterance(part);
    u.lang = 'fr-FR';
    u.rate = q.rate;
    u.voice = voices.find((v) => v.name === preferred) ?? voices[0] ?? null;
    u.onend = () => playFrom(index + 1, run);
    u.onerror = () => { if (run === q.run) setState('arret'); };
    speechSynthesis.speak(u);
  }, [voices, preferred]);

  const speak = useCallback((parts: string[], rate: number, from = 0) => {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    queue.current = { parts, index: from, rate, run: queue.current.run + 1 };
    setState('lecture');
    playFrom(from, queue.current.run);
  }, [playFrom]);

  // Pause maison : speechSynthesis.pause() est inopérant sur plusieurs navigateurs mobiles.
  const pause = useCallback(() => { queue.current.run++; speechSynthesis.cancel(); setState('pause'); }, []);
  const resume = useCallback(() => speak(queue.current.parts, queue.current.rate, queue.current.index), [speak]);

  return { supported, voices, state, speak, pause, resume };
}
