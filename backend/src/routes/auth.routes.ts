import { Router } from 'express';
import {
  authController,
  loginSchema,
  changePasswordSchema,
  updateLanguageSchema,
} from '../controllers/auth.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt } from '../middleware/auth.js';

const router = Router();

router.post('/login', validateBody(loginSchema), authController.login);
router.get('/me', authenticateJwt, authController.me);
router.patch('/language', authenticateJwt, validateBody(updateLanguageSchema), authController.updateLanguage);
router.post('/change-password', authenticateJwt, validateBody(changePasswordSchema), authController.changePassword);
router.post('/forgot-password', authController.forgotPassword);
router.post('/logout', authController.logout);

export default router;
