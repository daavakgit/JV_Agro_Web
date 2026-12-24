import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { AuthenticatedRequest } from '../types/index.js';
import { userService } from '../services/user.service.js';
import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import {
  ADMIN_COOKIE_NAME,
  WORKER_COOKIE_NAME,
  getRequestedPortal,
  parseCookies,
} from '../utils/authCookies.js';

export const authenticateJwt = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    let token: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    } else {
      const cookies = parseCookies(req.headers.cookie);
      const portal = getRequestedPortal(req);
      // X-JV-Portal ONLY selects which HttpOnly cookie to read; real role is ALWAYS verified from DB.
      if (portal === 'worker') {
        token = cookies[WORKER_COOKIE_NAME];
      } else if (portal === 'admin') {
        token = cookies[ADMIN_COOKIE_NAME];
      } else {
        const hasAdmin = Boolean(cookies[ADMIN_COOKIE_NAME]);
        const hasWorker = Boolean(cookies[WORKER_COOKIE_NAME]);
        if (hasAdmin && !hasWorker) token = cookies[ADMIN_COOKIE_NAME];
        else if (hasWorker && !hasAdmin) token = cookies[WORKER_COOKIE_NAME];
        // If both cookies exist and no portal header was sent, refuse to guess to avoid cross-portal bleed
      }
    }

    if (!token) {
      res.status(401).json({ success: false, message: 'Authentication required. No token provided.' });
      return;
    }

    const decoded = jwt.verify(token, config.jwtSecret) as { id: string; role: string; username: string };

    const user: any = await userService.findById(decoded.id);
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
