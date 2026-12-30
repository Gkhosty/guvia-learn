'use client';
import { useMemo, useState } from 'react';
import { DictationCard, ExerciseCard, WordCard, type Grade } from '@/components/practice';
import { Header, Tabs } from '@/components/ui';
import { shuffle } from '@/lib/civique';
import { useContent } from '@/lib/content-loader';
import { buildCards, byWeakness, statusOf, STATUS_LABELS, type Status } from '@/lib/srs';
import { useStore } from '@/lib/store';
import { useSeries } from '@/lib/useSeries';

type Filter = 'dues' | 'erreurs' | 'chapitre';

function Item({ id, onGrade, onNext }: { id: string; onGrade: Grade; onNext: () => void }) {
  const { wordById, exerciseById, sentenceById } = useContent();
  const word = wordById.get(id);
  if (word) return <WordCard word={word} kind="definition" onGrade={onGrade} onNext={onNext} />;
  const exercise = exerciseById.get(id);
  if (exercise) return <ExerciseCard exercise={exercise} onGrade={onGrade} onNext={onNext} />;
  const s = sentenceById.get(id)!;
  return <DictationCard id={s.id} text={s.text} page={s.page} onGrade={onGrade} onNext={onNext} />;
}

export default function ReviewPage() {
  const { progress } = useStore();
  const { course, chapterOf, trackedIds } = useContent();
  const [filter, setFilter] = useState<Filter>('dues');
  const chapters = course.chapters.filter((c) => trackedIds.some((id) => chapterOf(id) === c.id));
  const [chapter, setChapter] = useState(chapters[0]!.id);
  const [queue, setQueue] = useState<string[] | null>(null);
  const [index, setIndex] = useState(0);
  const record = useSeries('revision');
  const cards = useMemo(() => buildCards(progress.attempts), [progress.attempts]);
  const now = Date.now();

  const candidates = trackedIds.filter((id) => {
    if (filter === 'dues') return statusOf(cards.get(id), now) === 'a-reviser';
    if (filter === 'erreurs') return (cards.get(id)?.errors ?? 0) > 0;
    return chapterOf(id) === chapter;
  });
  const counts = trackedIds.reduce<Record<Status, number>>((acc, id) => {
    acc[statusOf(cards.get(id), now)]++;
    return acc;
  }, { nouveau: 0, apprentissage: 0, maitrise: 0, 'a-reviser': 0 });
  const reset = () => { setQueue(null); setIndex(0); };

  return (
    <>
      <Header title="Révision personnalisée">Intervalles : 1, 3, 7 puis 14 jours. Une erreur remet l’élément à réviser immédiatement.</Header>
      <ul className="mb-3 flex flex-wrap gap-2 text-sm">
        {(Object.keys(counts) as Status[]).map((s) => <li key={s} className="card !px-3 !py-2">{STATUS_LABELS[s]} : <strong>{counts[s]}</strong></li>)}
      </ul>
      <div className="mb-3 space-y-2">
        <Tabs label="Que réviser" value={filter} onChange={(f) => { setFilter(f); reset(); }} options={[['dues', 'À réviser'], ['erreurs', 'Mes erreurs'], ['chapitre', 'Un chapitre']]} />
        {filter === 'chapitre' && (
          <select aria-label="Chapitre" value={chapter} onChange={(e) => { setChapter(e.target.value); reset(); }} className="field">
            {chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        )}
      </div>
      {!queue ? (
        <button type="button" className="btn-primary" disabled={!candidates.length}
          onClick={() => setQueue(shuffle(candidates).sort(byWeakness(cards)))}>
          {candidates.length ? `Commencer (${candidates.length})` : 'Rien à réviser ici'}
        </button>
      ) : index < queue.length ? (
        <>
          <p className="muted mb-2">{index + 1} / {queue.length}</p>
          <Item key={`${queue[index]}-${index}`} id={queue[index]!} onGrade={record} onNext={() => setIndex(index + 1)} />
        </>
      ) : (
        <div className="card" role="status"><p className="mb-3 font-semibold">Révision terminée.</p><button type="button" className="btn" onClick={reset}>Retour</button></div>
      )}
    </>
  );
}
