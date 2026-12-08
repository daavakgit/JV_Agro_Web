import { Router } from 'express';
import {
  settingsController,
  updateSettingsSchema,
} from '../controllers/settings.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', settingsController.get);
router.put('/', requireAdmin, validateBody(updateSettingsSchema), settingsController.update);

export default router;
