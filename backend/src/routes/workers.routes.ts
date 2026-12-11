import { Router } from 'express';
import {
  workersController,
  createWorkerSchema,
  updateWorkerSchema,
  logWorkSchema,
} from '../controllers/workers.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', requirePermission('workers'), workersController.getAll);
router.get('/salary-summary', requirePermission('workers'), workersController.getSalarySummary);
router.get('/:id', requirePermission('workers'), workersController.getById);
router.post('/', requirePermission('workers'), validateBody(createWorkerSchema), workersController.create);
router.put('/:id', requirePermission('workers'), validateBody(updateWorkerSchema), workersController.update);
router.delete('/:id', requirePermission('workers'), workersController.delete);
router.post('/:id/work-log', requirePermission('workers'), validateBody(logWorkSchema), workersController.logWork);

export default router;
