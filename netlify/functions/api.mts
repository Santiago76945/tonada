import type { Config } from '@netlify/functions';
import { randomUUID } from 'node:crypto';
import { DbError, getDb, pingDb, type SongDoc, type UserDoc } from '../lib/db';
import { HttpError, requireUser } from '../lib/auth';

/**
 * Tonada REST API (all routes except /api/health require a Firebase ID token):
 *   GET    /api/health            config + database check (no auth, no secrets)
 *   GET    /api/me                user profile + preferences (upserts the user)
 *   PUT    /api/me/prefs          save preferences
 *   GET    /api/songs             list my songs
 *   POST   /api/songs             create one song
 *   POST   /api/songs/bulk        create many songs (import / first sync)
 *   PATCH  /api/songs/:id         update
 *   DELETE /api/songs/:id         delete
 */

const MAX_SONGS = 2000;
const MAX_ABC = 100_000;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const toSong = ({ _id, ...rest }: SongDoc) => ({ id: _id, ...rest });

function cleanSong(input: Record<string, unknown>, partial: boolean) {
  const out: Partial<SongDoc> = {};
  const unset: Record<string, ''> = {};
  if ('title' in input || !partial) {
    if (typeof input.title !== 'string') throw new HttpError(400, 'title inválido');
    out.title = input.title.slice(0, 200);
  }
  if ('abc' in input || !partial) {
    if (typeof input.abc !== 'string' || input.abc.length > MAX_ABC) throw new HttpError(400, 'abc inválido');
    out.abc = input.abc;
  }
  if ('practiceBpm' in input) {
    const v = input.practiceBpm;
    if (v === null || v === undefined) unset.practiceBpm = '';
    else if (typeof v === 'number' && v >= 20 && v <= 300) out.practiceBpm = Math.round(v);
    else throw new HttpError(400, 'practiceBpm inválido');
  }
  if ('favorite' in input) {
    if (input.favorite === null) unset.favorite = '';
    else out.favorite = !!input.favorite;
  }
  return { out, unset };
}

async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    if (!b || typeof b !== 'object') throw new Error();
    return b as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'JSON inválido');
  }
}

/** One JSON line per event so Netlify's function log is searchable by reqId/code. */
function log(level: 'info' | 'warn' | 'error', event: Record<string, unknown>) {
  const line = JSON.stringify({ level, ...event });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export default async (req: Request) => {
  const reqId = randomUUID().slice(0, 8);
  const route = `${req.method} ${new URL(req.url).pathname}`;
  let uid: string | undefined;
  try {
    if (new URL(req.url).pathname.replace(/\/+$/, '') === '/api/health') {
      const db = await pingDb();
      if (!db.ok) log('error', { reqId, route, code: db.code, msg: db.message });
      return json(
        {
          ok: db.ok,
          db,
          config: {
            MONGODB_URI: !!process.env.MONGODB_URI,
            MONGODB_DB: process.env.MONGODB_DB || 'tonada',
            FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID || 'tonada-e95e7',
          },
        },
        db.ok ? 200 : 503,
      );
    }
    const user = await requireUser(req);
    uid = user.uid;
    const db = await getDb();
    const songs = db.collection<SongDoc>('songs');
    const users = db.collection<UserDoc>('users');
    const path = new URL(req.url).pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
    const [resource, sub] = path.split('/');
    const now = new Date().toISOString();

    if (resource === 'me') {
      if (!sub && req.method === 'GET') {
        const res = await users.findOneAndUpdate(
          { _id: user.uid },
          {
            $set: {
              email: user.email,
              displayName: user.name,
              photoURL: user.picture,
              provider: user.provider,
              lastLoginAt: now,
            },
            $setOnInsert: { createdAt: now },
          },
          { upsert: true, returnDocument: 'after' },
        );
        return json({ user: res, prefs: res?.prefs ?? null });
      }
      if (sub === 'prefs' && req.method === 'PUT') {
        const prefs = await body(req);
        if (JSON.stringify(prefs).length > 10_000) throw new HttpError(400, 'Preferencias demasiado grandes');
        await users.updateOne({ _id: user.uid }, { $set: { prefs } });
        return json({ ok: true });
      }
    }

    if (resource === 'songs') {
      if (!sub && req.method === 'GET') {
        const list = await songs.find({ ownerId: user.uid }).sort({ updatedAt: -1 }).limit(MAX_SONGS).toArray();
        return json(list.map(toSong));
      }

      if ((!sub || sub === 'bulk') && req.method === 'POST') {
        const b = await body(req);
        const items = sub === 'bulk' ? (Array.isArray(b.songs) ? (b.songs as Record<string, unknown>[]) : []) : [b];
        if (items.length === 0 || items.length > 500) throw new HttpError(400, 'Cantidad de canciones inválida');
        const count = await songs.countDocuments({ ownerId: user.uid });
        if (count + items.length > MAX_SONGS) throw new HttpError(400, `Máximo ${MAX_SONGS} canciones`);
        const docs: SongDoc[] = items.map((it) => {
          const { out } = cleanSong(it, false);
          return {
            ...(out as Pick<SongDoc, 'title' | 'abc'>),
            ...(out.practiceBpm ? { practiceBpm: out.practiceBpm } : {}),
            ...(out.favorite ? { favorite: true } : {}),
            _id: randomUUID(),
            ownerId: user.uid,
            createdAt: now,
            updatedAt: now,
          };
        });
        await songs.insertMany(docs);
        return json(sub === 'bulk' ? docs.map(toSong) : toSong(docs[0]), 201);
      }

      if (sub && req.method === 'PATCH') {
        const { out, unset } = cleanSong(await body(req), true);
        const update: Record<string, unknown> = { $set: { ...out, updatedAt: now } };
        if (Object.keys(unset).length) update.$unset = unset;
        const res = await songs.findOneAndUpdate({ _id: sub, ownerId: user.uid }, update, { returnDocument: 'after' });
        if (!res) throw new HttpError(404, 'Canción no encontrada');
        return json(toSong(res));
      }

      if (sub && req.method === 'DELETE') {
        await songs.deleteOne({ _id: sub, ownerId: user.uid });
        return json({ ok: true });
      }
    }

    throw new HttpError(404, 'Ruta no encontrada');
  } catch (e) {
    if (e instanceof HttpError) {
      if (e.status >= 500 || e.status === 401) log('warn', { reqId, route, uid, status: e.status, msg: e.message });
      return json({ error: e.message, reqId }, e.status);
    }
    if (e instanceof DbError) {
      log('error', { reqId, route, uid, code: e.code, msg: e.message, cause: e.cause instanceof Error ? `${e.cause.name}: ${e.cause.message}` : undefined });
      return json({ error: e.message, code: e.code, reqId }, 503);
    }
    log('error', { reqId, route, uid, msg: e instanceof Error ? e.message : String(e), stack: e instanceof Error ? e.stack : undefined });
    return json({ error: `Error inesperado del servidor (ref ${reqId})`, reqId }, 500);
  }
};

export const config: Config = { path: '/api/*' };
