import { Router } from 'express';
import {
  farmersController,
  createFarmerSchema,
  updateFarmerSchema,
} from '../controllers/farmers.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', requirePermission('farmers'), farmersController.getAll);
router.get('/:id', requirePermission('farmers'), farmersController.getById);
router.post('/', requirePermission('farmers'), validateBody(createFarmerSchema), farmersController.create);
router.put('/:id', requirePermission('farmers'), validateBody(updateFarmerSchema), farmersController.update);
router.delete('/:id', requirePermission('farmers'), farmersController.delete);

export default router;
