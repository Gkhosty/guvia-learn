'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Icon } from '@/components/Icon';
import { BarChart, Header, Progress, Stat, Tabs } from '@/components/ui';
import type { Content } from '@/lib/content';
import { AllContents } from '@/lib/content-loader';
import { ERROR_LABELS, type ErrorType } from '@/lib/correction';
import { AVAILABLE, levelInfo, levelOfItem, levelOfSession, type AvailableLevel } from '@/lib/levels';
import { buildCards, statusOf } from '@/lib/srs';
import { buckets, formatDuration, meanAccuracy, totalMs, typingStats, type Period } from '@/lib/stats';
import { useStore } from '@/lib/store';

type Scope = 'global' | AvailableLevel;

function Dashboard({ contents }: { contents: Content[] }) {
  const { progress, device } = useStore();
  const [scope, setScope] = useState<Scope>('global');
  const [period, setPeriod] = useState<Period>('jour');
  const scoped = contents.filter((c) => scope === 'global' || c.level === scope);
  const attempts = useMemo(() => progress.attempts.filter((a) => scope === 'global' || levelOfItem(a.itemId) === scope), [progress.attempts, scope]);
  const sessions = useMemo(() => progress.sessions.filter((s) => scope === 'global' || levelOfSession(s) === scope), [progress.sessions, scope]);

  const cards = useMemo(() => buildCards(attempts), [attempts]);
  const now = Date.now();
  const seen = new Set(attempts.map((a) => a.itemId));
  const status = (id: string) => statusOf(cards.get(id), now);
  const errorTypes = new Map<string, number>();
  const errorItems = new Map<string, number>();
  for (const a of attempts) {
    if (!a.correct && a.mode !== 'frappe') errorItems.set(a.itemId, (errorItems.get(a.itemId) ?? 0) + 1);
    a.errors.forEach((e) => errorTypes.set(e, (errorTypes.get(e) ?? 0) + 1));
  }
  const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const perLevel = scoped.map((c) => {
    const words = c.course.words;
    const chapters = c.course.chapters.filter((ch) => c.course.rules.some((r) => r.chapter === ch.id));
    const succeeded = new Set(attempts.filter((a) => a.correct).map((a) => a.itemId));
    return {
      level: c.level,
      seen: c.trackedIds.filter((id) => seen.has(id)).length,
      total: c.trackedIds.length,
      words: words.filter((w) => seen.has(w.id)).length,
      mastered: words.filter((w) => status(w.id) === 'maitrise').length,
      totalWords: words.length,
      rules: c.course.rules.filter((r) => c.ruleExercises(r.id).some((e) => seen.has(e.id))).length,
      rulesMastered: c.course.rules.filter((r) => c.ruleExercises(r.id).every((e) => status(e.id) === 'maitrise')).length,
      totalRules: c.course.rules.length,
      // Un chapitre est terminé quand chacun de ses exercices notés automatiquement a été réussi au moins une fois.
      chaptersDone: chapters.filter((ch) => c.course.exercises.filter((e) => !e.open && c.chapterOf(e.id) === ch.id).every((e) => succeeded.has(e.id))).length,
      totalChapters: chapters.length,
      due: c.trackedIds.filter((id) => status(id) === 'a-reviser').length,
    };
  });

  const speed = typingStats(sessions, device);
  const series = buckets(sessions, period, device);
  const label = (id: string) => {
    for (const c of contents) {
      const found = c.wordById.get(id)?.word ?? c.exerciseById.get(id)?.prompt ?? c.sentenceById.get(id)?.text;
      if (found) return `${c.level.toUpperCase()} · ${found}`;
    }
    return id;
  };
  const deviceName = device === 'tactile' ? 'clavier tactile' : 'clavier physique';

  return (
    <>
      <Header title="Tableau de bord">Calculé uniquement à partir de tes réponses. Les niveaux sont comptés séparément.</Header>
      <div className="mb-4 space-y-3">
        <Tabs label="Niveau affiché" value={scope} onChange={setScope} options={[['global', 'Global'], ...AVAILABLE.map((l): [Scope, string] => [l, l.toUpperCase()])]} />
        <div className="flex flex-wrap gap-2">
          <Link href="/revision" className="btn-primary"><Icon name="repeat" />Réviser</Link>
          <Link href="/frappe" className="btn"><Icon name="keyboard" />Taper</Link>
          <Link href="/dictee" className="btn"><Icon name="headphones" />Dictée</Link>
        </div>
      </div>
      {perLevel.map((p) => (
        <section key={p.level} className="card mb-3 space-y-3">
          <h2 className="font-semibold">{levelInfo(p.level).code} · {levelInfo(p.level).label} <span className="muted">— {p.due} à réviser</span></h2>
          <Progress label="Progression (éléments étudiés)" value={p.seen} total={p.total} />
          <Progress label="Mots étudiés" value={p.words} total={p.totalWords} />
          <Progress label="Mots maîtrisés" value={p.mastered} total={p.totalWords} />
          <Progress label="Règles étudiées" value={p.rules} total={p.totalRules} />
          <Progress label="Règles maîtrisées" value={p.rulesMastered} total={p.totalRules} />
          <Progress label="Chapitres terminés" value={p.chaptersDone} total={p.totalChapters} />
        </section>
      ))}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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
          {errorTypes.size === 0 ? <p className="muted">Aucune erreur enregistrée.</p> : (
            <ul>{top(errorTypes).map(([type, n]) => <li key={type} className="flex justify-between"><span>{ERROR_LABELS[type as ErrorType] ?? type}</span><span>{n}</span></li>)}</ul>
          )}
        </section>
        <section className="card min-w-0">
          <h2 className="font-semibold">Éléments les plus ratés</h2>
          {errorItems.size === 0 ? <p className="muted">Aucune erreur enregistrée.</p> : (
            <ul>{top(errorItems).map(([id, n]) => <li key={id} className="flex justify-between gap-2"><span className="truncate">{label(id)}</span><span>{n}×</span></li>)}</ul>
          )}
        </section>
      </div>
    </>
  );
}

export default function DashboardPage() {
  return <AllContents>{(contents) => <Dashboard contents={contents} />}</AllContents>;
}
