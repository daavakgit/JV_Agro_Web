import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import {
  generateOpaqueToken,
  hashOpaqueToken,
  timingSafeEqualStr,
} from '../utils/authCookies.js';

const DEFAULT_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const REMEMBER_ME_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const LAST_ACTIVE_TOUCH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export interface CreatedSession {
  id: string;
  sessionRef: string;
  csrfToken: string;
  expiresAt: Date;
}

export interface ValidatedSession {
  id: string;
  userId: string;
  csrfToken: string;
  expiresAt: Date;
}

export class SessionService {
  async createSession(params: {
    userId: string;
    browserSecret: string;
    rememberMe?: boolean;
    userAgent?: string;
  }): Promise<CreatedSession> {
    const sessionRef = generateOpaqueToken(32);
    const csrfToken = generateOpaqueToken(32);
    const sessionRefHash = hashOpaqueToken(sessionRef);
    const browserSecretHash = hashOpaqueToken(params.browserSecret);
    const ttlMs = params.rememberMe ? REMEMBER_ME_TTL_MS : DEFAULT_SESSION_TTL_MS;
    const expiresAt = new Date(Date.now() + ttlMs);
    const userAgent = params.userAgent ? params.userAgent.slice(0, 250) : null;

    if (dbManager.isUsingPrisma()) {
      const created = await prisma.userSession.create({
        data: {
          sessionRefHash,
          browserSecretHash,
          csrfToken,
          userId: params.userId,
          rememberMe: Boolean(params.rememberMe),
          userAgent,
          expiresAt,
          lastActiveAt: new Date(),
        },
        select: { id: true, expiresAt: true },
      });
      return {
        id: created.id,
        sessionRef,
        csrfToken,
        expiresAt: created.expiresAt,
      };
    }

    const store = dbManager.getRawStore();
    if (!Array.isArray(store.userSessions)) {
      store.userSessions = [];
    }
    const nowIso = new Date().toISOString();
    const record = {
      id: dbManager.generateId(),
      sessionRefHash,
      browserSecretHash,
      csrfToken,
      userId: params.userId,
      rememberMe: Boolean(params.rememberMe),
      userAgent,
      revokedAt: null,
      expiresAt: expiresAt.toISOString(),
      lastActiveAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.userSessions.push(record);
    dbManager.persist();
    return {
      id: record.id,
      sessionRef,
      csrfToken,
      expiresAt,
    };
  }

  /**
   * Validates a split-token per-tab session:
   * BOTH the opaque X-JV-Session-Ref AND the HttpOnly browser cookie MUST match the DB hashes.
   */
  async validateSession(
    rawSessionRef: string,
    rawBrowserSecret: string
  ): Promise<ValidatedSession | null> {
    const refHash = hashOpaqueToken(rawSessionRef);
    const browserHash = hashOpaqueToken(rawBrowserSecret);
    const now = Date.now();

    if (dbManager.isUsingPrisma()) {
      const session = await prisma.userSession.findUnique({
        where: { sessionRefHash: refHash },
      });
      if (!session) return null;
      if (session.revokedAt) return null;
      if (new Date(session.expiresAt).getTime() <= now) return null;
      if (!timingSafeEqualStr(session.browserSecretHash, browserHash)) return null;

      if (now - new Date(session.lastActiveAt).getTime() > LAST_ACTIVE_TOUCH_INTERVAL_MS) {
        await prisma.userSession
          .update({
            where: { id: session.id },
            data: { lastActiveAt: new Date(now) },
          })
          .catch(() => {});
      }

      return {
        id: session.id,
        userId: session.userId,
        csrfToken: session.csrfToken,
        expiresAt: session.expiresAt,
      };
    }

    const store = dbManager.getRawStore();
    if (!Array.isArray(store.userSessions)) return null;
    const session = store.userSessions.find((s) => s.sessionRefHash === refHash);
    if (!session) return null;
    if (session.revokedAt) return null;
    if (new Date(session.expiresAt).getTime() <= now) return null;
    if (!timingSafeEqualStr(session.browserSecretHash, browserHash)) return null;

    if (now - new Date(session.lastActiveAt).getTime() > LAST_ACTIVE_TOUCH_INTERVAL_MS) {
      session.lastActiveAt = new Date(now).toISOString();
      dbManager.persist();
    }

    return {
      id: session.id,
      userId: session.userId,
      csrfToken: session.csrfToken,
      expiresAt: new Date(session.expiresAt),
    };
  }

  async revokeById(sessionId: string): Promise<void> {
    if (!sessionId) return;
    if (dbManager.isUsingPrisma()) {
      await prisma.userSession
        .update({
          where: { id: sessionId },
          data: { revokedAt: new Date() },
        })
        .catch(() => {});
      return;
    }

    const store = dbManager.getRawStore();
    if (!Array.isArray(store.userSessions)) return;
    const s = store.userSessions.find((x) => x.id === sessionId);
    if (s && !s.revokedAt) {
      s.revokedAt = new Date().toISOString();
      dbManager.persist();
    }
  }

  async revokeByRefAndBrowser(rawSessionRef: string, rawBrowserSecret: string): Promise<boolean> {
    const validated = await this.validateSession(rawSessionRef, rawBrowserSecret);
    if (!validated) return false;
    await this.revokeById(validated.id);
    return true;
  }

  async revokeAllForUser(userId: string): Promise<void> {
    if (dbManager.isUsingPrisma()) {
      await prisma.userSession
        .updateMany({
          where: {
            userId,
            OR: [{ revokedAt: null }, { revokedAt: { isSet: false } }],
          },
          data: { revokedAt: new Date() },
        })
        .catch(() => {});
      return;
    }
    const store = dbManager.getRawStore();
    if (!Array.isArray(store.userSessions)) return;
    const nowIso = new Date().toISOString();
    let changed = false;
    for (const s of store.userSessions) {
      if (s.userId === userId && !s.revokedAt) {
        s.revokedAt = nowIso;
        changed = true;
      }
    }
    if (changed) dbManager.persist();
  }
}

export const sessionService = new SessionService();

