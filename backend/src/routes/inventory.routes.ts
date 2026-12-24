import { Router } from 'express';
import {
  inventoryController,
  createBatchSchema,
  updateBatchStatusSchema,
  adjustStockSchema,
} from '../controllers/inventory.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requireAdmin, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', requirePermission('inventory'), inventoryController.getAll);
router.post('/', requirePermission('inventory'), validateBody(createBatchSchema), inventoryController.create);
router.get('/summary', requirePermission('inventory'), inventoryController.getSummary);
router.get('/:id', requirePermission('inventory'), inventoryController.getById);
router.patch('/:id/status', requirePermission('inventory'), validateBody(updateBatchStatusSchema), inventoryController.updateStatus);
router.post('/:id/adjust', requirePermission('inventory'), validateBody(adjustStockSchema), inventoryController.adjustStock);
router.post('/:id/complete', requireAdmin, inventoryController.completeBatch);
router.post('/:id/archive', requirePermission('inventory'), inventoryController.archive);
router.delete('/:id', requirePermission('inventory'), inventoryController.delete);

export default router;
