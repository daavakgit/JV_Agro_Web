import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

// Stores ONLY a random opaque server session reference per browser tab (NEVER a raw JWT or credential).
// It is useless without the matching HttpOnly `jv_browser_id` cookie held by the browser.
const TAB_SESSION_REF_KEY = 'jv_tab_session_ref';

// Per-session CSRF token kept strictly in JS memory (re-hydrated from /api/auth/me on refresh).
let inMemoryCsrfToken: string | null = null;

export function getTabSessionRef(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(TAB_SESSION_REF_KEY);
  } catch {
    return null;
  }
}

export function setTabSessionRef(sessionRef: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(TAB_SESSION_REF_KEY, sessionRef);
  } catch {
    // ignore storage access issues
  }
}

export function clearTabSessionRef(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(TAB_SESSION_REF_KEY);
  } catch {
    // ignore storage access issues
  }
}

export function setTabCsrfToken(token: string | null): void {
  inMemoryCsrfToken = token || null;
}

export function clearTabCsrfToken(): void {
  inMemoryCsrfToken = null;
}

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 20000,
});

// Request interceptor: attach this tab's opaque session reference + in-memory CSRF token.
// Authorization and role checks are ALWAYS enforced on the backend from DB state.
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const sessionRef = getTabSessionRef();
      if (sessionRef) {
        config.headers['X-JV-Session-Ref'] = sessionRef;
      }
      if (inMemoryCsrfToken) {
        config.headers['X-JV-CSRF-Token'] = inMemoryCsrfToken;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: clear ONLY this tab's session reference on 401 expiry
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      const path = window.location.pathname;
      const reqUrl = String(error.config?.url || '');
      if (!reqUrl.includes('/auth/login') && !reqUrl.includes('/auth/me')) {
        clearTabSessionRef();
        clearTabCsrfToken();
        if (path !== '/' && !path.includes('/login')) {
          window.location.href = '/login';
        }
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
