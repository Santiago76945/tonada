import { MongoClient, type Db } from 'mongodb';

/**
 * MongoDB connection shared across warm function invocations.
 * Env: MONGODB_URI (Atlas Cluster0 connection string), MONGODB_DB (default "tonada").
 */
let clientPromise: Promise<MongoClient> | null = null;
let indexesReady = false;

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not configured');
  if (!clientPromise) {
    clientPromise = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 }).connect();
    clientPromise.catch(() => {
      clientPromise = null;
    });
  }
  const db = (await clientPromise).db(process.env.MONGODB_DB || 'tonada');
  if (!indexesReady) {
    indexesReady = true;
    await db.collection('songs').createIndex({ ownerId: 1, updatedAt: -1 }).catch(() => (indexesReady = false));
  }
  return db;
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
