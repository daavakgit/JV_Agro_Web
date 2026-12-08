import { Router } from 'express';
import {
  workTypesController,
  createWorkTypeSchema,
  updateWorkTypeSchema,
  toggleWorkTypeStatusSchema,
} from '../controllers/workTypes.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requireAdmin, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', requirePermission('workers'), workTypesController.getAll);
router.get('/:id', requirePermission('workers'), workTypesController.getById);
router.post('/', requirePermission('workers'), validateBody(createWorkTypeSchema), workTypesController.create);
router.put('/:id', requireAdmin, validateBody(updateWorkTypeSchema), workTypesController.update);
router.patch('/:id/status', requireAdmin, validateBody(toggleWorkTypeStatusSchema), workTypesController.toggleStatus);
router.delete('/:id', requireAdmin, workTypesController.delete);

export default router;

