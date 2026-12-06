import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AUTH_EVENTS, STORAGE_KEYS } from '../services/api';
import { GuestSessionInfo, StaffUser } from '../types';

interface AuthContextValue {
  staffToken: string | null;
  staffUser: StaffUser | null;
  guestToken: string | null;
  guestSession: GuestSessionInfo | null;
  setStaffAuth: (token: string, user: StaffUser) => void;
  clearStaffAuth: () => void;
  setGuestAuth: (token: string, session: GuestSessionInfo) => void;
  clearGuestAuth: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const readStoredJson = <T,>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [staffToken, setStaffToken] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEYS.STAFF_TOKEN)
  );
  const [staffUser, setStaffUser] = useState<StaffUser | null>(() =>
    readStoredJson<StaffUser>(STORAGE_KEYS.STAFF_USER)
  );

  const [guestToken, setGuestToken] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEYS.GUEST_TOKEN)
  );
  const [guestSession, setGuestSession] = useState<GuestSessionInfo | null>(() =>
    readStoredJson<GuestSessionInfo>(STORAGE_KEYS.GUEST_SESSION)
  );

  const setStaffAuth = useCallback((token: string, user: StaffUser) => {
    localStorage.setItem(STORAGE_KEYS.STAFF_TOKEN, token);
    localStorage.setItem(STORAGE_KEYS.STAFF_USER, JSON.stringify(user));
    setStaffToken(token);
    setStaffUser(user);
  }, []);

  const clearStaffAuth = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.STAFF_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.STAFF_USER);
    setStaffToken(null);
    setStaffUser(null);
  }, []);

  const setGuestAuth = useCallback((token: string, session: GuestSessionInfo) => {
    localStorage.setItem(STORAGE_KEYS.GUEST_TOKEN, token);
    localStorage.setItem(STORAGE_KEYS.GUEST_SESSION, JSON.stringify(session));
    setGuestToken(token);
    setGuestSession(session);
  }, []);

  const clearGuestAuth = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.GUEST_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.GUEST_SESSION);
    setGuestToken(null);
    setGuestSession(null);
  }, []);

  useEffect(() => {
    const handleStaffExpired = () => clearStaffAuth();
    const handleGuestExpired = () => clearGuestAuth();
    window.addEventListener(AUTH_EVENTS.STAFF_EXPIRED, handleStaffExpired);
    window.addEventListener(AUTH_EVENTS.GUEST_EXPIRED, handleGuestExpired);
    return () => {
      window.removeEventListener(AUTH_EVENTS.STAFF_EXPIRED, handleStaffExpired);
      window.removeEventListener(AUTH_EVENTS.GUEST_EXPIRED, handleGuestExpired);
    };
  }, [clearStaffAuth, clearGuestAuth]);

  const value = useMemo(
    () => ({
      staffToken,
      staffUser,
      guestToken,
      guestSession,
      setStaffAuth,
      clearStaffAuth,
      setGuestAuth,
      clearGuestAuth,
    }),
    [staffToken, staffUser, guestToken, guestSession, setStaffAuth, clearStaffAuth, setGuestAuth, clearGuestAuth]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
