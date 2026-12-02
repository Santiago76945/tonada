import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createServices, type Services } from '../services';
import { DEFAULT_PREFERENCES, type Preferences, type Song, type User } from '../domain/types';
import { TEMPLATES, BLANK_SONG } from '../domain/templates';
import { getTitle } from '../domain/abc';

interface AppState {
  ready: boolean;
  user: User | null;
  songs: Song[];
  current: Song | null;
  prefs: Preferences;
  selectSong(id: string): void;
  createSong(abc?: string): Promise<Song>;
  importSongs(abcs: string[]): Promise<Song[]>;
  updateCurrentAbc(abc: string): void;
  updateSong(id: string, patch: Partial<Song>): Promise<void>;
  deleteSong(id: string): Promise<void>;
  duplicateSong(id: string): Promise<void>;
  setPrefs(patch: Partial<Preferences>): void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children, services }: { children: ReactNode; services?: Services }) {
  const svc = useMemo(() => services ?? createServices(), [services]);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [songs, setSongs] = useState<Song[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [prefs, setPrefsState] = useState<Preferences>(DEFAULT_PREFERENCES);
  const saveTimer = useRef<number | undefined>(undefined);

  // Boot: load user, songs, prefs. Seed starter songs on first visit.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const u = await svc.auth.getCurrentUser();
      let list = await svc.songs.list(u.id);
      if (list.length === 0) {
        for (const t of [...TEMPLATES].reverse()) await svc.songs.create(u.id, { title: t.title, abc: t.abc });
        list = await svc.songs.list(u.id);
      }
      const p = await svc.preferences.get(u.id);
      if (cancelled) return;
      setUser(u);
      setSongs(list);
      setPrefsState(p);
      setCurrentId(list.find((s) => s.id === p.lastSongId)?.id ?? list[0]?.id ?? null);
      setReady(true);
    })();
    const off = svc.auth.onChange(setUser);
    return () => {
      cancelled = true;
      off();
    };
  }, [svc]);

  const current = useMemo(() => songs.find((s) => s.id === currentId) ?? null, [songs, currentId]);

  const setPrefs = useCallback(
    (patch: Partial<Preferences>) => {
      setPrefsState((prev) => {
        const next = { ...prev, ...patch };
        if (user) void svc.preferences.save(user.id, next);
        return next;
      });
    },
    [svc, user],
  );

  const selectSong = useCallback(
    (id: string) => {
      setCurrentId(id);
      setPrefs({ lastSongId: id });
    },
    [setPrefs],
  );

  const refresh = useCallback(async () => {
    if (!user) return;
    setSongs(await svc.songs.list(user.id));
  }, [svc, user]);

  const createSong = useCallback(
    async (abc: string = BLANK_SONG) => {
      if (!user) throw new Error('No user');
      const song = await svc.songs.create(user.id, { title: getTitle(abc), abc });
      await refresh();
      selectSong(song.id);
      return song;
    },
    [svc, user, refresh, selectSong],
  );

  const importSongs = useCallback(
    async (abcs: string[]) => {
      if (!user) throw new Error('No user');
      const created: Song[] = [];
      for (const abc of abcs) created.push(await svc.songs.create(user.id, { title: getTitle(abc), abc }));
      await refresh();
      if (created[0]) selectSong(created[0].id);
      return created;
    },
    [svc, user, refresh, selectSong],
  );

  const updateSong = useCallback(
    async (id: string, patch: Partial<Song>) => {
      if (!user) return;
      const updated = await svc.songs.update(user.id, id, patch);
      setSongs((prev) => prev.map((s) => (s.id === id ? updated : s)));
    },
    [svc, user],
  );

  // Editing is optimistic + debounced persistence.
  const updateCurrentAbc = useCallback(
    (abc: string) => {
      if (!currentId || !user) return;
      const title = getTitle(abc);
      setSongs((prev) => prev.map((s) => (s.id === currentId ? { ...s, abc, title } : s)));
      window.clearTimeout(saveTimer.current);
      const id = currentId;
      saveTimer.current = window.setTimeout(() => {
        void svc.songs.update(user.id, id, { abc, title });
      }, 400);
    },
    [currentId, svc, user],
  );

  const deleteSong = useCallback(
    async (id: string) => {
      if (!user) return;
      await svc.songs.remove(user.id, id);
      const list = await svc.songs.list(user.id);
      setSongs(list);
      if (id === currentId) setCurrentId(list[0]?.id ?? null);
    },
    [svc, user, currentId],
  );

  const duplicateSong = useCallback(
    async (id: string) => {
      const s = songs.find((x) => x.id === id);
      if (!s || !user) return;
      const title = `${s.title} (copia)`;
      const abc = s.abc.replace(/^T:.*$/m, `T:${title}`);
      const created = await svc.songs.create(user.id, { title, abc, practiceBpm: s.practiceBpm });
      await refresh();
      selectSong(created.id);
    },
    [songs, svc, user, refresh, selectSong],
  );

  const value: AppState = {
    ready,
    user,
    songs,
    current,
    prefs,
    selectSong,
    createSong,
    importSongs,
    updateCurrentAbc,
    updateSong,
    deleteSong,
    duplicateSong,
    setPrefs,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}
