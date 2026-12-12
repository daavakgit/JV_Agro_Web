import { Router } from 'express';
import {
  processingController,
  createProcessingSchema,
  createProcessingBatchSchema,
  recordBatchStageSchema,
  completeProcessingBatchSchema,
  createStageWorkerSchema,
  updateStageWorkerSchema,
} from '../controllers/processing.controller.js';
import { validateBody } from '../middleware/validate.js';
import { authenticateJwt, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticateJwt);

// Stage-wise Worker Salary Processing (Primary workflow - no batch calculations)
router.get('/stage-workers', requirePermission('processing'), processingController.getStageWorkers);
router.post('/stage-workers', requirePermission('processing'), validateBody(createStageWorkerSchema), processingController.createStageWorker);
router.put('/stage-workers/:id', requirePermission('processing'), validateBody(updateStageWorkerSchema), processingController.updateStageWorker);
router.delete('/stage-workers/:id', requirePermission('processing'), processingController.deleteStageWorker);

// Processing Batches (Preserved for historical/API compatibility)
router.get('/batches', requirePermission('processing'), processingController.getAllBatches);
router.get('/batches/available-sources', requirePermission('processing'), processingController.getAvailableSourceBatches);
router.get('/batches/:id', requirePermission('processing'), processingController.getBatchById);
router.post('/batches', requirePermission('processing'), validateBody(createProcessingBatchSchema), processingController.createBatch);
router.post('/batches/:id/stages', requirePermission('processing'), validateBody(recordBatchStageSchema), processingController.recordBatchStage);
router.post('/batches/:id/complete', requirePermission('processing'), validateBody(completeProcessingBatchSchema), processingController.completeBatch);

// Stage summary & records
router.get('/', requirePermission('processing'), processingController.getAll);
router.get('/stages-summary', requirePermission('processing'), processingController.getStagesSummary);
router.get('/:id', requirePermission('processing'), processingController.getById);
router.post('/', requirePermission('processing'), validateBody(createProcessingSchema), processingController.create);

export default router;
