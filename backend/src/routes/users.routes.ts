import { Router } from 'express';
import {
  usersController,
  createUserSchema,
  updateUserSchema,
} from '../controllers/users.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.use(requireAdmin); // Enforce admin-only access
router.get('/', usersController.getAll);
router.get('/:id', usersController.getById);
router.post('/', validateBody(createUserSchema), usersController.create);
router.put('/:id', validateBody(updateUserSchema), usersController.update);
router.delete('/:id', usersController.delete);

export default router;
