import { MongoClient, type Db } from 'mongodb';

/**
 * MongoDB connection shared across warm function invocations.
 * Env: MONGODB_URI (Atlas Cluster0 connection string), MONGODB_DB (default "tonada").
 */
let clientPromise: Promise<MongoClient> | null = null;
let indexesReady = false;

/** Database problems with a message that is safe to show to the user. */
export class DbError extends Error {
  constructor(
    public code: 'DB_NOT_CONFIGURED' | 'DB_AUTH_FAILED' | 'DB_UNREACHABLE' | 'DB_ERROR',
    message: string,
    public cause?: unknown,
  ) {
    super(message);
  }
}

function classify(e: unknown): DbError {
  const msg = e instanceof Error ? e.message : String(e);
  const name = e instanceof Error ? e.name : '';
  if (/auth/i.test(msg) && /fail/i.test(msg))
    return new DbError('DB_AUTH_FAILED', 'MongoDB rechazó el usuario o la contraseña de MONGODB_URI', e);
  if (/ServerSelection|ENOTFOUND|ECONNREFUSED|timed out|querySrv/i.test(name + ' ' + msg))
    return new DbError('DB_UNREACHABLE', 'No se pudo llegar al cluster de MongoDB (revisá el host de MONGODB_URI y el acceso de red en Atlas)', e);
  return new DbError('DB_ERROR', `Error de MongoDB: ${name || 'desconocido'}`, e);
}

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new DbError('DB_NOT_CONFIGURED', 'Falta configurar MONGODB_URI en Netlify (variables de entorno)');
  if (!clientPromise) {
    try {
      clientPromise = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 }).connect();
    } catch (e) {
      // Invalid connection string format throws synchronously.
      throw new DbError('DB_ERROR', 'MONGODB_URI tiene un formato inválido', e);
    }
    clientPromise.catch(() => {
      clientPromise = null;
    });
  }
  let client: MongoClient;
  try {
    client = await clientPromise;
  } catch (e) {
    throw classify(e);
  }
  const db = client.db(process.env.MONGODB_DB || 'tonada');
  if (!indexesReady) {
    indexesReady = true;
    await db.collection('songs').createIndex({ ownerId: 1, updatedAt: -1 }).catch(() => (indexesReady = false));
  }
  return db;
}

/** Quick connectivity check for /api/health. */
export async function pingDb(): Promise<{ ok: true } | { ok: false; code: DbError['code']; message: string }> {
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return { ok: true };
  } catch (e) {
    const err = e instanceof DbError ? e : classify(e);
    return { ok: false, code: err.code, message: err.message };
  }
}

export interface SongDoc {
  _id: string;
  ownerId: string;
  title: string;
  abc: string;
  practiceBpm?: number;
  favorite?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserDoc {
  _id: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
  provider: string;
  prefs?: Record<string, unknown>;
  createdAt: string;
  lastLoginAt: string;
}
