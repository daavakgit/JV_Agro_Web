import { Router } from 'express';
import {
  expensesController,
  createExpenseSchema,
  updateExpenseSchema,
  bulkDeleteExpensesSchema,
} from '../controllers/expenses.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/', requirePermission('expenses'), expensesController.getAll);
router.get('/category-breakdown', requirePermission('expenses'), expensesController.getCategoryBreakdown);
router.post('/bulk-delete', requirePermission('expenses'), validateBody(bulkDeleteExpensesSchema), expensesController.bulkDelete);
router.get('/:id', requirePermission('expenses'), expensesController.getById);
router.post('/', requirePermission('expenses'), validateBody(createExpenseSchema), expensesController.create);
router.put('/:id', requirePermission('expenses'), validateBody(updateExpenseSchema), expensesController.update);
router.delete('/:id', requirePermission('expenses'), expensesController.delete);

export default router;
