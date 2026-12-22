'use client';
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { wordAnswers } from '@/lib/content';
import { useContent } from '@/lib/content-loader';
import { correct, type Correction } from '@/lib/correction';
import { segment, useSpeech } from '@/lib/speech';
import { useStore } from '@/lib/store';
import { collapse, stripAccents } from '@/lib/text';
import type { Exercise, Word } from '@/lib/types';
import { DiffView } from './ui';

export type Grade = (ok: boolean, errors: number) => void;
export const inputProps = { autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'off', spellCheck: false, lang: 'fr' } as const;

const ACCENTS = ['é', 'è', 'ê', 'à', 'ù', 'ç', 'î', 'ô', 'û', 'ï', 'œ', '«', '»'];

/** Champ de saisie ayant eu le focus en dernier : la barre d'accents y écrit, même utilisée au clavier. */
type Field = HTMLInputElement | HTMLTextAreaElement;
const isField = (el: unknown): el is Field => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && el.type === 'text');

/** Insère au curseur. Un seul arrêt de tabulation ; les flèches passent d'un caractère à l'autre. */
export function AccentBar() {
  const field = useRef<Field | null>(null);
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (isField(document.activeElement)) field.current = document.activeElement;
    const remember = (e: FocusEvent) => { if (isField(e.target)) field.current = e.target; };
    document.addEventListener('focusin', remember);
    return () => document.removeEventListener('focusin', remember);
  }, []);

  const insert = (char: string) => {
    const el = field.current;
    if (!el?.isConnected || el.disabled || el.readOnly) return;
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const start = el.selectionStart ?? el.value.length;
    const value = el.value.slice(0, start) + char + el.value.slice(el.selectionEnd ?? start);
    el.focus();
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.setSelectionRange(start + 1, start + 1);
  };
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (current + step + ACCENTS.length) % ACCENTS.length;
    setCurrent(next);
    (e.currentTarget.children[next] as HTMLButtonElement).focus();
  };
  return (
    <div role="toolbar" aria-label="Caractères accentués" onKeyDown={move} className="my-2 flex gap-1 overflow-x-auto p-0.5">
      {ACCENTS.map((c, i) => <button type="button" key={c} tabIndex={i === current ? 0 : -1} onFocus={() => setCurrent(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => insert(c)} className="btn min-w-11 !px-2">{c}</button>)}
    </div>
  );
}

function Actions({ done, onNext, nextLabel, onRetry }: { done: boolean; onNext?: () => void; nextLabel?: string; onRetry: () => void }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {!done && <button type="submit" className="btn-primary">Valider</button>}
      {done && <button type="button" className="btn" onClick={onRetry}>Refaire</button>}
      {onNext && <button type="button" autoFocus={done} className={done ? 'btn-primary' : 'btn'} onClick={onNext}>{nextLabel ?? (done ? 'Suivant' : 'Passer')}</button>}
    </div>
  );
}

interface ExerciseProps { exercise: Exercise; onGrade: Grade; onNext?: () => void }

const ExerciseHead = ({ exercise }: { exercise: Exercise }) => (
  <>
    <p className="muted flex justify-between gap-2">
      <span>{exercise.instruction}</span>
      <span className="shrink-0">{exercise.origin === 'genere' ? 'Généré' : exercise.doc ? `${exercise.doc.toUpperCase()} p. ${exercise.page}` : `PDF p. ${exercise.page}`}</span>
    </p>
    {exercise.context && (
      <details open className="mt-2 rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
        <summary className="cursor-pointer text-sm font-semibold">Texte à lire</summary>
        <p className="mt-2 whitespace-pre-line">{exercise.context}</p>
      </details>
    )}
  </>
);

export function ExerciseCard(props: ExerciseProps) {
  if (props.exercise.choices) return <ChoiceExercise {...props} />;
  if (props.exercise.open) return <OpenExercise {...props} />;
  return <TypedExercise {...props} />;
}

