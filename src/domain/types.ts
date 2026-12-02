/**
 * Core domain types. Everything that is persisted belongs to a user (ownerId),
 * so swapping the local storage for a remote backend later only means
 * implementing the repository interfaces in src/services.
 */

export interface User {
  id: string;
  displayName: string;
  /** 'local' = anonymous guest living in this browser; 'google' = signed-in account (songs in the cloud). */
  provider: 'local' | string;
  avatarColor: string;
  email?: string;
  photoURL?: string;
  createdAt: string;
}

export interface Song {
  id: string;
  ownerId: string;
  title: string;
  /** Full ABC notation source (one tune). */
  abc: string;
  /** Per-song practice tempo override (beats per minute in the tune's beat unit). */
  practiceBpm?: number;
  favorite?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NoteNaming = 'off' | 'letters' | 'solfege';

export interface Preferences {
  instrumentId: string;
  playMelody: boolean;
  metronome: boolean;
  countIn: boolean;
  loop: boolean;
  noteNaming: NoteNaming;
  scoreZoom: number;
  transpose: number;
  theme: 'light' | 'dark' | 'system';
  lastSongId?: string;
}

export const DEFAULT_PREFERENCES: Preferences = {
  instrumentId: 'ocarina',
  playMelody: true,
  metronome: true,
  countIn: true,
  loop: false,
  noteNaming: 'solfege',
  scoreZoom: 1,
  transpose: 0,
  theme: 'system',
};
