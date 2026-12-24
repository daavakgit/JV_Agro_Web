import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export type PortalHeader = 'admin' | 'worker';

export function resolvePortalFromPath(pathname?: string | null): PortalHeader | null {
  if (!pathname) return null;
  if (pathname === '/worker' || pathname.startsWith('/worker/')) {
    return 'worker';
  }
  if (
    pathname === '/' ||
    pathname === '/login' ||
    pathname.startsWith('/login/')
  ) {
    return null;
  }
  return 'admin';
}

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 20000,
});

// Request interceptor: send X-JV-Portal hint so the backend reads the matching HttpOnly portal cookie.
// Note: This header NEVER grants authorization — the backend verifies the JWT and real DB role on every call.
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const existing = config.headers?.['X-JV-Portal'];
      if (!existing) {
        const portal = resolvePortalFromPath(window.location.pathname);
        if (portal) {
          config.headers['X-JV-Portal'] = portal;
        }
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for handling auth expiry without touching the other portal's session
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      const path = window.location.pathname;
      const reqUrl = String(error.config?.url || '');
      // Let AuthContext handle initial /auth/me checks on / and /login cleanly without redirect loops
      if (path !== '/' && !path.includes('/login') && !reqUrl.includes('/auth/me')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(error: any): string {
  if (error?.response?.data?.errors?.length > 0) {
    return error.response.data.errors.map((e: any) => `${e.field}: ${e.message}`).join(' | ');
  }
  return error?.response?.data?.message || error?.message || 'An unexpected error occurred';
}

export default api;
