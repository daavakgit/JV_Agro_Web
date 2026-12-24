import type { Request, Response } from 'express';
import { config } from '../config/index.js';

export const ADMIN_COOKIE_NAME = 'jv_admin_token';
export const WORKER_COOKIE_NAME = 'jv_worker_token';

export type PortalType = 'admin' | 'worker';

export function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

export function getRequestedPortal(req: Request): PortalType | null {
  const raw = String(req.headers['x-jv-portal'] || '')
    .trim()
    .toLowerCase();
  if (raw === 'worker') return 'worker';
  if (raw === 'admin') return 'admin';
  return null;
}

export function getCookieNameForRole(role: string): string {
  return role === 'WORKER' ? WORKER_COOKIE_NAME : ADMIN_COOKIE_NAME;
}

function isSecureRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return config.nodeEnv === 'production' || req.secure || forwardedProto === 'https';
}

export function setPortalSessionCookie(
  req: Request,
  res: Response,
  role: string,
  token: string,
  rememberMe?: boolean
): void {
  const cookieName = getCookieNameForRole(role);
  const secure = isSecureRequest(req);
  const maxAgeMs = rememberMe
    ? 30 * 24 * 60 * 60 * 1000 // 30 days
    : 7 * 24 * 60 * 60 * 1000; // 7 days

  // Host-only cookie (no Domain attribute) so sessions stay strictly scoped
  res.cookie(cookieName, token, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
    maxAge: maxAgeMs,
  });
}

export function clearPortalSessionCookie(
  req: Request,
  res: Response,
  cookieName: string
): void {
  const secure = isSecureRequest(req);
  res.clearCookie(cookieName, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
  });
}

