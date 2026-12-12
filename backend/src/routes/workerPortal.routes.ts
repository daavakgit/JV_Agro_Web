import { Router } from 'express';
import { workerPortalController } from '../controllers/workerPortal.controller.js';
import { changePasswordSchema } from '../controllers/auth.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requireWorkerRole } from '../middleware/auth.js';

const router = Router();

// Strictly authenticated WORKER role only — every handler scopes data to req.user.workerId
router.use(authenticateJwt);
router.use(requireWorkerRole);

router.get('/dashboard', workerPortalController.getDashboard);
router.get('/work-logs', workerPortalController.getWorkLogs);
router.get('/salaries', workerPortalController.getSalaries);
router.get('/salaries/:salaryId', workerPortalController.getSalaryReceipt);
router.get('/advances', workerPortalController.getAdvances);
router.post(
  '/change-password',
  validateBody(changePasswordSchema),
  workerPortalController.changePassword
);

export default router;

