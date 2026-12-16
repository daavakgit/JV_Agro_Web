import { Router } from 'express';
import { reportsController } from '../controllers/reports.controller.js';
import { authenticateJwt, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.get('/profit-and-loss', requirePermission('reports'), reportsController.getProfitAndLoss);
router.get('/inventory', requirePermission('reports'), reportsController.getInventory);
router.get('/purchases', requirePermission('reports'), reportsController.getPurchases);
router.get('/sales', requirePermission('reports'), reportsController.getSales);
router.get('/salaries', requirePermission('reports'), reportsController.getSalaries);
router.get('/processing', requirePermission('reports'), reportsController.getProcessing);
router.get('/karuppatti', requirePermission('reports'), reportsController.getKaruppatti);
router.get('/batches', requirePermission('reports'), reportsController.getBatches);

export default router;
