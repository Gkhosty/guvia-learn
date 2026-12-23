'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Logo } from '@/components/Brand';
import { Progress, Stat } from '@/components/ui';
import summary from '@/data/summary.json';
import { APP_NAME, TAGLINE } from '@/lib/brand';
import { AVAILABLE, LEVELS, levelInfo, levelOfItem, levelOfSession, type AvailableLevel } from '@/lib/levels';
import { buildCards, statusOf } from '@/lib/srs';
import { formatDuration, meanAccuracy, streak, todayMs, totalMs } from '@/lib/stats';
import { useStore } from '@/lib/store';
import type { Mode } from '@/lib/types';

const MODES: Record<Mode, [string, string]> = {
  frappe: ['/frappe', 'Frappe'], dictee: ['/dictee', 'Dictée'], vocabulaire: ['/vocabulaire', 'Vocabulaire'],
  grammaire: ['/grammaire', 'Grammaire'], revision: ['/revision', 'Révision'],
};
interface LevelSummary { total: number; ids?: string[]; chapters: { id: string; title: string; exercises: string[] }[]; rules: { title: string; exercises: string[] }[] }
const SUMMARY = summary as Record<AvailableLevel, LevelSummary>;

export default function HomePage() {
  const { progress: { attempts, sessions }, updateSettings, settings } = useStore();
  const router = useRouter();
  const cards = buildCards(attempts);
  const now = Date.now();
  const seen = new Set(attempts.map((a) => a.itemId));

  const open = (level: AvailableLevel, href: string) => {
    updateSettings({ level });
    router.push(href);
  };
  const studied = (level: AvailableLevel) => {
    const { ids } = SUMMARY[level];
    // A2/B1 : le préfixe suffit (hors items de frappe libre) ; B2 : liste exacte des identifiants historiques.
    return ids ? ids.filter((id) => seen.has(id)).length
      : [...seen].filter((id) => levelOfItem(id) === level && !id.includes(':frappe-')).length;
  };
  const due = (level: AvailableLevel) => [...cards].filter(([id, c]) => levelOfItem(id) === level && statusOf(c, now) === 'a-reviser').length;
  const last = sessions.at(-1);
  const lesson = settings.lastLesson;
  const newcomer = !attempts.length && !sessions.length && !lesson;
  const minutes = Math.floor(todayMs(sessions, now) / 60000);
  const days = streak(sessions, now);
  const recommendations = AVAILABLE.map((level) => {
    const count = due(level);
    const next = SUMMARY[level].rules.find((r) => !r.exercises.some((id) => seen.has(id)));
    return { level, count, next };
  });

  return (
    <>
      <section className="rounded-2xl bg-[#05060a] p-5 text-center text-white">
        <Logo className={`mx-auto ${newcomer ? 'w-48 sm:w-60' : 'w-28 sm:w-36'}`} />
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{APP_NAME}</h1>
        <p className="mt-1 text-slate-300">{TAGLINE}</p>
        {newcomer && <p className="mx-auto mt-3 max-w-xl text-sm text-slate-400">Frappe, dictée, vocabulaire, grammaire et révision espacée, à partir de supports de cours organisés par niveau.</p>}
        <div className="mt-4 flex flex-wrap justify-center gap-2 empty:hidden">
          {lesson && <Link href={lesson.path} className="btn-primary !h-auto py-2">Reprendre ma leçon : {lesson.title}</Link>}
          {last && (
            <button type="button" className={lesson ? 'btn !border-slate-600 !bg-transparent !text-white' : 'btn-primary'} onClick={() => open(levelOfSession(last), MODES[last.mode][0])}>
              Reprendre : {levelOfSession(last).toUpperCase()} · {MODES[last.mode][1]}
            </button>
          )}
        </div>
      </section>

      {!newcomer && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="card">
            <Progress label="Objectif du jour (minutes)" value={Math.min(minutes, settings.goalMinutes)} total={settings.goalMinutes} />
            <p className="muted mt-2">{minutes >= settings.goalMinutes ? 'Objectif atteint. Bravo !' : 'Les exercices comptent, pas la lecture des leçons.'}</p>
          </div>
          <div className="card">
            <p className="text-2xl font-bold">{days} {days > 1 ? 'jours' : 'jour'}</p>
            <p className="muted">{days ? 'de suite avec une séance' : 'Fais une séance pour commencer une série.'}</p>
          </div>
        </div>
      )}

      <h2 className="mt-6 mb-2 text-lg font-semibold">Choisis ton niveau</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {LEVELS.map((l) => (
          <li key={l.id} className={`card ${l.available ? '' : 'border-dashed opacity-60'} ${settings.level === l.id ? '!border-indigo-500' : ''}`}>
            <p className="text-2xl font-bold">{l.code}</p>
            <p className="text-sm">{l.label}</p>
            {l.available ? (
              <>
                <div className="mt-3"><Progress label="Progression" value={studied(l.id)} total={SUMMARY[l.id].total} /></div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn-primary" onClick={() => open(l.id, '/bibliotheque')}>Chapitres</button>
                  <button type="button" className="btn" onClick={() => open(l.id, '/entrainement')}>Exercices</button>
                  <button type="button" className="btn" onClick={() => open(l.id, '/dictee')}>Dictée</button>
                </div>
              </>
            ) : <p className="mt-3 inline-block rounded-full border border-slate-400 px-3 py-1 text-sm">Bientôt disponible</p>}
          </li>
        ))}
      </ul>
      <Link href="/civique" className="card mt-3 block hover:border-indigo-400">
        <span className="block font-semibold">Test civique</span>
        <span className="muted">Leçons, séries de questions et examen blanc de 40 questions.</span>
      </Link>

      {!newcomer && (<>
      <h2 className="mt-6 mb-2 text-lg font-semibold">Recommandé pour toi</h2>
      <ul className="space-y-2">
        {recommendations.map(({ level, count, next }) => (
          <li key={level} className="card flex flex-wrap items-center justify-between gap-2 !p-3">
            <span className="min-w-0"><strong>{levelInfo(level).code}</strong> · {count ? `${count} élément(s) à réviser` : next ? `Prochaine séance : ${next.title}` : 'Toutes les séances ont été commencées'}</span>
            <button type="button" className="btn" onClick={() => open(level, count ? '/revision' : '/grammaire')}>{count ? 'Réviser' : 'Ouvrir'}</button>
          </li>
        ))}
      </ul>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Statistiques générales</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Séances" value={sessions.length} />
        <Stat label="Temps total" value={formatDuration(totalMs(sessions))} />
        <Stat label="Précision" value={sessions.length ? `${meanAccuracy(sessions)} %` : '—'} />
        <Stat label="Dictées" value={attempts.filter((a) => a.mode === 'dictee').length} />
      </div>
      <p className="mt-2"><Link href="/tableau-de-bord" className="underline">Voir le tableau de bord détaillé</Link></p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Dernières séances</h2>
      {sessions.length === 0 ? <p className="card">Aucune séance pour le moment. Choisis un niveau pour commencer.</p> : (
        <ul className="space-y-2">
          {sessions.slice(-4).reverse().map((s) => (
            <li key={s.id} className="card flex justify-between gap-2 !p-3 text-sm">
              <span><strong>{levelOfSession(s).toUpperCase()}</strong> · {MODES[s.mode][1]} · {s.accuracy} %</span>
              <time className="muted">{new Date(s.ts).toLocaleDateString('fr-FR')}</time>
            </li>
          ))}
        </ul>
      )}
      </>)}
    </>
  );
}
