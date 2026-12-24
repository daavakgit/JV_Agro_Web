'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import api, { resolvePortalFromPath } from '@/lib/api';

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
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isWorker: boolean;
  hasPermission: (permission: string) => boolean;
  login: (userOrToken: UserProfile | string, maybeUser?: UserProfile) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();
  const router = useRouter();

  const currentPortal = resolvePortalFromPath(pathname);

  // One-time cleanup of legacy shared localStorage credentials so old tokens never interfere across tabs
  useEffect(() => {
    try {
      localStorage.removeItem('jv_agro_token');
      localStorage.removeItem('jv_agro_user');
    } catch {
      // ignore storage errors
    }
  }, []);

  // Verify the active tab's portal session directly with the backend via HttpOnly cookie
  useEffect(() => {
    let active = true;

    // On /login, do not auto-redirect using another tab's cookie
    if (pathname === '/login' || pathname?.startsWith('/login/')) {
      setLoading(false);
      return;
    }

    const portalHeader = currentPortal ? { 'X-JV-Portal': currentPortal } : undefined;
    setLoading(true);

    api
      .get('/auth/me', portalHeader ? { headers: portalHeader } : undefined)
      .then((res) => {
        if (!active) return;
        const verifiedUser: UserProfile | null = res.data?.user || null;
        setUser(verifiedUser);
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentPortal, pathname === '/login']);

  const login = useCallback(
    (userOrToken: UserProfile | string, maybeUser?: UserProfile) => {
      const nextUser =
        typeof userOrToken === 'string' ? maybeUser || null : userOrToken;
      if (!nextUser) return;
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
    const targetPortal = currentPortal || (user?.role === 'WORKER' ? 'worker' : 'admin');
    api
      .post('/auth/logout', undefined, { headers: { 'X-JV-Portal': targetPortal } })
      .catch(() => {});
    setUser(null);
    router.push('/login');
  }, [currentPortal, user?.role, router]);

  const refreshUser = useCallback(async () => {
    try {
      const targetPortal = currentPortal || (user?.role === 'WORKER' ? 'worker' : 'admin');
      const res = await api.get('/auth/me', { headers: { 'X-JV-Portal': targetPortal } });
      if (res.data?.user) {
        setUser(res.data.user);
      }
    } catch {
      // ignore
    }
  }, [currentPortal, user?.role]);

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
