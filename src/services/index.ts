/**
 * Composition root: the single place that decides which implementations the
 * app uses. Replace the Local* classes here when a backend is introduced.
 */
import { LocalAuthService, type AuthService } from './auth';
import {
  LocalPreferencesRepository,
  LocalSongRepository,
  type PreferencesRepository,
  type SongRepository,
} from './repositories';

export interface Services {
  auth: AuthService;
  songs: SongRepository;
  preferences: PreferencesRepository;
}

export function createServices(): Services {
  return {
    auth: new LocalAuthService(),
    songs: new LocalSongRepository(),
    preferences: new LocalPreferencesRepository(),
  };
}
