import React, { createContext, useContext, useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import type { User } from '@pothe/mock-data';
import {
  AuthApiService,
  mapFirebaseAuthError,
  onFirebaseAuthChange,
  registerFirebaseAccount,
  registerNativeGoogleAuth,
  signInWithGoogleAccount,
  signInWithIdentifier,
  signOutFirebase,
} from '@pothe/api-client';

registerNativeGoogleAuth({
  signIn: async () => {
    const result = await FirebaseAuthentication.signInWithGoogle();
    return result.credential?.idToken ?? null;
  },
  signOut: async () => {
    await FirebaseAuthentication.signOut();
  },
});

interface RegisterPayload {
  name: string;
  email?: string;
  phone?: string;
  password: string;
}

interface AuthContextType {
  user: User | null;
  isGuest: boolean;
  authLoading: boolean;
  login: (phoneOrEmail: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  register: (payload: RegisterPayload) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  loginAsGuest: () => void;
  logout: () => Promise<void>;
  updateProfile: (
    name: string,
    email?: string,
    phone?: string
  ) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PASSENGER_USER_KEY = 'pothe_passenger_user';
const PASSENGER_GUEST_KEY = 'pothe_passenger_guest';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem(PASSENGER_USER_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  const [isGuest, setIsGuest] = useState<boolean>(() => {
    return localStorage.getItem(PASSENGER_GUEST_KEY) === 'true';
  });
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    const unsubscribe = onFirebaseAuthChange(async (fbUser) => {
      if (!active) return;
      if (!fbUser) {
        setUser(null);
        localStorage.removeItem(PASSENGER_USER_KEY);
        setAuthLoading(false);
        return;
      }

      try {
        const synced = await AuthApiService.syncSession();
        if (!active) return;
        setUser(synced);
        setIsGuest(false);
        localStorage.setItem(PASSENGER_USER_KEY, JSON.stringify(synced));
        localStorage.removeItem(PASSENGER_GUEST_KEY);
      } catch {
        // Keep cached user if backend is temporarily unreachable while offline
      } finally {
        if (active) setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const login = async (
    phoneOrEmail: string,
    pass: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!phoneOrEmail.trim() || !pass) {
      return { success: false, error: 'Please enter your email/phone and password.' };
    }
    try {
      const fbUser = await signInWithIdentifier(phoneOrEmail, pass);
      const synced = await AuthApiService.syncSession();
      await fbUser.getIdToken(true);
      setUser(synced);
      setIsGuest(false);
      localStorage.setItem(PASSENGER_USER_KEY, JSON.stringify(synced));
      localStorage.removeItem(PASSENGER_GUEST_KEY);
      return { success: true };
    } catch (err) {
      return { success: false, error: mapFirebaseAuthError(err) };
    }
  };

  const register = async (
    payload: RegisterPayload
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const fbUser = await registerFirebaseAccount(payload);
      const synced = await AuthApiService.syncSession({
        name: payload.name,
        phone: payload.phone,
      });
      await fbUser.getIdToken(true);
      setUser(synced);
      setIsGuest(false);
      localStorage.setItem(PASSENGER_USER_KEY, JSON.stringify(synced));
      localStorage.removeItem(PASSENGER_GUEST_KEY);
      return { success: true };
    } catch (err) {
      return { success: false, error: mapFirebaseAuthError(err) };
    }
  };

  const loginWithGoogle = async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const fbUser = await signInWithGoogleAccount();
      const synced = await AuthApiService.syncSession({
        name: fbUser.displayName ?? undefined,
      });
      await fbUser.getIdToken(true);
      setUser(synced);
      setIsGuest(false);
      localStorage.setItem(PASSENGER_USER_KEY, JSON.stringify(synced));
      localStorage.removeItem(PASSENGER_GUEST_KEY);
      return { success: true };
    } catch (err) {
      if (Capacitor.isNativePlatform()) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('10:') || msg.toLowerCase().includes('developer_error')) {
          return {
            success: false,
            error:
              'Android Google Sign-In requires SHA-1 + Google provider enabled in Firebase Console and an updated google-services.json.',
          };
        }
      }
      return { success: false, error: mapFirebaseAuthError(err) };
    }
  };

  const loginAsGuest = () => {
    setUser(null);
    setIsGuest(true);
    localStorage.removeItem(PASSENGER_USER_KEY);
    localStorage.setItem(PASSENGER_GUEST_KEY, 'true');
  };

  const logout = async () => {
    try {
      await signOutFirebase();
    } catch {
      // ignore if already signed out
    }
    setUser(null);
    setIsGuest(false);
    localStorage.removeItem(PASSENGER_USER_KEY);
    localStorage.removeItem(PASSENGER_GUEST_KEY);
  };

  const updateProfile = async (
    name: string,
    email?: string,
    phone?: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const updated = await AuthApiService.updateMe({
        name: name.trim(),
        ...(email?.trim() ? { email: email.trim() } : {}),
        ...(phone?.trim() ? { phone: phone.trim() } : {}),
      });
      setUser(updated);
      localStorage.setItem(PASSENGER_USER_KEY, JSON.stringify(updated));
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to save profile',
      };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isGuest,
        authLoading,
        login,
        register,
        loginWithGoogle,
        loginAsGuest,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
