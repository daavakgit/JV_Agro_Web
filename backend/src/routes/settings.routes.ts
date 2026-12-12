import { Router } from 'express';
import {
  settingsController,
  updateSettingsSchema,
} from '../controllers/settings.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requireAdmin, requireStaffOrAdmin } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', requireStaffOrAdmin, settingsController.get);
router.put('/', requireAdmin, validateBody(updateSettingsSchema), settingsController.update);

export default router;
