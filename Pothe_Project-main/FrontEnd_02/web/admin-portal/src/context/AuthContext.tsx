import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User } from '@pothe/mock-data';
import {
  AuthApiService,
  mapFirebaseAuthError,
  onFirebaseAuthChange,
  signInWithIdentifier,
  signOutFirebase,
} from '@pothe/api-client';

interface AuthContextType {
  user: User | null;
  role: 'government' | 'bus_owner' | null;
  isAuthenticated: boolean;
  login: (
    role: 'government' | 'bus_owner',
    idOrEmail: string,
    password: string
  ) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  switchRole: (role: 'government' | 'bus_owner') => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ADMIN_STORAGE_KEY = 'pothe_admin_auth_user';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.role === 'government' || parsed.role === 'bus_owner') {
          return parsed;
        }
      } catch {
        // ignore
      }
    }
    return null;
  });

  const role =
    user?.role === 'government' || user?.role === 'bus_owner' ? user.role : null;
  const isAuthenticated = Boolean(
    user && (user.role === 'government' || user.role === 'bus_owner')
  );

  useEffect(() => {
    const unsub = onFirebaseAuthChange(async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        localStorage.removeItem(ADMIN_STORAGE_KEY);
        return;
      }
      try {
        const synced = await AuthApiService.syncSession();
        if (synced.role === 'government' || synced.role === 'bus_owner') {
          setUser(synced);
          localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(synced));
        }
      } catch {
        // ignore offline
      }
    });
    return () => unsub();
  }, []);

  const login = async (
    selectedRole: 'government' | 'bus_owner',
    idOrEmail: string,
    password: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const fbUser = await signInWithIdentifier(idOrEmail, password);
      await fbUser.getIdToken(true);
      const synced = await AuthApiService.syncSession();
      if (synced.role !== selectedRole) {
        await signOutFirebase();
        return {
          success: false,
          error: `Account role is '${synced.role}', expected '${selectedRole}'.`,
        };
      }
      setUser(synced);
      localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(synced));
      return { success: true };
    } catch (err) {
      return { success: false, error: mapFirebaseAuthError(err) };
    }
  };

  const logout = async () => {
    try {
      await signOutFirebase();
    } catch {
      // ignore
    }
    setUser(null);
    localStorage.removeItem(ADMIN_STORAGE_KEY);
  };

  const switchRole = async () => {
    await logout();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isAuthenticated,
        login,
        logout,
        switchRole,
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