/** Choix parmi les propositions du document. */
function ChoiceExercise({ exercise, onGrade, onNext }: ExerciseProps) {
  const { addAttempt } = useStore();
  const [chosen, setChosen] = useState('');
  const expected = exercise.answers[0]!;
  const choose = (choice: string) => {
    const ok = choice === expected;
    setChosen(choice);
    addAttempt({ itemId: exercise.id, mode: 'grammaire', correct: ok, given: choice, expected, errors: [] });
    onGrade(ok, ok ? 0 : 1);
  };
  return (
    <div className="card">
      <ExerciseHead exercise={exercise} />
      <p className="mt-3 text-lg">{exercise.prompt}</p>
      <div className="mt-3 grid gap-2">
        {exercise.choices!.map((c) => (
          <button type="button" key={c} disabled={!!chosen} onClick={() => choose(c)}
            className={`btn h-auto py-2 ${chosen && c === expected ? '!border-emerald-500 !bg-emerald-50 dark:!bg-emerald-950' : chosen === c ? '!border-red-500 !bg-red-50 dark:!bg-red-950' : ''}`}>{c}</button>
        ))}
      </div>
      {chosen && (
        <>
          <p role="status" className="mt-3 font-semibold">{chosen === expected ? '✅ Correct' : `❌ La bonne réponse : ${expected}`}</p>
          <p className="muted mt-1">💡 {exercise.explanation}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => setChosen('')}>Refaire</button>
            {onNext && <button type="button" autoFocus className="btn-primary" onClick={onNext}>Suivant</button>}
          </div>
        </>
      )}
    </div>
  );
}

/** Production libre : aucune correction automatique, comparaison au modèle puis auto-évaluation. */
function OpenExercise({ exercise, onGrade, onNext }: ExerciseProps) {
  const { addAttempt } = useStore();
  const [value, setValue] = useState('');
  const [shown, setShown] = useState(false);
  const [rated, setRated] = useState<boolean | null>(null);
  const rate = (ok: boolean) => {
    setRated(ok);
    addAttempt({ itemId: exercise.id, mode: 'grammaire', correct: ok, given: value.slice(0, 2000), expected: exercise.answers[0]!.slice(0, 2000), errors: [] });
    onGrade(ok, 0);
  };
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); if (value.trim()) setShown(true); }}>
      <ExerciseHead exercise={exercise} />
      <p className="mt-3 text-lg">{exercise.prompt}</p>
      <textarea {...inputProps} aria-label="Ta production" rows={5} maxLength={2000} value={value} disabled={shown}
        onChange={(e) => setValue(e.target.value)} className="field mt-3" />
      {!shown && <AccentBar />}
      {shown && (
        <div className="mt-3 rounded-xl border border-amber-400 p-3">
          <p className="text-sm font-semibold">Modèle du corrigé</p>
          <p className="mt-1">{exercise.answers[0]}</p>
          <p className="muted mt-2">Une réponse libre peut être différente. Compare toi-même.</p>
          {rated === null ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={() => rate(true)}>Ma réponse convient</button>
              <button type="button" className="btn" onClick={() => rate(false)}>À retravailler</button>
            </div>
          ) : <p role="status" className="mt-2 font-semibold">{rated ? '✅ Enregistré' : '🔁 Ajouté à tes révisions'}</p>}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {!shown && <button type="submit" className="btn-primary">Voir le modèle</button>}
        {shown && <button type="button" className="btn" onClick={() => { setShown(false); setRated(null); setValue(''); }}>Refaire</button>}
        {onNext && <button type="button" className="btn" onClick={onNext}>{rated === null ? 'Passer' : 'Suivant'}</button>}
      </div>
    </form>
  );
}

function TypedExercise({ exercise, onGrade, onNext }: ExerciseProps) {
  const { addAttempt } = useStore();
  const parts = exercise.prompt.split('___');
  const blanks = parts.length - 1;
  const [values, setValues] = useState<string[]>(() => Array(Math.max(1, blanks)).fill(''));
  const [result, setResult] = useState<Correction | null>(null);
  const given = values.join(' ; ');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (result || values.some((v) => !v.trim())) return;
    const r = correct(given, exercise.answers, true);
    setResult(r);
    addAttempt({ itemId: exercise.id, mode: 'grammaire', correct: r.correct, given, expected: r.expected, errors: r.errors });
    onGrade(r.correct, r.errors.length);
  };
  const set = (i: number, v: string) => setValues((list) => list.map((x, j) => (j === i ? v : x)));
  const field = (i: number, className: string) => (
    <input type="text" {...inputProps} aria-label={`Réponse ${i + 1}`} value={values[i]} disabled={!!result} onChange={(e) => set(i, e.target.value)} className={className} />
  );

  return (
    <form onSubmit={submit} className="card">
      <ExerciseHead exercise={exercise} />
      {blanks ? (
        <p className="mt-3 text-lg leading-loose">
          {parts.map((part, i) => <span key={i}>{part}{i < blanks && field(i, 'field !inline-block !w-44 max-w-full mx-1')}</span>)}
        </p>
      ) : (
        <><p className="mt-3 text-lg">{exercise.prompt}</p><div className="mt-3">{field(0, 'field')}</div></>
      )}
      {!result && <AccentBar />}
      {result && <DiffView result={result} given={given} explanation={exercise.explanation} />}
      {result && !result.correct && <p className="muted mt-2">Seules les variantes prévues sont reconnues ; une autre formulation correcte peut être refusée.</p>}
      <Actions done={!!result} onNext={onNext} onRetry={() => { setResult(null); setValues(values.map(() => '')); }} />
    </form>
  );
}

