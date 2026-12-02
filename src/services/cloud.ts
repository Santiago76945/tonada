import { DEFAULT_PREFERENCES, type Preferences, type Song } from '../domain/types';
import {
  LocalPreferencesRepository,
  type NewSong,
  type PreferencesRepository,
  type SongRepository,
} from './repositories';

/**
 * Cloud persistence: talks to the Netlify Functions API (/api/*), which stores
 * everything in MongoDB. Every request carries the Firebase ID token.
 */
export class ApiClient {
  constructor(private getToken: () => Promise<string | null>) {}

  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = await this.getToken();
    if (!token) throw new Error('Tu sesión venció. Volvé a entrar.');
    let res: Response;
    try {
      res = await fetch(`/api${path}`, {
        method,
        headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
        // undefined → null so the API can clear optional fields.
        body: body === undefined ? undefined : JSON.stringify(body, (_k, v: unknown) => (v === undefined ? null : v)),
      });
    } catch {
      throw new Error('Sin conexión con el servidor');
    }
    if (!res.ok) {
      let msg = `Error ${res.status}`;
      try {
        msg = ((await res.json()) as { error?: string }).error ?? msg;
      } catch {
        /* keep generic message */
      }
      throw new Error(msg);
    }
    return (await res.json()) as T;
  }
}

export class ApiSongRepository implements SongRepository {
  constructor(private api: ApiClient) {}

  list(): Promise<Song[]> {
    return this.api.request<Song[]>('GET', '/songs');
  }

  async get(userId: string, id: string): Promise<Song | undefined> {
    return (await this.list()).find((s) => s.id === id && s.ownerId === userId);
  }

  create(_userId: string, data: Pick<Song, 'title' | 'abc'> & Partial<Song>): Promise<Song> {
    const { title, abc, practiceBpm, favorite } = data;
    return this.api.request<Song>('POST', '/songs', { title, abc, practiceBpm, favorite });
  }

  async bulkCreate(_userId: string, items: NewSong[]): Promise<Song[]> {
    const out: Song[] = [];
    for (let i = 0; i < items.length; i += 500) {
      const chunk = items.slice(i, i + 500).map(({ title, abc, practiceBpm, favorite }) => ({ title, abc, practiceBpm, favorite }));
      out.push(...(await this.api.request<Song[]>('POST', '/songs/bulk', { songs: chunk })));
    }
    return out;
  }

  update(_userId: string, id: string, patch: Partial<Omit<Song, 'id' | 'ownerId'>>): Promise<Song> {
    const { title, abc, practiceBpm, favorite } = patch;
    const body: Record<string, unknown> = {};
    if ('title' in patch) body.title = title;
    if ('abc' in patch) body.abc = abc;
    if ('practiceBpm' in patch) body.practiceBpm = practiceBpm;
    if ('favorite' in patch) body.favorite = favorite;
    return this.api.request<Song>('PATCH', `/songs/${encodeURIComponent(id)}`, body);
  }

  async remove(_userId: string, id: string): Promise<void> {
    await this.api.request('DELETE', `/songs/${encodeURIComponent(id)}`);
  }
}

/**
 * Preferences change often (last song, toggles), so they are cached locally
 * right away and sent to the API debounced.
 */
export class ApiPreferencesRepository implements PreferencesRepository {
  private cache = new LocalPreferencesRepository();
  private timer: number | undefined;

  constructor(private api: ApiClient) {}

  async get(userId: string): Promise<Preferences> {
    const { prefs } = await this.api.request<{ prefs: Partial<Preferences> | null }>('GET', '/me');
    if (!prefs) return this.cache.get(userId);
    const merged = { ...DEFAULT_PREFERENCES, ...prefs };
    await this.cache.save(userId, merged);
    return merged;
  }

  async save(userId: string, prefs: Preferences): Promise<void> {
    await this.cache.save(userId, prefs);
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      void this.api.request('PUT', '/me/prefs', prefs).catch(() => {
        /* preferences are best-effort; the local cache still has them */
      });
    }, 1200);
  }
}

/** Sends local guests to localStorage and signed-in users to the cloud. */
const isGuest = (userId: string) => userId.startsWith('local_');

export class RoutedSongRepository implements SongRepository {
  constructor(
    private local: SongRepository,
    private cloud: SongRepository,
  ) {}
  private pick = (userId: string) => (isGuest(userId) ? this.local : this.cloud);
  list = (userId: string) => this.pick(userId).list(userId);
  get = (userId: string, id: string) => this.pick(userId).get(userId, id);
  create = (userId: string, data: Pick<Song, 'title' | 'abc'> & Partial<Song>) => this.pick(userId).create(userId, data);
  bulkCreate = (userId: string, items: NewSong[]) => this.pick(userId).bulkCreate(userId, items);
  update = (userId: string, id: string, patch: Partial<Omit<Song, 'id' | 'ownerId'>>) => this.pick(userId).update(userId, id, patch);
  remove = (userId: string, id: string) => this.pick(userId).remove(userId, id);
}

export class RoutedPreferencesRepository implements PreferencesRepository {
  constructor(
    private local: PreferencesRepository,
    private cloud: PreferencesRepository,
  ) {}
  private pick = (userId: string) => (isGuest(userId) ? this.local : this.cloud);
  get = (userId: string) => this.pick(userId).get(userId);
  save = (userId: string, prefs: Preferences) => this.pick(userId).save(userId, prefs);
}
