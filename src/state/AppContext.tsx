import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createServices, type Services } from '../services';
import { DEFAULT_PREFERENCES, type Preferences, type Song, type User } from '../domain/types';
import { TEMPLATES, BLANK_SONG } from '../domain/templates';
import { getTitle } from '../domain/abc';
import { useToast } from '../components/ui';
import type { NewSong } from '../services/repositories';

interface AppState {
  ready: boolean;
  user: User | null;
  songs: Song[];
  current: Song | null;
  prefs: Preferences;
  selectSong(id: string): void;
  /** Resolves to null (after showing an error toast) if saving failed. */
  createSong(abc?: string): Promise<Song | null>;
  /** Resolves to [] (after showing an error toast) if saving failed. */
  importSongs(abcs: string[]): Promise<Song[]>;
  updateCurrentAbc(abc: string): void;
  updateSong(id: string, patch: Partial<Song>): Promise<void>;
  deleteSong(id: string): Promise<void>;
  duplicateSong(id: string): Promise<void>;
  setPrefs(patch: Partial<Preferences>): void;
  /** True when Google sign-in is available. */
  canSignIn: boolean;
  /** True while signing in/out or loading the account's songs. */
  authBusy: boolean;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
}

const isCloud = (u: User | null) => !!u && u.provider !== 'local';

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children, services }: { children: ReactNode; services?: Services }) {
  const svc = useMemo(() => services ?? createServices(), [services]);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [songs, setSongs] = useState<Song[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [prefs, setPrefsState] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [authBusy, setAuthBusy] = useState(false);
  const toast = useToast();
  const userRef = useRef<User | null>(null);
  const loadSeq = useRef(0);
  const saveTimer = useRef<number | undefined>(undefined);
  const pendingSave = useRef<(() => void) | null>(null);

  const fail = useCallback((e: unknown, what = 'Algo salió mal') => {
    console.error(`[Tonada] ${what}`, e);
    toast(`${what}: ${e instanceof Error ? e.message : String(e)}`, 'error');
  }, [toast]);

  /** Run a debounced save right away (before switching users). */
  const flushSave = useCallback(() => {
    window.clearTimeout(saveTimer.current);
    const run = pendingSave.current;
    pendingSave.current = null;
    run?.();
  }, []);

  /** Load songs + prefs for a user. First visit seeds starter songs; the first
   *  sign-in of an account copies the guest's songs to the cloud. */
  const load = useCallback(
    async (u: User) => {
      const seq = ++loadSeq.current;
      let list = await svc.songs.list(u.id);
      let p = await svc.preferences.get(u.id);
      if (list.length === 0) {
        let seed: NewSong[] = [...TEMPLATES].reverse().map((t) => ({ title: t.title, abc: t.abc }));
        if (isCloud(u)) {
          const guest = await svc.auth.getGuestUser();
          const guestSongs = await svc.songs.list(guest.id);
          if (guestSongs.length) {
            seed = [...guestSongs].reverse().map(({ title, abc, practiceBpm, favorite }) => ({ title, abc, practiceBpm, favorite }));
            p = { ...(await svc.preferences.get(guest.id)), lastSongId: undefined };
            await svc.preferences.save(u.id, p);
            toast(`Subimos tus ${guestSongs.length} canciones a tu cuenta`);
          }
        }
        await svc.songs.bulkCreate(u.id, seed);
        list = await svc.songs.list(u.id);
      }
      if (seq !== loadSeq.current) return;
      userRef.current = u;
      setUser(u);
      setSongs(list);
      setPrefsState(p);
      setCurrentId(list.find((s) => s.id === p.lastSongId)?.id ?? list[0]?.id ?? null);
      setReady(true);
    },
    [svc, toast],
  );

  /** Switch to another user; if the cloud fails, fall back to guest mode. */
  const switchTo = useCallback(
    async (u: User) => {
      if (userRef.current?.id === u.id) return;
      flushSave();
      setAuthBusy(true);
      try {
        await load(u);
      } catch (e) {
        fail(e, 'No pudimos cargar tu cuenta');
        if (isCloud(u)) {
          await svc.auth.signOut().catch(() => undefined);
          await load(await svc.auth.getGuestUser()).catch((err) => fail(err));
        }
      } finally {
        setAuthBusy(false);
      }
    },
    [svc, load, flushSave, fail],
  );

  // Boot, then follow sign-in / sign-out.
  useEffect(() => {
    let off = () => {};
    let cancelled = false;
    (async () => {
      await switchTo(await svc.auth.getCurrentUser());
      if (!cancelled) off = svc.auth.onChange((u) => void switchTo(u));
    })();
    return () => {
      cancelled = true;
      off();
    };
  }, [svc, switchTo]);

  const signIn = useCallback(async () => {
    setAuthBusy(true);
    try {
      await svc.auth.signIn();
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      if (!/popup-closed|cancelled-popup/.test(code)) fail(e, 'No se pudo iniciar sesión');
    } finally {
      setAuthBusy(false);
    }
  }, [svc, fail]);

  const signOut = useCallback(async () => {
    flushSave();
    try {
      await svc.auth.signOut();
    } catch (e) {
      fail(e, 'No se pudo cerrar sesión');
    }
  }, [svc, flushSave, fail]);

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
    try {
      setSongs(await svc.songs.list(user.id));
    } catch (e) {
      fail(e, 'No se pudo actualizar la lista');
    }
  }, [svc, user, fail]);

  const createSong = useCallback(
    async (abc: string = BLANK_SONG) => {
      if (!user) return null;
      try {
        const song = await svc.songs.create(user.id, { title: getTitle(abc), abc });
        await refresh();
        selectSong(song.id);
        return song;
      } catch (e) {
        fail(e, 'No se pudo crear la canción');
        return null;
      }
    },
    [svc, user, refresh, selectSong, fail],
  );

  const importSongs = useCallback(
    async (abcs: string[]) => {
      if (!user) return [];
      let created: Song[];
      try {
        created = await svc.songs.bulkCreate(
          user.id,
          abcs.map((abc) => ({ title: getTitle(abc), abc })),
        );
      } catch (e) {
        fail(e, 'No se pudo importar');
        return [];
      }
      await refresh();
      if (created[0]) selectSong(created[0].id);
      return created;
    },
    [svc, user, refresh, selectSong, fail],
  );

  const updateSong = useCallback(
    async (id: string, patch: Partial<Song>) => {
      if (!user) return;
      try {
        const updated = await svc.songs.update(user.id, id, patch);
        setSongs((prev) => prev.map((s) => (s.id === id ? updated : s)));
      } catch (e) {
        fail(e, 'No se pudo guardar');
      }
    },
    [svc, user, fail],
  );

  // Editing is optimistic + debounced persistence.
  const updateCurrentAbc = useCallback(
    (abc: string) => {
      if (!currentId || !user) return;
      const title = getTitle(abc);
      setSongs((prev) => prev.map((s) => (s.id === currentId ? { ...s, abc, title } : s)));
      window.clearTimeout(saveTimer.current);
      const id = currentId;
      const userId = user.id;
      pendingSave.current = () => {
        void svc.songs.update(userId, id, { abc, title }).catch((e) => fail(e, 'No se pudo guardar'));
      };
      saveTimer.current = window.setTimeout(() => flushSave(), user.provider === 'local' ? 400 : 900);
    },
    [currentId, svc, user, fail, flushSave],
  );

  const deleteSong = useCallback(
    async (id: string) => {
      if (!user) return;
      try {
        await svc.songs.remove(user.id, id);
        const list = await svc.songs.list(user.id);
        setSongs(list);
        if (id === currentId) setCurrentId(list[0]?.id ?? null);
      } catch (e) {
        fail(e, 'No se pudo borrar');
      }
    },
    [svc, user, currentId, fail],
  );

  const duplicateSong = useCallback(
    async (id: string) => {
      const s = songs.find((x) => x.id === id);
      if (!s || !user) return;
      const title = `${s.title} (copia)`;
      const abc = s.abc.replace(/^T:.*$/m, `T:${title}`);
      try {
        const created = await svc.songs.create(user.id, { title, abc, practiceBpm: s.practiceBpm });
        await refresh();
        selectSong(created.id);
      } catch (e) {
        fail(e, 'No se pudo duplicar');
      }
    },
    [songs, svc, user, refresh, selectSong, fail],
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
    canSignIn: svc.auth.canSignIn,
    authBusy,
    signIn,
    signOut,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}
