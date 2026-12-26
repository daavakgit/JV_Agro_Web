'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import api, {
  clearTabCsrfToken,
  clearTabSessionRef,
  getTabSessionRef,
  setTabCsrfToken,
  setTabSessionRef,
} from '@/lib/api';

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  email: string;
  role: 'ADMIN' | 'STAFF' | 'WORKER';
  permissions: string[];
  status: string;
  workerId?: string | null;
  mustChangePassword?: boolean;
  preferredLanguage?: 'en' | 'ta';
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isWorker: boolean;
  hasPermission: (permission: string) => boolean;
  login: (sessionRef: string, csrfToken: string, nextUser: UserProfile) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Initialize ONLY this tab's session using its own per-tab opaque sessionRef + HttpOnly browser cookie.
  // Never reads or writes shared localStorage authentication state.
  useEffect(() => {
    let active = true;

    // One-time cleanup of legacy shared localStorage credentials
    try {
      localStorage.removeItem('jv_agro_token');
      localStorage.removeItem('jv_agro_user');
    } catch {
      // ignore storage access issues
    }

    const sessionRef = getTabSessionRef();
    if (!sessionRef) {
      setUser(null);
      clearTabCsrfToken();
      setLoading(false);
      return;
    }

    api
      .get('/auth/me')
      .then((res) => {
        if (!active) return;
        const verifiedUser: UserProfile | null = res.data?.user || null;
        if (res.data?.csrfToken) {
          setTabCsrfToken(res.data.csrfToken);
        }
        setUser(verifiedUser);
      })
      .catch(() => {
        if (!active) return;
        clearTabSessionRef();
        clearTabCsrfToken();
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    (sessionRef: string, csrfToken: string, nextUser: UserProfile) => {
      setTabSessionRef(sessionRef);
      setTabCsrfToken(csrfToken);
      setUser(nextUser);
      setLoading(false);
      if (nextUser.role === 'WORKER') {
        router.push('/worker/dashboard');
      } else {
        router.push('/admin/dashboard');
      }
    },
    [router]
  );

  const logout = useCallback(() => {
    // Capture headers via interceptor and revoke ONLY this tab's server-side session
    api
      .post('/auth/logout')
      .catch(() => {})
      .finally(() => {
        clearTabSessionRef();
        clearTabCsrfToken();
        setUser(null);
        router.push('/login');
      });
  }, [router]);

  const refreshUser = useCallback(async () => {
    if (!getTabSessionRef()) return;
    try {
      const res = await api.get('/auth/me');
      if (res.data?.csrfToken) {
        setTabCsrfToken(res.data.csrfToken);
      }
      if (res.data?.user) {
        setUser(res.data.user);
      }
    } catch {
      // ignore transient failures
    }
  }, []);

  const isAdmin = user?.role === 'ADMIN';
  const isWorker = user?.role === 'WORKER';

  const hasPermission = useCallback(
    (permission: string) => {
      if (!user || user.role === 'WORKER') return false;
      if (user.role === 'ADMIN') return true;
      return Array.isArray(user.permissions) && user.permissions.includes(permission);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{ user, loading, isAdmin, isWorker, hasPermission, login, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
