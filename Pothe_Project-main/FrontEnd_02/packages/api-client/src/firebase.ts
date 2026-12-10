import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  onAuthStateChanged,
  type Auth,
  type User as FirebaseUser,
} from 'firebase/auth';
import { registerTokenProvider } from './http';

let nativeGoogleSignInHandler: (() => Promise<string | null>) | null = null;
let nativeSignOutHandler: (() => Promise<void>) | null = null;

export function registerNativeGoogleAuth(handlers: {
  signIn: () => Promise<string | null>;
  signOut?: () => Promise<void>;
}): void {
  nativeGoogleSignInHandler = handlers.signIn;
  nativeSignOutHandler = handlers.signOut ?? null;
}

function isCapacitorNative(): boolean {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

export function getFirebaseClientConfig() {
  const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const apiKey = viteEnv?.VITE_FIREBASE_API_KEY?.trim();
  const authDomain = viteEnv?.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = viteEnv?.VITE_FIREBASE_PROJECT_ID?.trim();
  const storageBucket = viteEnv?.VITE_FIREBASE_STORAGE_BUCKET?.trim();
  const messagingSenderId = viteEnv?.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim();

  if (!apiKey || !projectId) {
    throw new Error(
      'Missing Firebase Web configuration (VITE_FIREBASE_API_KEY / VITE_FIREBASE_PROJECT_ID)'
    );
  }

  return {
    apiKey,
    authDomain: authDomain || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: storageBucket || `${projectId}.firebasestorage.app`,
    messagingSenderId,
  };
}

export function getFirebaseClientAuth(): Auth {
  if (cachedAuth) {
    return cachedAuth;
  }

  const existing = getApps();
  cachedApp = existing.length > 0 ? existing[0] : initializeApp(getFirebaseClientConfig());
  cachedAuth = getAuth(cachedApp);

  registerTokenProvider(async (forceRefresh = false) => {
    const current = cachedAuth?.currentUser;
    if (!current) return null;
    return current.getIdToken(forceRefresh);
  });

  return cachedAuth;
}

/**
 * Normalizes email, phone number, or staff login ID into the canonical Firebase Auth email.
 * - Contains '@': lowercase and return as-is.
 * - Pure phone digits/symbols (e.g. '+880 1712-345678'): 'pax-<digits>@pothe.local'.
 * - Bare staff ID (e.g. 'CHK-8801'): '<lowercase>@pothe.local' (matches backend normalizeLoginIdentifier).
 */
export function normalizeIdentifierToEmail(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Please enter an email, phone number, or ID');
  }

  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }

  const hasLetters = /[A-Za-z]/.test(trimmed);
  if (!hasLetters) {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length >= 6) {
      return `pax-${digits}@pothe.local`;
    }
  }

  if (!/^[A-Za-z0-9_-]{3,32}$/.test(trimmed)) {
    throw new Error('Enter a valid email, phone number, or 3-32 char staff ID');
  }

  return `${trimmed.toLowerCase()}@pothe.local`;
}

export async function signInWithIdentifier(identifier: string, password: string): Promise<FirebaseUser> {
  const auth = getFirebaseClientAuth();
  const email = normalizeIdentifierToEmail(identifier);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function registerFirebaseAccount(params: {
  name: string;
  email?: string;
  phone?: string;
  password: string;
}): Promise<FirebaseUser> {
  const auth = getFirebaseClientAuth();
  const resolvedEmail = params.email?.trim()
    ? params.email.trim().toLowerCase()
    : normalizeIdentifierToEmail(params.phone || '');

  const cred = await createUserWithEmailAndPassword(auth, resolvedEmail, params.password);
  if (params.name.trim()) {
    await updateProfile(cred.user, { displayName: params.name.trim() });
  }
  await cred.user.getIdToken(true);
  return cred.user;
}

export async function signInWithGoogleAccount(): Promise<FirebaseUser> {
  const auth = getFirebaseClientAuth();
  if (isCapacitorNative() && nativeGoogleSignInHandler) {
    const idToken = await nativeGoogleSignInHandler();
    if (!idToken) {
      throw new Error('Google Sign-In did not return an ID token. Make sure Google Sign-In & Android SHA-1 are enabled in Firebase Console.');
    }
    const credential = GoogleAuthProvider.credential(idToken);
    const cred = await signInWithCredential(auth, credential);
    return cred.user;
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function resetPasswordForIdentifier(identifier: string): Promise<void> {
  const auth = getFirebaseClientAuth();
  const email = normalizeIdentifierToEmail(identifier);
  await sendPasswordResetEmail(auth, email);
}

export async function signOutFirebase(): Promise<void> {
  const auth = getFirebaseClientAuth();
  if (isCapacitorNative() && nativeSignOutHandler) {
    await nativeSignOutHandler().catch(() => {});
  }
  await signOut(auth);
}

export function onFirebaseAuthChange(callback: (user: FirebaseUser | null) => void): () => void {
  const auth = getFirebaseClientAuth();
  return onAuthStateChanged(auth, callback);
}

export function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email/ID or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please log in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Please allow pop-ups and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Auth → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'Google sign-in is not enabled yet in Firebase Console → Authentication → Sign-in method.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed.';
  }
}
