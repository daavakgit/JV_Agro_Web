import { Router } from 'express';
import {
  salesController,
  createSaleSchema,
  recordSalePaymentSchema,
} from '../controllers/sales.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', requirePermission('sales'), salesController.getAll);
router.get('/:id', requirePermission('sales'), salesController.getById);
router.post('/', requirePermission('sales'), validateBody(createSaleSchema), salesController.create);
router.patch(
  '/:id/payment',
  requirePermission('sales'),
  validateBody(recordSalePaymentSchema),
  salesController.recordPayment
);
router.delete('/:id', requirePermission('sales'), salesController.delete);

export default router;
