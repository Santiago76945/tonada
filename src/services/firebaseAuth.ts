import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User as FirebaseUser,
} from 'firebase/auth';
import type { User } from '../domain/types';
import { COLORS, LocalAuthService, type AuthService } from './auth';
import { firebaseConfig } from './firebaseConfig';

/**
 * Google sign-in through Firebase Auth. When nobody is signed in the app keeps
 * working with the local guest user, exactly as before.
 */
export class FirebaseAuthService implements AuthService {
  readonly canSignIn = true;
  private auth: Auth;
  private guest = new LocalAuthService();

  constructor() {
    this.auth = getAuth(initializeApp(firebaseConfig));
  }

  private toUser(fb: FirebaseUser): User {
    const name = fb.displayName || fb.email?.split('@')[0] || 'Músico';
    const hash = [...fb.uid].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0);
    return {
      id: fb.uid,
      displayName: name,
      provider: 'google',
      avatarColor: COLORS[hash % COLORS.length],
      email: fb.email ?? undefined,
      photoURL: fb.photoURL ?? undefined,
      createdAt: fb.metadata.creationTime ? new Date(fb.metadata.creationTime).toISOString() : new Date().toISOString(),
    };
  }

  async getCurrentUser(): Promise<User> {
    await this.auth.authStateReady();
    const fb = this.auth.currentUser;
    return fb ? this.toUser(fb) : this.guest.getCurrentUser();
  }

  getGuestUser(): Promise<User> {
    return this.guest.getCurrentUser();
  }

  async updateProfile(patch: Partial<Pick<User, 'displayName' | 'avatarColor'>>): Promise<User> {
    const fb = this.auth.currentUser;
    if (!fb) return this.guest.updateProfile(patch);
    return { ...this.toUser(fb), ...patch };
  }

  onChange(listener: (user: User) => void): () => void {
    return onAuthStateChanged(this.auth, (fb) => {
      if (fb) listener(this.toUser(fb));
      else void this.guest.getCurrentUser().then(listener);
    });
  }

  async signIn(): Promise<void> {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(this.auth, provider);
  }

  async signOut(): Promise<void> {
    await signOut(this.auth);
  }

  async getIdToken(): Promise<string | null> {
    return (await this.auth.currentUser?.getIdToken()) ?? null;
  }
}
