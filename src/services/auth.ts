import type { User } from '../domain/types';
import { uid } from './uid';

/**
 * Authentication boundary. A guest (provider 'local') always exists in this
 * browser; signing in switches the current user to a cloud account.
 */
export interface AuthService {
  /** Signed-in account if any, otherwise the local guest. */
  getCurrentUser(): Promise<User>;
  /** The local guest of this browser (used to migrate songs on first sign-in). */
  getGuestUser(): Promise<User>;
  updateProfile(patch: Partial<Pick<User, 'displayName' | 'avatarColor'>>): Promise<User>;
  onChange(listener: (user: User) => void): () => void;
  readonly canSignIn: boolean;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  /** Bearer token for the API, or null when signed out. */
  getIdToken(): Promise<string | null>;
}

const KEY = 'tonada:auth:user';
export const COLORS = ['#6C4CF1', '#FF7A59', '#1FB57A', '#2F9BFF', '#F2B705', '#E0559B'];

export class LocalAuthService implements AuthService {
  private listeners = new Set<(u: User) => void>();
  readonly canSignIn = false;

  getGuestUser(): Promise<User> {
    return this.getCurrentUser();
  }

  async signIn(): Promise<void> {
    throw new Error('Inicio de sesión no disponible');
  }

  async signOut(): Promise<void> {}

  async getIdToken(): Promise<string | null> {
    return null;
  }

  async getCurrentUser(): Promise<User> {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as User;
      } catch {
        /* fall through and recreate */
      }
    }
    const user: User = {
      id: `local_${uid()}`,
      displayName: 'Músico',
      provider: 'local',
      avatarColor: COLORS[Math.floor(Math.random() * COLORS.length)],
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(KEY, JSON.stringify(user));
    return user;
  }

  async updateProfile(patch: Partial<Pick<User, 'displayName' | 'avatarColor'>>): Promise<User> {
    const user = { ...(await this.getCurrentUser()), ...patch };
    localStorage.setItem(KEY, JSON.stringify(user));
    this.listeners.forEach((l) => l(user));
    return user;
  }

  onChange(listener: (user: User) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
