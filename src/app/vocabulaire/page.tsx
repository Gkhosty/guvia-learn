'use client';
import { useMemo, useState } from 'react';
import { WORD_KINDS, WordCard, type WordKind } from '@/components/practice';
import { Header, Tabs } from '@/components/ui';
import { shuffle } from '@/lib/civique';
import { useContent } from '@/lib/content-loader';
import { textKey, uniqueBy } from '@/lib/draw';
import { buildCards, byWeakness, statusOf, STATUS_LABELS } from '@/lib/srs';
import { useStore } from '@/lib/store';
import { stripAccents } from '@/lib/text';
import { useSeries } from '@/lib/useSeries';

export default function VocabularyPage() {
  const { progress } = useStore();
  const { course, level } = useContent();
  const [view, setView] = useState<'fiches' | 'exercices' | 'expressions'>('fiches');
  const [theme, setTheme] = useState('');
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<WordKind>('definition');
  const [queue, setQueue] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const record = useSeries('vocabulaire');
  const cards = useMemo(() => buildCards(progress.attempts), [progress.attempts]);
  const themes = [...new Set(course.words.map((w) => w.theme))];
  const norm = (s: string) => stripAccents(s.toLowerCase());
  const words = course.words.filter((w) => (!theme || w.theme === theme) && norm(w.word).includes(norm(search)));

  const start = (nextTheme = theme) => {
    const list = uniqueBy(course.words.filter((w) => !nextTheme || w.theme === nextTheme), (w) => textKey(w.word));
    const ids = shuffle(list.map((w) => w.id)).sort(byWeakness(cards));
    setQueue(ids);
    setIndex(0);
  };
  const current = course.words.find((w) => w.id === queue[index % (queue.length || 1)]);

  return (
    <>
      <Header title="Vocabulaire">{level.toUpperCase()} : {course.words.length} mots et {course.expressions.length} expressions des documents.</Header>
      <div className="mb-3 space-y-2">
        <Tabs label="Vue" value={view} onChange={(v) => { setView(v); if (v === 'exercices') start(); }} options={[['fiches', 'Fiches'], ['exercices', 'Exercices'], ['expressions', 'Expressions']]} />
        {view !== 'expressions' && (
          <select aria-label="Thème" value={theme} onChange={(e) => { setTheme(e.target.value); start(e.target.value); }} className="field">
            <option value="">Tous les thèmes</option>
            {themes.map((t) => <option key={t}>{t}</option>)}
          </select>
        )}
      </div>

      {view === 'fiches' && (
        <>
          <input type="text" aria-label="Rechercher un mot" placeholder="Rechercher un mot" value={search} onChange={(e) => setSearch(e.target.value)} className="field mb-3" />
          <p className="muted mb-3">{level === 'b2'
            ? 'Seuls le mot, son thème et sa page viennent du PDF. Les rubriques « Ajouté » ont été rédigées en complément et méritent une vérification au dictionnaire en cas de doute.'
            : 'Mots et définitions repris tels quels des livrets. Genre et pluriel n’y sont pas précisés : rien n’a été ajouté.'}</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {words.map((w) => (
              <li key={w.id} className="card">
                <p className="text-lg font-semibold">{w.word}</p>
                <p className="muted">{w.theme} · {w.doc ? w.doc.toUpperCase() : 'PDF'} p. {w.page} · {STATUS_LABELS[statusOf(cards.get(w.id), Date.now())]}</p>
                {w.added ? (
                  <dl className="mt-2 border-l-4 border-amber-400 pl-3 text-sm">
                    <dt className="font-semibold text-amber-700 dark:text-amber-400">Ajouté</dt>
                    <dd>{w.added.definition}</dd>
                    <dd>Catégorie : {w.added.category}{w.added.gender && ` · genre : ${w.added.gender}`}</dd>
                    {w.added.plural && <dd>Pluriel : {w.added.plural}</dd>}
                    <dd className="italic">{w.added.example}</dd>
                  </dl>
                ) : <p className="mt-2 text-sm">{w.definition}</p>}
              </li>
            ))}
          </ul>
        </>
      )}

      {view === 'exercices' && (
        <>
          <div className="mb-3"><Tabs label="Type d’exercice" value={kind} onChange={setKind} options={WORD_KINDS} /></div>
          {current && <WordCard key={`${current.id}-${kind}-${index}`} word={current} kind={kind} onGrade={record} onNext={() => setIndex(index + 1)} />}
        </>
      )}

      {view === 'expressions' && [...new Set(course.expressions.map((e) => e.theme))].map((t) => (
        <section key={t} className="card mb-3">
          <h2 className="font-semibold">{t}</h2>
          <ul className="list-disc pl-5">{course.expressions.filter((e) => e.theme === t).map((e) => <li key={e.id}>{e.text} <span className="muted">p. {e.page}</span></li>)}</ul>
        </section>
      ))}
    </>
  );
}
