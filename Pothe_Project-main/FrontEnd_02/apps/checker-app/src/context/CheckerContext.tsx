import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { User } from '@pothe/mock-data';
import {
  AuthApiService,
  CheckerApiService,
  mapFirebaseAuthError,
  onFirebaseAuthChange,
  signInWithIdentifier,
  signOutFirebase,
  type CheckerAssignmentDto,
} from '@pothe/api-client';

interface ShiftInfo {
  checkpointId: string;
  checkpointName: string;
  checkpointNameBn: string;
  routeId: string;
  route: string;
  shiftHours: string;
  progressPercent: number;
  lat: number;
  lng: number;
}

interface CheckerContextType {
  user: User | null;
  assignment: CheckerAssignmentDto | null;
  isOnline: boolean;
  setIsOnline: (online: boolean) => void;
  isInsideGeofence: boolean;
  setIsInsideGeofence: (inside: boolean) => void;
  largeTextMode: boolean;
  setLargeTextMode: (large: boolean) => void;
  language: 'en' | 'bn';
  toggleLanguage: () => void;
  setLanguage: (lang: 'en' | 'bn') => void;
  pendingSyncCount: number;
  refreshCounts: () => Promise<void>;
  login: (checkerId: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  currentShift: ShiftInfo;
}

const DEFAULT_SHIFT: ShiftInfo = {
  checkpointId: 'cp-mirpur-10',
  checkpointName: 'Mirpur 10',
  checkpointNameBn: 'মিরপুর ১০',
  routeId: 'route-7',
  route: 'Mirpur 12 ↔ Motijheel',
  shiftHours: '6:00 AM – 2:00 PM',
  progressPercent: 65,
  lat: 23.8069,
  lng: 90.3687,
};

const CheckerContext = createContext<CheckerContextType | undefined>(undefined);
const CHECKER_USER_KEY = 'pothe_checker_user';

export const CheckerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem(CHECKER_USER_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
    return null;
  });
  const [assignment, setAssignment] = useState<CheckerAssignmentDto | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isInsideGeofence, setIsInsideGeofence] = useState<boolean>(true);
  const [largeTextMode, setLargeTextMode] = useState<boolean>(false);
  const [language, setLanguage] = useState<'en' | 'bn'>('bn');
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

  const refreshCounts = useCallback(async () => {
    const queue = CheckerApiService.getOfflineQueue();
    setPendingSyncCount(queue.length);
  }, []);

  const loadAssignment = useCallback(async () => {
    try {
      const data = await CheckerApiService.getMyAssignment();
      setAssignment(data);
    } catch {
      // keep default shift fallback if unavailable
    }
  }, []);

  useEffect(() => {
    refreshCounts();
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const unsub = onFirebaseAuthChange(async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAssignment(null);
        localStorage.removeItem(CHECKER_USER_KEY);
        return;
      }
      try {
        const synced = await AuthApiService.syncSession();
        if (synced.role === 'checker') {
          setUser(synced);
          localStorage.setItem(CHECKER_USER_KEY, JSON.stringify(synced));
          await loadAssignment();
        }
      } catch {
        // ignore if offline
      }
    });

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsub();
    };
  }, [loadAssignment, refreshCounts]);

  const login = async (
    checkerId: string,
    password: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const fbUser = await signInWithIdentifier(checkerId, password);
      await fbUser.getIdToken(true);
      const synced = await AuthApiService.syncSession();
      if (synced.role !== 'checker') {
        await signOutFirebase();
        return {
          success: false,
          error: `This account has role '${synced.role}', not 'checker'.`,
        };
      }
      setUser(synced);
      localStorage.setItem(CHECKER_USER_KEY, JSON.stringify(synced));
      await loadAssignment();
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
    setAssignment(null);
    localStorage.removeItem(CHECKER_USER_KEY);
  };

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'bn' : 'en');
  };

  const currentShift: ShiftInfo = assignment
    ? {
        checkpointId: assignment.checkpointId,
        checkpointName: assignment.checkpointName,
        checkpointNameBn: assignment.checkpointNameBn || assignment.checkpointName,
        routeId: assignment.routeId,
        route: assignment.routeId === 'route-7' ? 'Mirpur 12 ↔ Motijheel' : assignment.routeId,
        shiftHours: assignment.shift || DEFAULT_SHIFT.shiftHours,
        progressPercent: 65,
        lat: assignment.checkpointLocation?.lat ?? DEFAULT_SHIFT.lat,
        lng: assignment.checkpointLocation?.lng ?? DEFAULT_SHIFT.lng,
      }
    : DEFAULT_SHIFT;

  return (
    <CheckerContext.Provider
      value={{
        user,
        assignment,
        isOnline,
        setIsOnline,
        isInsideGeofence,
        setIsInsideGeofence,
        largeTextMode,
        setLargeTextMode,
        language,
        toggleLanguage,
        setLanguage,
        pendingSyncCount,
        refreshCounts,
        login,
        logout,
        currentShift,
      }}
    >
      <div className={largeTextMode ? 'text-lg' : ''}>{children}</div>
    </CheckerContext.Provider>
  );
};

export const useChecker = () => {
  const context = useContext(CheckerContext);
  if (!context) {
    throw new Error('useChecker must be used within a CheckerProvider');
  }
  return context;
};
