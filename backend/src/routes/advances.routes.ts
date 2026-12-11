import { Router } from 'express';
import {
  advancesController,
  createAdvanceSchema,
} from '../controllers/advances.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', requirePermission('salaries'), advancesController.getAll);
router.get('/worker/:workerId', requirePermission('salaries'), advancesController.getWorkerLedger);
router.post('/', requirePermission('salaries'), validateBody(createAdvanceSchema), advancesController.create);

export default router;
