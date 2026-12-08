import { Router } from 'express';
import {
  salariesController,
  previewSalarySchema,
  generateSalarySchema,
  paySalarySchema,
} from '../controllers/salaries.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', requirePermission('salaries'), salariesController.getAll);
router.get('/:id', requirePermission('salaries'), salariesController.getById);
router.post('/preview', requirePermission('salaries'), validateBody(previewSalarySchema), salariesController.preview);
router.post('/generate', requirePermission('salaries'), validateBody(generateSalarySchema), salariesController.generate);
router.patch('/:id/pay', requirePermission('salaries'), validateBody(paySalarySchema), salariesController.markPaid);

export default router;
