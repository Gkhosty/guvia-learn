'use client';
import { useMemo, useState } from 'react';
import { ExerciseCard } from '@/components/practice';
import { Blocks } from '@/components/Blocks';
import { Header, Progress } from '@/components/ui';
import { useContent } from '@/lib/content-loader';
import { buildCards, byWeakness } from '@/lib/srs';
import { useStore } from '@/lib/store';
import { useSeries } from '@/lib/useSeries';
import type { Rule } from '@/lib/types';

/** Maîtrise d'un exercice : niveau de répétition espacée atteint, sur 4. */
function useMastery() {
  const { progress } = useStore();
  const { ruleExercises } = useContent();
  const cards = useMemo(() => buildCards(progress.attempts), [progress.attempts]);
  return (rule: Rule) => {
    const list = ruleExercises(rule.id);
    return Math.round((list.reduce((n, e) => n + Math.min(cards.get(e.id)?.level ?? 0, 4), 0) / (list.length * 4)) * 100);
  };
}

function RuleView({ rule, onBack }: { rule: Rule; onBack: () => void }) {
  const { ruleExercises, ruleSections } = useContent();
  const { progress } = useStore();
  // Ordre fixé à l'ouverture : à revoir, puis jamais faits (dans l'ordre du livret), puis réussis.
  const [list] = useState(() => {
    const byId = new Map(ruleExercises(rule.id).map((e) => [e.id, e]));
    return [...byId.keys()].sort(byWeakness(buildCards(progress.attempts))).map((id) => byId.get(id)!);
  });
  const [index, setIndex] = useState(0);
  const record = useSeries('grammaire');
  const exercise = list[index % list.length]!;
  return (
    <>
      <button type="button" className="btn mb-3" onClick={onBack}>← Toutes les règles</button>
      <Header title={rule.title}>{rule.doc ? `${rule.seance} · ${rule.doc.toUpperCase()} p. ${rule.page}` : `PDF p. ${rule.page}`}</Header>
      {ruleSections(rule).map((s, i) => (
        <section key={s.id} className="card mb-3">
          {i > 0 && <h2 className="mb-2 font-semibold">{s.title}</h2>}
          <Blocks blocks={s.blocks} />
        </section>
      ))}
      <h2 className="mt-5 mb-2 text-lg font-semibold">Exercices ({(index % list.length) + 1}/{list.length})</h2>
      <ExerciseCard key={`${exercise.id}-${index}`} exercise={exercise} onGrade={record} onNext={() => setIndex(index + 1)} />
    </>
  );
}

export default function GrammarPage() {
  const [selected, setSelected] = useState<Rule | null>(null);
  const mastery = useMastery();
  const { course, level } = useContent();
  if (selected) return <RuleView rule={selected} onBack={() => setSelected(null)} />;
  return (
    <>
      <Header title="Grammaire et conjugaison">{level === 'b2' ? 'Organisée selon les chapitres du PDF.' : `${level.toUpperCase()} : une règle et ses exercices par séance, dans l’ordre des livrets.`}</Header>
      {course.chapters.filter((c) => course.rules.some((r) => r.chapter === c.id)).map((c) => (
        <section key={c.id} className="mb-5">
          <h2 className="mb-2 font-semibold">{c.title}</h2>
          <ul className="grid gap-2">
            {course.rules.filter((r) => r.chapter === c.id).map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setSelected(r)} className="card w-full cursor-pointer text-left hover:border-indigo-400">
                  <Progress label={r.title} value={mastery(r)} total={100} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
