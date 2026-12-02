/**
 * Composition root: the single place that decides which implementations the
 * app uses. Guests keep everything in localStorage; signed-in users (Google via
 * Firebase Auth) store songs and preferences in MongoDB through /api.
 */
import type { AuthService } from './auth';
import { FirebaseAuthService } from './firebaseAuth';
import {
  LocalPreferencesRepository,
  LocalSongRepository,
  type PreferencesRepository,
  type SongRepository,
} from './repositories';
import {
  ApiClient,
  ApiPreferencesRepository,
  ApiSongRepository,
  RoutedPreferencesRepository,
  RoutedSongRepository,
} from './cloud';

export interface Services {
  auth: AuthService;
  songs: SongRepository;
  preferences: PreferencesRepository;
}

export function createServices(): Services {
  const auth = new FirebaseAuthService();
  const api = new ApiClient(() => auth.getIdToken());
  return {
    auth,
    songs: new RoutedSongRepository(new LocalSongRepository(), new ApiSongRepository(api)),
    preferences: new RoutedPreferencesRepository(new LocalPreferencesRepository(), new ApiPreferencesRepository(api)),
  };
}
