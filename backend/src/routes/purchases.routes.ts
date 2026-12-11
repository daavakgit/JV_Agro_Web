import { Router } from 'express';
import {
  purchasesController,
  createPurchaseSchema,
  updatePurchaseSchema,
} from '../controllers/purchases.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', requirePermission('purchases'), purchasesController.getAll);
router.get('/:id', requirePermission('purchases'), purchasesController.getById);
router.post('/', requirePermission('purchases'), validateBody(createPurchaseSchema), purchasesController.create);
router.put('/:id', requirePermission('purchases'), validateBody(updatePurchaseSchema), purchasesController.update);
router.post('/:id/archive', requirePermission('purchases'), purchasesController.archive);
router.delete('/:id', requirePermission('purchases'), purchasesController.delete);

export default router;
