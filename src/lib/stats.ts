import type { Device, Session } from './types';

export type Period = 'jour' | 'semaine' | 'mois';
export interface Bucket { label: string; minutes: number; accuracy: number; wpm: number; count: number }

const startOf = (ts: number, period: Period) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  if (period === 'semaine') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (period === 'mois') d.setDate(1);
  return d;
};
const average = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0);

export function typingStats(sessions: Session[], device: Device) {
  const values = sessions.filter((s) => s.mode === 'frappe' && s.device === device).map((s) => s.wpm ?? 0);
  return { average: average(values), record: Math.max(0, ...values), count: values.length };
}

export const meanAccuracy = (sessions: Session[]) => average(sessions.map((s) => s.accuracy));
export const totalMs = (sessions: Session[]) => sessions.reduce((n, s) => n + s.durationMs, 0);

export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m} min ${s % 60} s` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** Regroupe les séances ; la vitesse ne mélange jamais tactile et clavier physique. */
export function buckets(sessions: Session[], period: Period, device: Device, limit = 12): Bucket[] {
  const groups = new Map<number, Session[]>();
  for (const s of sessions) {
    const key = startOf(s.ts, period).getTime();
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .slice(-limit)
    .map(([key, list]) => ({
      label: new Date(key).toLocaleDateString('fr-FR', period === 'mois' ? { month: 'short', year: '2-digit' } : { day: '2-digit', month: '2-digit' }),
      minutes: Math.round((totalMs(list) / 60000) * 10) / 10,
      accuracy: meanAccuracy(list),
      wpm: average(list.filter((s) => s.mode === 'frappe' && s.device === device).map((s) => s.wpm ?? 0)),
      count: list.length,
    }));
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Temps enregistré depuis minuit (heure de l'appareil). */
export const todayMs = (sessions: Session[], now: number) => totalMs(sessions.filter((s) => dayKey(new Date(s.ts)) === dayKey(new Date(now))));

/** Jours consécutifs avec au moins une séance. La série tient encore tant que la journée en cours n'est pas finie. */
export function streak(sessions: Session[], now: number): number {
  const days = new Set(sessions.map((s) => dayKey(new Date(s.ts))));
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0); // midi : les changements d'heure ne décalent pas le jour
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (days.has(dayKey(cursor))) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}
