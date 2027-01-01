'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BOOKLET_EXAM, EXAM_MINUTES, mixedExam, PASS_SCORE, pickSeries, QUESTIONS, THEMES, type CivicQuestion,
} from '@/lib/civique';
import { draw } from '@/lib/draw';
import { loadResults, saveResults, type CivicResults } from '@/lib/civique-storage';
import { Header, Progress, Tabs } from './ui';

const LETTERS = 'ABCD';
const NOT_SAVED = 'Impossible d’enregistrer le résultat sur cet appareil (stockage bloqué ou plein).';

function useResults() {
  const [results, setResults] = useState<CivicResults>({ last: {}, exams: [] });
  const refresh = useCallback(() => setResults(loadResults()), []);
  useEffect(refresh, [refresh]);
  return [results, refresh] as const;
}

function Source({ question }: { question: CivicQuestion }) {
  if (!question.source) return null;
  return (
    <p className="muted mt-2 text-sm">Question officielle, réponse non officielle.{' '}
      <a className="underline" href={question.source} target="_blank" rel="noopener noreferrer">Vérifier ({new URL(question.source).hostname.replace(/^www\./, '')})</a>
    </p>
  );
}

function Choices({ question, selected, reveal, onSelect }: { question: CivicQuestion; selected: number | undefined; reveal: boolean; onSelect: (i: number) => void }) {
  return (
    <div role="group" aria-label="Réponses" className="mt-3 flex flex-col gap-2">
      {question.options.map((text, i) => {
        const right = reveal && i === question.answer;
        const wrong = reveal && i === selected && !right;
        return (
          <button type="button" key={i} aria-pressed={selected === i} disabled={reveal} onClick={() => onSelect(i)}
            className={`btn w-full !justify-start gap-3 py-2 text-left disabled:opacity-100 ${right ? '!border-emerald-500 !bg-emerald-50 dark:!bg-emerald-950/40' : wrong ? '!border-red-500 !bg-red-50 dark:!bg-red-950/40' : selected === i ? 'btn-active' : ''}`}>
            <span className="font-semibold">{LETTERS[i]}</span><span className="min-w-0">{text}</span>
            {right && <span className="ml-auto text-sm">Bonne réponse</span>}
            {wrong && <span className="ml-auto text-sm">Ta réponse</span>}
          </button>
        );
      })}
    </div>
  );
}

