'use client';
import { useEffect, useState } from 'react';
import { DictationCard } from '@/components/practice';
import { Header, Tabs } from '@/components/ui';
import { shuffle } from '@/lib/civique';
import { useContent } from '@/lib/content-loader';
import { textKey, uniqueBy } from '@/lib/draw';
import { buildCards, byWeakness } from '@/lib/srs';
import { useStore } from '@/lib/store';
import { countWords } from '@/lib/text';
import { useSeries } from '@/lib/useSeries';

type Level = 'courtes' | 'longues' | 'paragraphes';
export default function DictationPage() {
  const { progress } = useStore();
  const { sentences, ranges } = useContent();
  const [level, setLevel] = useState<Level>('courtes');
  const [queue, setQueue] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const record = useSeries('dictee');

  useEffect(() => {
    const [min, max] = ranges[level];
    const ids = shuffle(uniqueBy(sentences.filter((s) => countWords(s.text) >= min && countWords(s.text) <= max), (s) => textKey(s.text)).map((s) => s.id))
      .sort(byWeakness(buildCards(progress.attempts)));
    setQueue(ids);
    setIndex(0);
    // La file n'est recalculée qu'au changement de niveau, pas après chaque réponse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  const item = sentences.find((s) => s.id === queue[index % (queue.length || 1)]);
  return (
    <>
      <Header title="Dictée">La phrase reste cachée jusqu’à la validation.</Header>
      <div className="mb-3"><Tabs label="Niveau" value={level} onChange={setLevel} options={[['courtes', 'Phrases courtes'], ['longues', 'Phrases longues'], ['paragraphes', 'Paragraphes']]} /></div>
      {item && <DictationCard key={`${item.id}-${index}`} id={item.id} text={item.text} page={item.page} onGrade={record} onNext={() => setIndex(index + 1)} />}
    </>
  );
}
