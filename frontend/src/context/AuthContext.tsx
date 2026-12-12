'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';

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
  token: string | null;
  loading: boolean;
  isAdmin: boolean;
  isWorker: boolean;
  hasPermission: (permission: string) => boolean;
  login: (token: string, user: UserProfile) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const storedToken = localStorage.getItem('jv_agro_token');
    const storedUser = localStorage.getItem('jv_agro_user');

    if (storedToken && storedUser) {
      try {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
        // Validate token against backend
        api
          .get('/auth/me')
          .then((res) => {
            if (res.data?.user) {
              setUser(res.data.user);
              localStorage.setItem('jv_agro_user', JSON.stringify(res.data.user));
            }
          })
          .catch(() => {
            localStorage.removeItem('jv_agro_token');
            localStorage.removeItem('jv_agro_user');
            setToken(null);
            setUser(null);
          })
          .finally(() => setLoading(false));
      } catch {
        setLoading(false);
      }
    } else {
      setLoading(false);
    }
  }, []);

  const login = (newToken: string, newUser: UserProfile) => {
    localStorage.setItem('jv_agro_token', newToken);
    localStorage.setItem('jv_agro_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    if (newUser.role === 'WORKER') {
      router.push(newUser.mustChangePassword ? '/worker/change-password' : '/worker');
    } else {
      router.push('/dashboard');
    }
  };

  const logout = () => {
    api.post('/auth/logout').catch(() => {});
    localStorage.removeItem('jv_agro_token');
    localStorage.removeItem('jv_agro_user');
    setToken(null);
    setUser(null);
    router.push('/login');
  };

  const refreshUser = async () => {
    try {
      const res = await api.get('/auth/me');
      if (res.data?.user) {
        setUser(res.data.user);
        localStorage.setItem('jv_agro_user', JSON.stringify(res.data.user));
      }
    } catch {
      // ignore
    }
  };

  const isAdmin = user?.role === 'ADMIN';
  const isWorker = user?.role === 'WORKER';

  const hasPermission = (permission: string) => {
    if (!user || user.role === 'WORKER') return false;
    if (user.role === 'ADMIN') return true;
    return Array.isArray(user.permissions) && user.permissions.includes(permission);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, isAdmin, isWorker, hasPermission, login, logout, refreshUser }}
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

