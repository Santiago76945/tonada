import type { User } from '../domain/types';
import { uid } from './uid';

/**
 * Authentication boundary. Today there is only a local (anonymous) user per
 * browser. To add real accounts later (Supabase, Firebase, Auth0, Netlify
 * Identity...) implement this interface and switch it in services/index.ts.
 */
export interface AuthService {
  getCurrentUser(): Promise<User>;
  updateProfile(patch: Partial<Pick<User, 'displayName' | 'avatarColor'>>): Promise<User>;
  onChange(listener: (user: User) => void): () => void;
}

const KEY = 'tonada:auth:user';
const COLORS = ['#6C4CF1', '#FF7A59', '#1FB57A', '#2F9BFF', '#F2B705', '#E0559B'];

export class LocalAuthService implements AuthService {
  private listeners = new Set<(u: User) => void>();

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
