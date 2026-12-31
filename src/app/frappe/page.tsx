'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccentBar, inputProps } from '@/components/practice';
import { Header, Stat, Tabs } from '@/components/ui';
import extraB2 from '@/data/b2-frappe.json';
import type { Content } from '@/lib/content';
import { QUESTIONS, typingText } from '@/lib/civique';
import { useContent } from '@/lib/content-loader';
import { draw, textKey } from '@/lib/draw';
import { typingId } from '@/lib/levels';
import { useStore } from '@/lib/store';
import { countWords, normalizeInput, stripAccents } from '@/lib/text';
import { accuracy, correctChars, countKeystrokes, wordSpans, wpm } from '@/lib/typing';

type Level = 'simples' | 'complexes' | 'courtes' | 'longues' | 'paragraphes' | 'civique';
interface Item { id: string; text: string; page: number }

const isComplex = (w: string) => w.length > 9 || stripAccents(w) !== w;

function pick({ course, sentences, ranges, level: cefr }: Content, level: Level): Item {
  const deck = `${level === 'civique' ? '' : cefr}-${level}`;
  if (level === 'simples' || level === 'complexes') {
    const pool = course.words.flatMap((w) =>
      w.word.replace(/\([^)]*\)/g, '').split(/\s+|'/).filter((t) => t.length > 2 && !t.includes('/')).map((t) => ({ t, page: w.page })));
    const chosen = draw(deck, pool.filter((x) => isComplex(x.t) === (level === 'complexes')), (x) => textKey(x.t), 8);
    return { id: typingId(cefr, level), text: chosen.map((x) => x.t).join(' '), page: chosen[0]!.page };
  }
  if (level === 'civique') {
    const q = draw(deck, QUESTIONS, (x) => x.id)[0]!;
    return { id: typingId(cefr, level), text: typingText(q), page: q.page };
  }
  const [min, max] = ranges[level] as [number, number];
  // B2 : le livret a peu de textes longs. Ces textes ne servent qu'à la frappe, hors progression par chapitre.
  const extra = cefr === 'b2' ? extraB2.map((x) => ({ id: typingId(cefr, level), text: x.text, page: 0 })) : [];
  return draw(deck, [...sentences, ...extra].filter((s) => countWords(s.text) >= min && countWords(s.text) <= max), (s) => textKey(s.text))[0]!;
}

const ZERO = { typed: 0, wrong: 0, chars: 0, words: 0 };

export default function TypingPage() {
  const { addAttempt, addSession, device } = useStore();
  const content = useContent();
  // La page n'est rendue que dans le navigateur (après chargement de la progression).
  const [level, setLevel] = useState<Level>(() => (window.location.search.includes('civique') ? 'civique' : 'courtes'));
  const [limit, setLimit] = useState(60);
  const [item, setItem] = useState<Item | null>(null);
  const [value, setValue] = useState('');
  const [done, setDone] = useState(ZERO);
  const [live, setLive] = useState({ typed: 0, wrong: 0 });
  const [start, setStart] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [over, setOver] = useState(false);
  // Dernier texte évalué : sert à compter les frappes, hors composition en cours.
  const committed = useRef('');

  const target = item ? normalizeInput(item.text) : '';
  const spans = wordSpans(target, value);
  const typed = done.typed + live.typed;
  const wrong = done.wrong + live.wrong;
  const chars = done.chars + correctChars(target, value);
  const words = done.words + spans.filter((w) => w.status === 'correct').length;

  const restart = useCallback((next: Level) => {
    committed.current = ''; setItem(pick(content, next)); setValue(''); setDone(ZERO); setLive({ typed: 0, wrong: 0 }); setStart(0); setElapsed(0); setOver(false);
  }, [content]);
  useEffect(() => restart(level), [level, limit, restart]);

  const finish = useCallback((durationMs: number) => {
    setOver(true);
    addSession({ mode: 'frappe', durationMs, wpm: wpm(chars, durationMs), accuracy: accuracy(typed, wrong), wordsCorrect: words, errorCount: wrong });
  }, [addSession, chars, typed, wrong, words]);

  // La fin de séance lit toujours les compteurs les plus récents.
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    if (!start || over) return;
    const timer = setInterval(() => {
      const ms = Date.now() - start;
      if (limit && ms >= limit * 1000) { setElapsed(limit * 1000); finishRef.current(limit * 1000); }
      else setElapsed(ms);
    }, 200);
    return () => clearInterval(timer);
  }, [start, over, limit]);

  const advance = (text: string, keys: { typed: number; wrong: number }) => {
    committed.current = '';
    const finished = wordSpans(target, text);
    const right = finished.filter((w) => w.status === 'correct').length;
    addAttempt({ itemId: item!.id, mode: 'frappe', correct: text === target, given: text, expected: target, errors: [] });
    setDone((d) => ({ typed: d.typed + keys.typed, wrong: d.wrong + keys.wrong, chars: d.chars + correctChars(target, text), words: d.words + right }));
    setLive({ typed: 0, wrong: 0 });
    setValue('');
    setItem(pick(content, level));
  };

  const change = (raw: string, composing: boolean) => {
    if (over) return;
    if (!start) setStart(Date.now());
    const next = normalizeInput(raw).replace(/\n/g, '');
    // Touche morte (^ puis e) : on n'évalue qu'à la fin de la composition, sinon fausse erreur.
    if (composing) { setValue(raw); return; }
    const k = countKeystrokes(committed.current, next, target);
    const keys = { typed: live.typed + k.typed, wrong: live.wrong + k.wrong };
    if (next === target) { advance(next, keys); return; }
    committed.current = next;
    setLive(keys);
    setValue(next);
  };

  return (
    <>
      <Header title="Vitesse de frappe">Le chronomètre démarre à la première frappe. Mesure en cours : {device === 'tactile' ? 'clavier tactile' : 'clavier physique'}.</Header>
      <div className="mb-3 space-y-2">
        <Tabs label="Niveau" value={level} onChange={setLevel} options={[['simples', 'Mots simples'], ['complexes', 'Mots complexes'], ['courtes', 'Phrases courtes'], ['longues', 'Phrases longues'], ['paragraphes', 'Paragraphes'], ['civique', 'Test civique']]} />
        <Tabs label="Durée" value={limit} onChange={setLimit} options={[[30, '30 s'], [60, '1 min'], [120, '2 min'], [300, '5 min'], [0, 'Sans limite']]} />
      </div>
      <div className="mb-3 grid grid-cols-5 gap-1 sm:gap-2">
        <Stat label="MPM" value={wpm(chars, elapsed)} />
        <Stat label="Précision" value={`${accuracy(typed, wrong)} %`} />
        <Stat label="Mots" value={words} />
        <Stat label="Erreurs" value={wrong} />
        <Stat label="Temps" value={`${Math.floor(elapsed / 1000)} s`} />
      </div>
      {item && (
        <div className="card">
          <p data-testid="cible" className="text-xl leading-relaxed select-none sm:text-2xl" onCopy={(e) => e.preventDefault()}>
            {spans.map((w, i) => (
              <span key={i}>
                <span className={w.status === 'current' ? 'rounded bg-indigo-100 dark:bg-indigo-950' : w.status === 'incorrect' ? 'underline decoration-red-500 decoration-wavy' : ''}>
                  {[...target.slice(w.start, w.end)].map((c, j) => {
                    const t = value[w.start + j];
                    return <span key={j} className={t === undefined ? '' : t === c ? 'text-emerald-600 dark:text-emerald-400' : 'bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400'}>{c}</span>;
                  })}
                </span>
                {target[w.end] === ' ' && <span className={value[w.end] !== undefined && value[w.end] !== ' ' ? 'bg-red-300 dark:bg-red-800' : ''}> </span>}
              </span>
            ))}
          </p>
          {over ? (
            <div role="status" className="mt-4">
              <p className="text-lg font-semibold">Séance enregistrée : {wpm(chars, elapsed)} MPM, {accuracy(typed, wrong)} % de précision.</p>
              <button type="button" autoFocus className="btn-primary mt-3" onClick={() => restart(level)}>Nouvelle séance</button>
            </div>
          ) : (
            <>
              <textarea {...inputProps} aria-label="Recopie la phrase" rows={3} value={value}
                onChange={(e) => change(e.target.value, (e.nativeEvent as InputEvent).isComposing && e.target.value.length >= value.length && /[\^¨`´~]$/.test(e.target.value))}
                onCompositionEnd={(e) => change(e.currentTarget.value, false)}
                onPaste={(e) => e.preventDefault()} onDrop={(e) => e.preventDefault()}
                onFocus={(e) => e.currentTarget.closest('.card')?.scrollIntoView({ block: 'start', behavior: 'smooth' })}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  if (value.length >= target.length) advance(value, live);
                }}
                className="field mt-3 text-lg" />
              <AccentBar />
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="btn" onClick={() => restart(level)}>Recommencer</button>
                {!limit && <button type="button" className="btn" disabled={!start} onClick={() => finish(Date.now() - start)}>Terminer</button>}
                <span className="muted">Phrase terminée avec des fautes : Entrée pour passer.</span>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
