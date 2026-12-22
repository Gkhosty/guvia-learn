import { createHash, timingSafeEqual } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { isSyncRequest, migrate, sync, type Query } from '@/lib/sync-server';

export const runtime = 'nodejs';

let ready: Promise<void> | undefined;
const digest = (s: string) => createHash('sha256').update(s).digest();
const fail = (status: number, message: string) => Response.json({ message }, { status });

export async function POST(request: Request) {
  const { DATABASE_URL, SYNC_KEY } = process.env;
  if (!DATABASE_URL || !SYNC_KEY || SYNC_KEY.length < 24) return fail(503, 'Synchronisation non configurée sur le serveur.');
  const key = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!timingSafeEqual(digest(key), digest(SYNC_KEY))) return fail(401, 'Clé de synchronisation incorrecte.');
  const text = await request.text();
  if (text.length > 4_000_000) return fail(413, 'Requête trop volumineuse.');
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return fail(400, 'Requête illisible.');
  }
  if (!isSyncRequest(body)) return fail(400, 'Requête invalide.');

  const db = neon(DATABASE_URL);
  const query: Query = (sql, params) => db.query(sql, params) as Promise<Record<string, unknown>[]>;
  try {
    ready ??= migrate(query);
    await ready;
    return Response.json(await sync(query, body));
  } catch (error) {
    ready = undefined;
    console.error('sync', error);
    return fail(500, 'Erreur de base de données.');
  }
}
