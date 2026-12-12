import { Router } from 'express';
import { dashboardController } from '../controllers/dashboard.controller.js';
import { authenticateJwt, requireStaffOrAdmin } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);
router.use(requireStaffOrAdmin);
router.get('/summary', dashboardController.getSummary);
router.get('/charts', dashboardController.getCharts);
router.get('/recent', dashboardController.getRecentActivity);

export default router;