export type WordKind = 'completer' | 'definition' | 'reconnaitre' | 'phrase' | 'recopier' | 'dictee';
export const WORD_KINDS: [WordKind, string][] = [
  ['definition', 'Définition → mot'], ['completer', 'Compléter'], ['reconnaitre', 'Reconnaître'],
  ['phrase', 'Dans une phrase'], ['recopier', 'Recopier vite'], ['dictee', 'Dictée'],
];

const mask = (word: string) => word.replace(/\S+$/, (last) => last.replace(/(?<=.)\p{L}/gu, (c, i: number) => (i % 2 ? '_' : c)));

export function WordCard({ word, kind, onGrade, onNext }: { word: Word; kind: WordKind; onGrade: Grade; onNext?: () => void }) {
  const { addAttempt, settings } = useStore();
  const speech = useSpeech(settings.voice);
  const { course } = useContent();
  const [value, setValue] = useState('');
  const [result, setResult] = useState<Correction | null>(null);
  const [checking, setChecking] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const started = useRef(0);
  // B2 : définition rédigée en complément. A2/B1 : définition du livret, sans exemple inventé.
  const definition = word.added?.definition ?? word.definition!;
  const example = word.added?.example;
  const choices = useMemo(() => {
    const others = course.words.filter((w) => w.word !== word.word).sort(() => Math.random() - 0.5);
    const near = others.filter((w) => w.theme === word.theme);
    return [word, ...(near.length >= 3 ? near : others).slice(0, 3)].sort(() => Math.random() - 0.5);
  }, [word, course]);

  const finish = (ok: boolean, given: string, r: Correction | null) => {
    setResult(r ?? { correct: ok, expected: word.word, diffs: [], errors: ok ? [] : ['orthographe'] });
    addAttempt({ itemId: word.id, mode: 'vocabulaire', correct: ok, given, expected: word.word, errors: r?.errors ?? [] });
    onGrade(ok, r?.errors.length ?? (ok ? 0 : 1));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (result || !value.trim()) return;
    if (kind === 'phrase') { setChecking(true); return; }
    if (started.current) setSeconds((Date.now() - started.current) / 1000);
    const r = correct(value, wordAnswers(word), true);
    finish(r.correct, value, r);
  };
  const retry = () => { setResult(null); setValue(''); setChecking(false); started.current = 0; };

  const core = stripAccents(word.word.toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/^(le |la |les |l'|un |une |des )/, ''));
  const containsWord = stripAccents(collapse(value).toLowerCase()).includes(core);

  let question: ReactNode;
  if (kind === 'completer') question = <><p className="text-2xl tracking-wider">{mask(word.word)}</p><p className="muted">{definition}</p></>;
  else if (kind === 'definition' || kind === 'reconnaitre') question = <p className="text-lg">{definition}</p>;
  else if (kind === 'phrase') question = <p className="text-lg">Écris une phrase avec <strong>{word.word}</strong>.</p>;
  else if (kind === 'recopier') question = <p className="text-2xl select-none">{word.word}</p>;
  else question = (
    <div>
      <button type="button" className="btn" disabled={!speech.supported} onClick={() => speech.speak([word.word], settings.rate)}>🔊 Écouter le mot</button>
      {(!speech.supported || !speech.voices.length) && <p className="muted mt-2">Aucune voix française détectée : installe-en une ou choisis un autre exercice.</p>}
    </div>
  );

  return (
    <form onSubmit={submit} className="card">
      <p className="muted flex justify-between gap-2"><span>{word.theme}</span><span className="shrink-0">{word.added ? `Mot : PDF p. ${word.page} · définition ajoutée` : `${word.doc!.toUpperCase()} p. ${word.page}`}</span></p>
      <div className="mt-3">{question}</div>
      {kind === 'reconnaitre' ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {choices.map((c) => <button type="button" key={c.id} disabled={!!result} onClick={() => finish(c.word === word.word, c.word, null)} className={`btn ${result && c.word === word.word ? 'btn-active' : ''}`}>{c.word}</button>)}
        </div>
      ) : (
        <div className="mt-3">
          <input type="text" {...inputProps} aria-label="Ta réponse" value={value} disabled={!!result}
            onPaste={(e) => e.preventDefault()}
            onChange={(e) => { started.current ||= Date.now(); setValue(e.target.value); }} className="field" />
          {!result && <AccentBar />}
        </div>
      )}
      {checking && !result && (
        <div className="mt-3 rounded-xl border border-amber-400 p-3">
          <p>{containsWord ? 'Le mot est bien présent.' : '⚠️ Le mot (ou sa forme exacte) n’apparaît pas.'}</p>
          <p className="muted">Une phrase libre ne peut pas être corrigée automatiquement. {example ? `Compare avec l’exemple ajouté : « ${example} »` : `Compare avec la définition : « ${definition} »`}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => finish(true, value, null)}>Ma phrase est correcte</button>
            <button type="button" className="btn" onClick={() => finish(false, value, null)}>À retravailler</button>
          </div>
        </div>
      )}
      {result && (result.diffs.length ? <DiffView result={result} given={value} /> : (
        <p role="status" className="mt-3 font-semibold">{result.correct ? '✅ Correct' : `❌ La bonne réponse : ${word.word}`}</p>
      ))}
      {result && kind === 'recopier' && <p className="muted mt-1">Temps : {seconds.toFixed(1)} s</p>}
      <Actions done={!!result} onNext={onNext} onRetry={retry} />
    </form>
  );
}

