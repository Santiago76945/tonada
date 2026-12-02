import { DEFAULT_PREFERENCES, type Preferences, type Song } from '../domain/types';
import { uid } from './uid';

/**
 * Persistence boundary. All methods are async and scoped by userId so a
 * remote implementation (REST/Supabase/...) can be dropped in without touching
 * the UI.
 */
export interface SongRepository {
  list(userId: string): Promise<Song[]>;
  get(userId: string, id: string): Promise<Song | undefined>;
  create(userId: string, data: Pick<Song, 'title' | 'abc'> & Partial<Song>): Promise<Song>;
  /** Create many songs at once (imports, first sync of a new account). */
  bulkCreate(userId: string, items: NewSong[]): Promise<Song[]>;
  update(userId: string, id: string, patch: Partial<Omit<Song, 'id' | 'ownerId'>>): Promise<Song>;
  remove(userId: string, id: string): Promise<void>;
}

export type NewSong = Pick<Song, 'title' | 'abc'> & Partial<Pick<Song, 'practiceBpm' | 'favorite'>>;

export interface PreferencesRepository {
  get(userId: string): Promise<Preferences>;
  save(userId: string, prefs: Preferences): Promise<void>;
}

const songsKey = (userId: string) => `tonada:${userId}:songs`;
const prefsKey = (userId: string) => `tonada:${userId}:prefs`;

export class LocalSongRepository implements SongRepository {
  private read(userId: string): Song[] {
    try {
      return JSON.parse(localStorage.getItem(songsKey(userId)) ?? '[]') as Song[];
    } catch {
      return [];
    }
  }

  private write(userId: string, songs: Song[]) {
    localStorage.setItem(songsKey(userId), JSON.stringify(songs));
  }

  async list(userId: string): Promise<Song[]> {
    return this.read(userId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(userId: string, id: string): Promise<Song | undefined> {
    return this.read(userId).find((s) => s.id === id);
  }

  async create(userId: string, data: Pick<Song, 'title' | 'abc'> & Partial<Song>): Promise<Song> {
    const now = new Date().toISOString();
    const song: Song = {
      ...data,
      id: uid(),
      ownerId: userId,
      createdAt: now,
      updatedAt: now,
    };
    this.write(userId, [song, ...this.read(userId)]);
    return song;
  }

  async bulkCreate(userId: string, items: NewSong[]): Promise<Song[]> {
    const created: Song[] = [];
    for (const it of items) created.push(await this.create(userId, it));
    return created;
  }

  async update(userId: string, id: string, patch: Partial<Omit<Song, 'id' | 'ownerId'>>): Promise<Song> {
    const songs = this.read(userId);
    const i = songs.findIndex((s) => s.id === id);
    if (i < 0) throw new Error('Canción no encontrada');
    const updated: Song = { ...songs[i], ...patch, updatedAt: new Date().toISOString() };
    songs[i] = updated;
    this.write(userId, songs);
    return updated;
  }

  async remove(userId: string, id: string): Promise<void> {
    this.write(
      userId,
      this.read(userId).filter((s) => s.id !== id),
    );
  }
}

export class LocalPreferencesRepository implements PreferencesRepository {
  async get(userId: string): Promise<Preferences> {
    try {
      const raw = localStorage.getItem(prefsKey(userId));
      return { ...DEFAULT_PREFERENCES, ...(raw ? (JSON.parse(raw) as Partial<Preferences>) : {}) };
    } catch {
      return { ...DEFAULT_PREFERENCES };
    }
  }

  async save(userId: string, prefs: Preferences): Promise<void> {
    localStorage.setItem(prefsKey(userId), JSON.stringify(prefs));
  }
}
