import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { AuthenticatedRequest } from '../types/index.js';
import { userService } from '../services/user.service.js';
import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import {
  getBrowserSecret,
  getCsrfTokenFromRequest,
  getSessionRefFromRequest,
  timingSafeEqualStr,
} from '../utils/authCookies.js';
import { sessionService } from '../services/session.service.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const authenticateJwt = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    let userId: string | null = null;
    let sessionId: string | undefined;
    let csrfToken: string | undefined;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      // Non-browser CLI / API client compatibility
      const token = authHeader.substring(7);
      const decoded = jwt.verify(token, config.jwtSecret) as { id: string; role: string; username: string };
      userId = decoded.id;
    } else {
      // Browser multi-tab split-token session:
      // BOTH the HttpOnly browser cookie (`jv_browser_id`) AND the per-tab opaque `X-JV-Session-Ref` header are required.
      const rawSessionRef = getSessionRefFromRequest(req);
      const rawBrowserSecret = getBrowserSecret(req);
      if (!rawSessionRef || !rawBrowserSecret) {
        res.status(401).json({
          success: false,
          message: 'Authentication required. Valid tab session not found.',
        });
        return;
      }

      const validated = await sessionService.validateSession(rawSessionRef, rawBrowserSecret);
      if (!validated) {
        res.status(401).json({
          success: false,
          message: 'Session expired, revoked, or bound to a different browser.',
        });
        return;
      }

      // CSRF protection for all state-changing requests authenticated via browser cookie + sessionRef
      if (STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
        const providedCsrf = getCsrfTokenFromRequest(req);
        if (!providedCsrf || !timingSafeEqualStr(validated.csrfToken, providedCsrf)) {
          res.status(403).json({
            success: false,
            message: 'CSRF token missing or invalid for this session.',
          });
          return;
        }
      }

      userId = validated.userId;
      sessionId = validated.id;
      csrfToken = validated.csrfToken;
    }

    const user: any = await userService.findById(userId);
    if (!user || user.status !== 'ACTIVE') {
      res.status(401).json({ success: false, message: 'Invalid token or inactive account.' });
      return;
    }

    // If Worker account, ensure linked Worker record exists and is ACTIVE
    if (user.role === 'WORKER') {
      if (!user.workerId) {
        res.status(403).json({ success: false, message: 'Worker account is not linked to a worker profile.' });
        return;
      }
      let workerStatus: string | null = null;
      if (dbManager.isUsingPrisma()) {
        const w = await prisma.worker.findUnique({
          where: { id: user.workerId },
          select: { status: true },
        });
        workerStatus = w?.status || null;
      } else {
        const w = dbManager.getRawStore().workers.find((x) => x.id === user.workerId);
        workerStatus = w?.status || null;
      }
      if (workerStatus !== 'ACTIVE') {
        res.status(403).json({ success: false, message: 'Worker account is deactivated. Please contact the administrator.' });
        return;
      }
    }

    req.user = {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: user.role as any,
      permissions: user.permissions || [],
      workerId: user.workerId || null,
      mustChangePassword: Boolean(user.mustChangePassword),
    };

    req.sessionId = sessionId;
    req.csrfToken = csrfToken;

    next();
  } catch (error) {
    res.status(401).json({ success: false, message: 'Session expired or invalid token.' });
  }
};

export const requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  if (!req.user || req.user.role !== 'ADMIN') {
    res.status(403).json({ success: false, message: 'Access denied. Administrator privileges required.' });
    return;
  }
  next();
};

export const requireStaffOrAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  if (!req.user || (req.user.role !== 'ADMIN' && req.user.role !== 'STAFF')) {
    res.status(403).json({
      success: false,
      message: 'Access denied. Management dashboard is restricted to Admin and Staff accounts.',
    });
    return;
  }
  next();
};

export const requireWorkerRole = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  if (!req.user || req.user.role !== 'WORKER' || !req.user.workerId) {
    res.status(403).json({
      success: false,
      message: 'Access denied. This portal is restricted to authenticated worker accounts.',
    });
    return;
  }
  next();
};

export const requirePermission = (permission: string) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    // Workers cannot access any Admin/Staff ERP module routes
    if (req.user.role === 'WORKER') {
      res.status(403).json({
        success: false,
        message: 'Access denied. Workers can only access the Worker Self-Service Portal.',
      });
      return;
    }
    // Admin has full access to every module
    if (req.user.role === 'ADMIN') {
      return next();
    }
    // Check staff permissions
    if (req.user.permissions && req.user.permissions.includes(permission)) {
      return next();
    }

    res.status(403).json({
      success: false,
      message: `Access denied. Missing required permission: ${permission}`,
    });
  };
};