export function DictationCard({ id, text, page, onGrade, onNext }: { id: string; text: string; page: number; onGrade: Grade; onNext?: () => void }) {
  const { addAttempt, settings, updateSettings } = useStore();
  const speech = useSpeech(settings.voice);
  const parts = useMemo(() => segment(text), [text]);
  const [value, setValue] = useState('');
  const [result, setResult] = useState<Correction | null>(null);
  const [flash, setFlash] = useState(false);
  const [listens, setListens] = useState(0);
  const noVoice = !speech.supported || speech.voices.length === 0;

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(false), Math.max(2500, text.length * 90));
    return () => clearTimeout(t);
  }, [flash, text]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (result || !value.trim()) return;
    speech.pause();
    const r = correct(value, [text]);
    setResult(r);
    setFlash(false);
    addAttempt({ itemId: id, mode: 'dictee', correct: r.correct, given: value, expected: text, errors: r.errors });
    onGrade(r.correct, r.errors.length);
  };
  const play = (list: string[]) => { setListens((n) => n + 1); speech.speak(list, settings.rate); };

  return (
    <form onSubmit={submit} className="card">
      <p className="muted flex justify-between gap-2"><span>Écoute, puis écris. La ponctuation et les majuscules comptent.</span><span className="shrink-0">{id.includes(':') ? `${id.split(':')[0]!.toUpperCase()} p. ${page}` : `PDF p. ${page}`}</span></p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" disabled={!speech.supported} onClick={() => play(parts)}>▶ {listens ? 'Réécouter' : 'Écouter'}</button>
        <button type="button" className="btn" disabled={speech.state !== 'lecture'} onClick={speech.pause}>⏸ Pause</button>
        <button type="button" className="btn" disabled={speech.state !== 'pause'} onClick={speech.resume}>⏯ Reprendre</button>
        <label className="flex items-center gap-2 text-sm">Vitesse
          <input type="range" min={0.5} max={1.2} step={0.1} value={settings.rate} onChange={(e) => updateSettings({ rate: Number(e.target.value) })} className="h-11" />
          <span className="tabular-nums">×{settings.rate.toFixed(1)}</span>
        </label>
      </div>
      {parts.length > 1 && (
        <div className="mt-2 flex flex-wrap items-center gap-2"><span className="muted">Par segment :</span>
          {parts.map((p, i) => <button type="button" key={i} className="btn min-w-11" disabled={!speech.supported} onClick={() => play([p])} aria-label={`Écouter le segment ${i + 1}`}>{i + 1}</button>)}
        </div>
      )}
      {noVoice && (
        <div className="mt-3 rounded-xl border border-amber-400 p-3 text-sm">
          <p>Aucune voix française détectée. Installe une voix « Français » dans les réglages du système, ou utilise la dictée visuelle : la phrase s’affiche brièvement, puis disparaît.</p>
          <button type="button" className="btn mt-2" disabled={flash || !!result} onClick={() => setFlash(true)}>👁 Afficher brièvement</button>
          {flash && <p className="mt-2 text-lg select-none">{text}</p>}
        </div>
      )}
      <textarea {...inputProps} aria-label="Écris ce que tu entends" rows={4} value={value} disabled={!!result || flash}
        onPaste={(e) => e.preventDefault()} onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
        className="field mt-3 text-lg" />
      {!result && <AccentBar />}
      {result && <DiffView result={result} given={value} />}
      <Actions done={!!result} onNext={onNext} onRetry={() => { setResult(null); setValue(''); }} />
    </form>
  );
}