export function CivicHome() {
  const [{ last, exams }] = useResults();
  return (
    <>
      <Header title="Test civique">Pour s’entraîner à l’examen civique, avec {QUESTIONS.length} questions : le livret « Réussir le test civique » (niveau A2), la liste officielle pour la naturalisation et des questions pour préparer l’entretien.</Header>
      <section className="card mb-4">
        <h2 className="font-semibold">Examen blanc</h2>
        <p className="muted mt-1">40 questions, {EXAM_MINUTES} minutes. Il faut {PASS_SCORE} bonnes réponses.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/civique/examen" className="btn-primary">Passer un examen blanc</Link>
          <Link href="/frappe?type=civique" className="btn">Taper les questions</Link>
        </div>
        {exams.length > 0 && <p className="muted mt-3">Derniers scores : {exams.slice(-5).reverse().map((e) => `${e.score}/40`).join(' · ')}</p>}
      </section>
      <h2 className="mb-2 font-semibold">Les 5 thèmes</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {THEMES.map((t) => {
          const questions = QUESTIONS.filter((q) => q.theme === t.id);
          return (
            <li key={t.id}>
              <Link href={`/civique/${t.id}`} className="card block h-full hover:border-indigo-400">
                <p className="mb-2 font-semibold">{t.id}. {t.title}</p>
                <Progress label="Questions réussies" value={questions.filter((q) => last[q.id]).length} total={questions.length} />
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="muted mt-4">Ce n’est pas un document officiel. Les règles et les chiffres peuvent changer : vérifie sur <a className="underline" href="https://www.service-public.gouv.fr/particuliers/vosdroits/F39426" target="_blank" rel="noopener">service-public.gouv.fr</a>.</p>
      <p className="muted mt-1">Questions officielles : ministère de l’Intérieur. Réponses proposées, non officielles : <a className="underline" href="https://qcm-examen-civique-gratuit.fr/" target="_blank" rel="noopener">QCM Examen Civique Gratuit</a> (Licence Ouverte 2.0). Les mauvaises réponses de ces questions sont écrites pour Guvia Learn, comme les questions pour l’entretien.</p>
      <p className="muted mt-1">Tes résultats du test civique restent sur cet appareil. Ils ne sont pas dans la sauvegarde exportée.</p>
    </>
  );
}

function Series({ theme }: { theme: number }) {
  const [series, setSeries] = useState<CivicQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number>();
  const [score, setScore] = useState(0);
  const [warning, setWarning] = useState('');
  const start = useCallback(() => {
    setSeries(pickSeries(theme, loadResults().last));
    setIndex(0);
    setSelected(undefined);
    setScore(0);
  }, [theme]);
  useEffect(start, [start]);

  const question = series[index];
  if (!series.length) return null;
  if (!question) {
    return (
      <div className="card" role="status">
        <p className="text-lg font-semibold">Série terminée : {score}/{series.length}</p>
        <button type="button" className="btn-primary mt-3" onClick={start}>Nouvelle série</button>
      </div>
    );
  }
  const answer = (i: number) => {
    const right = i === question.answer;
    setSelected(i);
    if (right) setScore((s) => s + 1);
    setWarning(saveResults((r) => ({ ...r, last: { ...r.last, [question.id]: right } })) ? '' : NOT_SAVED);
  };
  return (
    <section className="card">
      <p className="muted">Question {index + 1} / {series.length}{question.situation ? ' · Mise en situation' : ''}</p>
      <h2 className="mt-1 text-lg font-semibold">{question.question}</h2>
      <Choices question={question} selected={selected} reveal={selected !== undefined} onSelect={answer} />
      {selected !== undefined && (
        <>
          <p role="status" className="mt-3 font-semibold">{selected === question.answer ? 'Correct' : `Raté. La bonne réponse est ${LETTERS[question.answer]}.`}</p>
          <Source question={question} />
          <button type="button" className="btn-primary mt-2" onClick={() => { setIndex(index + 1); setSelected(undefined); }}>{index + 1 === series.length ? 'Voir mon score' : 'Question suivante'}</button>
        </>
      )}
      {warning && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{warning}</p>}
    </section>
  );
}

export function CivicTheme({ theme }: { theme: number }) {
  const [view, setView] = useState<'lire' | 'exercices'>('lire');
  const t = THEMES.find((x) => x.id === theme)!;
  const pages = Array.from({ length: t.to - t.from + 1 }, (_, i) => t.from + i);
  return (
    <>
      <Link href="/civique" className="btn mb-3">← Test civique</Link>
      <Header title={`${t.id}. ${t.title}`} />
      <div className="mb-3"><Tabs label="Affichage du thème" value={view} onChange={setView} options={[['lire', 'Lire la leçon'], ['exercices', 'M’entraîner']]} /></div>
      {view === 'exercices' ? <Series theme={theme} /> : (
        <div className="space-y-3">
          <p className="muted">Touche une page pour l’agrandir.</p>
          {pages.map((page) => (
            <a key={page} href={`/livrets/civique/${page}.webp`} target="_blank" rel="noopener" className="block">
              {/* eslint-disable-next-line @next/next/no-img-element -- export statique, images déjà optimisées */}
              <img src={`/livrets/civique/${page}.webp`} alt={`Page ${page} du livret du test civique`} width={1100} height={1556} loading="lazy" className="h-auto w-full rounded border border-slate-200 bg-white" />
            </a>
          ))}
        </div>
      )}
    </>
  );
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function CivicExam() {
  const [exam, setExam] = useState<{ questions: CivicQuestion[]; mixed: boolean; end: number }>();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [index, setIndex] = useState(0);
  const [left, setLeft] = useState(EXAM_MINUTES * 60);
  const [done, setDone] = useState(false);
  const [warning, setWarning] = useState('');
  const saved = useRef(false);

  const start = (mixed: boolean) => {
    saved.current = false;
    setExam({ questions: mixed ? mixedExam(Math.random, (deck, pool, count) => draw(deck, pool, (q) => q.id, count)) : BOOKLET_EXAM, mixed, end: Date.now() + EXAM_MINUTES * 60_000 });
    setAnswers({});
    setIndex(0);
    setLeft(EXAM_MINUTES * 60);
    setDone(false);
  };

  const running = Boolean(exam) && !done;
  useEffect(() => {
    if (!running || !exam) return;
    const tick = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((exam.end - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) setDone(true);
    }, 500);
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => { clearInterval(tick); window.removeEventListener('beforeunload', warn); };
  }, [running, exam]);

  const score = exam ? exam.questions.filter((q, i) => answers[i] === q.answer).length : 0;
  useEffect(() => {
    if (!done || !exam || saved.current) return;
    saved.current = true;
    const ok = saveResults((r) => ({ ...r, exams: [...r.exams, { ts: Date.now(), score, mixed: exam.mixed }].slice(-20) }));
    setWarning(ok ? '' : NOT_SAVED);
  }, [done, exam, score]);

  if (!exam) {
    return (
      <>
        <Link href="/civique" className="btn mb-3">← Test civique</Link>
        <Header title="Examen blanc">40 questions, {EXAM_MINUTES} minutes. Les réponses sont corrigées à la fin.</Header>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => start(false)}>Examen du livret</button>
          <button type="button" className="btn" onClick={() => start(true)}>Examen mélangé</button>
        </div>
      </>
    );
  }

  if (done) {
    const passed = score >= PASS_SCORE;
    return (
      <>
        <Header title={`Score : ${score}/40`}>{passed ? 'Bravo, c’est réussi.' : `Il faut ${PASS_SCORE} bonnes réponses.`}</Header>
        {warning && <p role="alert" className="mb-3 text-sm text-red-700 dark:text-red-300">{warning}</p>}
        <div className="mb-4 flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => setExam(undefined)}>Nouvel examen</button>
          <Link href="/civique" className="btn">Retour aux thèmes</Link>
        </div>
        <ul className="card mb-4 space-y-2">
          {THEMES.map((t) => {
            const indexes = exam.questions.flatMap((q, i) => (q.theme === t.id ? [i] : []));
            return <li key={t.id}><Progress label={t.title} value={indexes.filter((i) => answers[i] === exam.questions[i]!.answer).length} total={indexes.length} /></li>;
          })}
        </ul>
        {exam.questions.map((q, i) => answers[i] !== q.answer && (
          <section key={q.id} className="card mb-3">
            <p className="muted">Question {i + 1} · {answers[i] === undefined ? 'sans réponse' : 'ratée'}</p>
            <h2 className="mt-1 font-semibold">{q.question}</h2>
            <Choices question={q} selected={answers[i]} reveal onSelect={() => undefined} />
            <Source question={q} />
          </section>
        ))}
      </>
    );
  }

  const question = exam.questions[index]!;
  const answered = Object.keys(answers).length;
  const finish = () => {
    if (answered === exam.questions.length || window.confirm(`Il reste ${exam.questions.length - answered} question(s) sans réponse. Terminer ?`)) setDone(true);
  };
  return (
    <section className="card">
      <div className="muted flex justify-between gap-2"><span>Question {index + 1} / {exam.questions.length} · {answered} réponse(s)</span><span role="timer" aria-label="Temps restant" className="tabular-nums">{clock(left)}</span></div>
      <h1 className="mt-2 text-lg font-semibold">{question.question}</h1>
      <Choices question={question} selected={answers[index]} reveal={false} onSelect={(i) => setAnswers({ ...answers, [index]: i })} />
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn" disabled={index === 0} onClick={() => setIndex(index - 1)}>Précédente</button>
        {index < exam.questions.length - 1 && <button type="button" className="btn-primary" onClick={() => setIndex(index + 1)}>Suivante</button>}
        <button type="button" className={index === exam.questions.length - 1 ? 'btn-primary' : 'btn ml-auto'} onClick={finish}>Terminer l’examen</button>
      </div>
    </section>
  );
}
