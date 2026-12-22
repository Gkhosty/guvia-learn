'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { BarChart, Header, Progress, Stat, Tabs } from '@/components/ui';
import { course, exerciseById, ruleExercises, sentenceById, trackedIds, wordById } from '@/lib/content';
import { ERROR_LABELS, type ErrorType } from '@/lib/correction';
import { buildCards, statusOf } from '@/lib/srs';
import { buckets, formatDuration, meanAccuracy, totalMs, typingStats, type Period } from '@/lib/stats';
import { useStore } from '@/lib/store';

export default function Dashboard() {
  const { progress: { attempts, sessions }, device } = useStore();
  const [period, setPeriod] = useState<Period>('jour');
  const data = useMemo(() => {
    const cards = buildCards(attempts);
    const now = Date.now();
    const seen = new Set(attempts.map((a) => a.itemId));
    const errorTypes = new Map<string, number>();
    const errorItems = new Map<string, number>();
    for (const a of attempts) {
      if (!a.correct && a.mode !== 'frappe') errorItems.set(a.itemId, (errorItems.get(a.itemId) ?? 0) + 1);
      a.errors.forEach((e) => errorTypes.set(e, (errorTypes.get(e) ?? 0) + 1));
    }
    const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const status = (id: string) => statusOf(cards.get(id), now);
    return {
      seen: trackedIds.filter((id) => seen.has(id)).length,
      words: course.words.filter((w) => seen.has(w.id)).length,
      mastered: course.words.filter((w) => status(w.id) === 'maitrise').length,
      rules: course.rules.filter((r) => ruleExercises(r.id).some((e) => seen.has(e.id))).length,
      rulesMastered: course.rules.filter((r) => ruleExercises(r.id).every((e) => status(e.id) === 'maitrise')).length,
      due: [...cards.keys()].filter((id) => status(id) === 'a-reviser').length,
      errorTypes: top(errorTypes),
      errorItems: top(errorItems),
    };
  }, [attempts]);

  const speed = typingStats(sessions, device);
  const series = buckets(sessions, period, device);
  const label = (id: string) => wordById.get(id)?.word ?? exerciseById.get(id)?.prompt ?? sentenceById.get(id)?.text ?? id;
  const deviceName = device === 'tactile' ? 'clavier tactile' : 'clavier physique';

  return (
    <>
      <Header title="Tableau de bord">{course.titre}</Header>
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/revision" className="btn-primary">🔁 Réviser ({data.due})</Link>
        <Link href="/frappe" className="btn">⌨️ Taper</Link>
        <Link href="/dictee" className="btn">🎧 Dictée</Link>
      </div>
      <div className="card space-y-3">
        <Progress label="Progression globale (éléments étudiés)" value={data.seen} total={trackedIds.length} />
        <Progress label="Mots étudiés" value={data.words} total={course.words.length} />
        <Progress label="Mots maîtrisés" value={data.mastered} total={course.words.length} />
        <Progress label="Règles étudiées" value={data.rules} total={course.rules.length} />
        <Progress label="Règles maîtrisées" value={data.rulesMastered} total={course.rules.length} />
        <p className="muted">Contenu du PDF intégré : {course.pages}/{course.pages} pages. <Link href="/couverture" className="underline">Rapport de couverture</Link></p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Vitesse moyenne" value={`${speed.average} MPM`} hint={deviceName} />
        <Stat label="Record" value={`${speed.record} MPM`} hint={deviceName} />
        <Stat label="Précision moyenne" value={sessions.length ? `${meanAccuracy(sessions)} %` : '—'} />
        <Stat label="Temps d’entraînement" value={formatDuration(totalMs(sessions))} />
        <Stat label="Dictées réalisées" value={attempts.filter((a) => a.mode === 'dictee').length} />
        <Stat label="Séances" value={sessions.length} />
      </div>
      <div className="mt-4 space-y-3">
        <Tabs label="Période des graphiques" value={period} onChange={setPeriod} options={[['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois']]} />
        <BarChart title="Temps d’entraînement" unit="min" data={series.map((b) => ({ label: b.label, value: b.minutes }))} />
        <BarChart title="Précision" unit="%" data={series.map((b) => ({ label: b.label, value: b.accuracy }))} />
        <BarChart title={`Vitesse de frappe (${deviceName})`} unit="MPM" data={series.filter((b) => b.wpm > 0).map((b) => ({ label: b.label, value: b.wpm }))} />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <section className="card">
          <h2 className="font-semibold">Types d’erreurs fréquents</h2>
          {data.errorTypes.length === 0 ? <p className="muted">Aucune erreur enregistrée.</p> : (
            <ul>{data.errorTypes.map(([type, n]) => <li key={type} className="flex justify-between"><span>{ERROR_LABELS[type as ErrorType] ?? type}</span><span>{n}</span></li>)}</ul>
          )}
        </section>
        <section className="card">
          <h2 className="font-semibold">Éléments les plus ratés</h2>
          {data.errorItems.length === 0 ? <p className="muted">Aucune erreur enregistrée.</p> : (
            <ul>{data.errorItems.map(([id, n]) => <li key={id} className="flex justify-between gap-2"><span className="truncate">{label(id)}</span><span>{n}×</span></li>)}</ul>
          )}
        </section>
      </div>
    </>
  );
}
