import { Router } from 'express';
import {
  karuppattiController,
  createKaruppattiSchema,
  updateKaruppattiSchema,
} from '../controllers/karuppatti.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', requirePermission('karuppatti'), karuppattiController.getAll);
router.get('/:id', requirePermission('karuppatti'), karuppattiController.getById);
router.post('/', requirePermission('karuppatti'), validateBody(createKaruppattiSchema), karuppattiController.create);
router.put('/:id', requirePermission('karuppatti'), validateBody(updateKaruppattiSchema), karuppattiController.update);
router.delete('/:id', requirePermission('karuppatti'), karuppattiController.delete);

export default router;
