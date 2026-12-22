import { effectiveTs, isAttempt, isSession } from './progress';
import type { Attempt, Session } from './types';

export type Query = (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;
export interface SyncRequest { resetAt: number; cursor: number; attempts: Attempt[]; sessions: Session[] }
export interface SyncResponse { resetAt: number; cursor: number; more: boolean; attempts: Attempt[]; sessions: Session[] }

export const BATCH = 500;
const PAGE = 1000;

export function isSyncRequest(v: unknown): v is SyncRequest {
  const r = (v ?? {}) as Partial<SyncRequest>;
  return Number.isSafeInteger(r.resetAt) && Number.isSafeInteger(r.cursor) &&
    Array.isArray(r.attempts) && r.attempts.length <= BATCH && r.attempts.every(isAttempt) &&
    Array.isArray(r.sessions) && r.sessions.length <= BATCH && r.sessions.every(isSession);
}

export async function migrate(query: Query) {
  await query(`create table if not exists sync_events (
    seq bigserial, id text not null, kind text not null, ts bigint not null, payload jsonb not null, primary key (kind, id))`);
  await query('create index if not exists sync_events_seq on sync_events (seq)');
  await query('create table if not exists sync_meta (k text primary key, v bigint not null)');
}

export async function sync(query: Query, req: SyncRequest): Promise<SyncResponse> {
  const [meta] = await query(
    `insert into sync_meta (k, v) values ('reset', $1)
     on conflict (k) do update set v = greatest(sync_meta.v, excluded.v) returning v`, [req.resetAt]);
  const resetAt = Number(meta!.v);
  await query('delete from sync_events where ts <= $1', [resetAt]);

  const events = [
    ...req.attempts.map((p) => ({ id: p.id, kind: 'a', ts: effectiveTs(p), payload: p })),
    ...req.sessions.map((p) => ({ id: p.id, kind: 's', ts: effectiveTs(p), payload: p })),
  ].filter((e) => e.ts > resetAt);
  if (events.length) {
    await query(
      `insert into sync_events (id, kind, ts, payload)
       select id, kind, ts, payload from jsonb_to_recordset($1::jsonb) as x(id text, kind text, ts bigint, payload jsonb)
       on conflict do nothing`, [JSON.stringify(events)]);
  }
  // Marge de recouvrement : deux écritures simultanées peuvent valider leurs numéros dans le désordre.
  const since = Math.max(0, req.cursor - 200);
  const rows = await query('select seq, kind, payload from sync_events where seq > $1 order by seq limit $2', [since, PAGE]);
  const pick = <T>(kind: string) => rows.filter((r) => r.kind === kind).map((r) => r.payload as T);
  return {
    resetAt,
    cursor: rows.length ? Number(rows.at(-1)!.seq) : req.cursor,
    more: rows.length === PAGE,
    attempts: pick<Attempt>('a'),
    sessions: pick<Session>('s'),
  };
}
