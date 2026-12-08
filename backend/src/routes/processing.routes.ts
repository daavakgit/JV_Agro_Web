import { Router } from 'express';
import {
  processingController,
  createProcessingSchema,
} from '../controllers/processing.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', requirePermission('processing'), processingController.getAll);
router.get('/stages-summary', requirePermission('processing'), processingController.getStagesSummary);
router.get('/:id', requirePermission('processing'), processingController.getById);
router.post('/', requirePermission('processing'), validateBody(createProcessingSchema), processingController.create);

export default router;
