import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { userService } from '../services/user.service.js';
import { config } from '../config/index.js';
import { AuthenticatedRequest } from '../types/index.js';
import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import {
  clearLegacyPortalCookies,
  ensureBrowserSecret,
  getBrowserSecret,
  getCsrfTokenFromRequest,
  getSessionRefFromRequest,
  timingSafeEqualStr,
} from '../utils/authCookies.js';
import { sessionService } from '../services/session.service.js';

export const loginSchema = z.object({
  identifier: z.string().min(1, 'Email or username is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export const updateLanguageSchema = z.object({
  language: z.enum(['en', 'ta']),
});

export class AuthController {
  async login(req: Request, res: Response): Promise<void> {
    try {
      const { identifier, password, rememberMe } = req.body;
      const user = await userService.findByEmailOrUsername(identifier);

      if (!user) {
        res.status(401).json({ success: false, message: 'Invalid email/username or password' });
        return;
      }

      if (user.status !== 'ACTIVE') {
        res.status(403).json({
          success: false,
          message: 'Account is deactivated. Please contact your system administrator.',
        });
        return;
      }

      if ((user as any).role === 'WORKER') {
        const wId = (user as any).workerId;
        if (!wId) {
          res.status(403).json({
            success: false,
            message: 'Worker account is not linked to an active worker profile.',
          });
          return;
        }
        let workerStatus: string | null = null;
        if (dbManager.isUsingPrisma()) {
          const w = await prisma.worker.findUnique({ where: { id: wId }, select: { status: true } });
          workerStatus = w?.status || null;
        } else {
          workerStatus = dbManager.getRawStore().workers.find((x) => x.id === wId)?.status || null;
        }
        if (workerStatus !== 'ACTIVE') {
          res.status(403).json({
            success: false,
            message: 'Your worker account is currently inactive. Please contact the Managing Director.',
          });
          return;
        }
      }

      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        res.status(401).json({ success: false, message: 'Invalid email/username or password' });
        return;
      }

      // Bind a brand-new server-side UserSession to this tab's opaque sessionRef + HttpOnly browser cookie.
      // Never overwrites any other tab's session (supports unlimited simultaneous Admin/Staff/Worker users).
      const browserSecret = ensureBrowserSecret(req, res);
      clearLegacyPortalCookies(req, res);
      const createdSession = await sessionService.createSession({
        userId: user.id,
        browserSecret,
        rememberMe: Boolean(rememberMe),
        userAgent: req.headers['user-agent'],
      });

      // Keep optional Bearer JWT ONLY for non-browser CLI/API clients; browser tabs rely strictly on
      // opaque sessionRef + HttpOnly jv_browser_id cookie + per-session CSRF token.
      const expiresIn = rememberMe ? '30d' : config.jwtExpiresIn;
      const token = jwt.sign(
        {
          id: user.id,
          role: user.role,
          username: user.username,
          workerId: (user as any).workerId || null,
        },
        config.jwtSecret,
        { expiresIn } as any
      );

      await userService.updateLastLogin(user.id);

      res.status(200).json({
        success: true,
        message: 'Login successful',
        sessionRef: createdSession.sessionRef,
        csrfToken: createdSession.csrfToken,
        expiresAt: createdSession.expiresAt,
        token,
        user: {
          id: user.id,
          name: user.name,
          username: user.username,
          email: user.email,
          role: user.role,
          permissions: user.permissions || [],
          status: user.status,
          workerId: (user as any).workerId || null,
          mustChangePassword: Boolean((user as any).mustChangePassword),
          preferredLanguage: (user as any).preferredLanguage === 'ta' ? 'ta' : 'en',
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message || 'Login failed' });
    }
  }

  async me(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const user = await userService.findById(req.user.id);
      if (!user) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }

      const { passwordHash: _, ...safeUser } = user as any;
      res.status(200).json({
        success: true,
        user: {
          ...safeUser,
          preferredLanguage: safeUser.preferredLanguage === 'ta' ? 'ta' : 'en',
        },
        ...(req.csrfToken ? { csrfToken: req.csrfToken } : {}),
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const { currentPassword, newPassword } = req.body;
      const user = await userService.findById(req.user.id);
      if (!user) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }

      const isMatch = await bcrypt.compare(currentPassword, (user as any).passwordHash);
      if (!isMatch) {
        res.status(400).json({ success: false, message: 'Current password is incorrect' });
        return;
      }

      await userService.update(req.user.id, { password: newPassword, mustChangePassword: false });
      res.status(200).json({
        success: true,
        message: 'Password updated successfully',
        mustChangePassword: false,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async updateLanguage(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const language: 'en' | 'ta' = req.body.language === 'ta' ? 'ta' : 'en';
      await userService.update(req.user.id, { preferredLanguage: language });
      res.status(200).json({
        success: true,
        preferredLanguage: language,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async forgotPassword(req: Request, res: Response): Promise<void> {
    try {
      const { email } = req.body;
      const user = await userService.findByEmailOrUsername(email);
      // Security: Always return positive acknowledgement so user accounts cannot be probed
      res.status(200).json({
        success: true,
        message:
          'If the email address exists in our system, password reset instructions have been forwarded to the administrator.',
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async logout(req: Request, res: Response): Promise<void> {
    const rawRef = getSessionRefFromRequest(req);
    const rawBrowser = getBrowserSecret(req);
    if (rawRef && rawBrowser) {
      const validated = await sessionService.validateSession(rawRef, rawBrowser);
      if (validated) {
        const providedCsrf = getCsrfTokenFromRequest(req);
        if (!providedCsrf || !timingSafeEqualStr(validated.csrfToken, providedCsrf)) {
          res.status(403).json({
            success: false,
            message: 'Invalid or missing CSRF token for logout.',
          });
          return;
        }
        await sessionService.revokeById(validated.id);
      }
    }
    res.status(200).json({ success: true, message: 'Logged out successfully' });
  }
}

export const authController = new AuthController();
