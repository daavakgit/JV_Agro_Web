import crypto from 'crypto';
import type { Request, Response } from 'express';
import { config } from '../config/index.js';

export const BROWSER_COOKIE_NAME = 'jv_browser_id';
export const LEGACY_ADMIN_COOKIE_NAME = 'jv_admin_token';
export const LEGACY_WORKER_COOKIE_NAME = 'jv_worker_token';

export const SESSION_REF_HEADER = 'x-jv-session-ref';
export const CSRF_HEADER = 'x-jv-csrf-token';

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function hashOpaqueToken(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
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

export function getBrowserSecret(req: Request): string | null {
  const cookies = parseCookies(req.headers.cookie);
  const val = cookies[BROWSER_COOKIE_NAME];
  return val && val.length >= 24 ? val : null;
}

export function getSessionRefFromRequest(req: Request): string | null {
  const raw = req.headers[SESSION_REF_HEADER];
  const val = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = typeof val === 'string' ? val.trim() : '';
  return trimmed.length >= 24 ? trimmed : null;
}

export function getCsrfTokenFromRequest(req: Request): string | null {
  const raw = req.headers[CSRF_HEADER];
  const val = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = typeof val === 'string' ? val.trim() : '';
  return trimmed.length >= 24 ? trimmed : null;
}

function isSecureRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return config.nodeEnv === 'production' || req.secure || forwardedProto === 'https';
}

/**
 * Ensures the browser has a host-only HttpOnly binding secret cookie (`jv_browser_id`).
 * Reuses the existing cookie when present so opening/logging into a new tab NEVER invalidates
 * any other tab's session binding!
 */
export function ensureBrowserSecret(req: Request, res: Response): string {
  const existing = getBrowserSecret(req);
  if (existing) {
    return existing;
  }

  const secret = generateOpaqueToken(32);
  const secure = isSecureRequest(req);
  res.cookie(BROWSER_COOKIE_NAME, secret, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
    maxAge: 365 * 24 * 60 * 60 * 1000, // Long-lived browser binding nonce (NOT an auth credential on its own)
  });
  return secret;
}

export function clearLegacyPortalCookies(req: Request, res: Response): void {
  const secure = isSecureRequest(req);
  const opts = {
    httpOnly: true,
    secure,
    sameSite: (secure ? 'none' : 'lax') as 'none' | 'lax',
    path: '/',
  };
  res.clearCookie(LEGACY_ADMIN_COOKIE_NAME, opts);
  res.clearCookie(LEGACY_WORKER_COOKIE_NAME, opts);
}
