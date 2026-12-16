import { Request, Response } from 'express';
import { z } from 'zod';
import { processingService } from '../services/processing.service.js';
import { AuthenticatedRequest } from '../types/index.js';

export const createProcessingBatchSchema = z.object({
  items: z
    .array(
      z.object({
        sourceBatchId: z.string().min(1, 'Source batch ID is required'),
        allocatedQuantity: z
          .number()
          .positive('Allocated quantity must be greater than zero'),
      })
    )
    .min(1, 'Select at least one inventory batch'),
  warehouseLocation: z.string().optional(),
  notes: z.string().optional(),
});

export const recordBatchStageSchema = z.object({
  processingStage: z.string().min(1, 'Processing stage is required'),
  processingDate: z.string().min(1, 'Processing date is required'),
  quantity: z.number().positive('Quantity must be greater than zero'),
  maleWorkers: z.number().int().nonnegative().optional(),
  femaleWorkers: z.number().int().nonnegative().optional(),
  labourRate: z.number().nonnegative().optional(),
  totalLabourCost: z.number().nonnegative().optional(),
  otherExpenses: z.number().nonnegative().optional(),
  notes: z.string().optional(),
});

export const completeProcessingBatchSchema = z.object({
  finalProcessedQuantity: z
    .number()
    .positive('Final processed quantity must be greater than zero'),
  warehouseLocation: z.string().optional(),
  notes: z.string().optional(),
});

export const createStageWorkerSchema = z.object({
  processingStage: z.string().min(1, 'Processing stage is required'),
  processingDate: z.string().min(1, 'Processing date is required'),
  workerId: z.string().min(1, 'Worker is required'),
  unitsCount: z.number().positive('Quantity / Units must be greater than zero'),
  rateApplied: z.number().nonnegative().optional(),
  totalSalary: z.number().nonnegative().optional(),
  batchId: z.string().optional(),
  notes: z.string().optional(),
});

export const updateStageWorkerSchema = z.object({
  processingStage: z.string().min(1).optional(),
  processingDate: z.string().min(1).optional(),
  unitsCount: z.number().positive().optional(),
  rateApplied: z.number().nonnegative().optional(),
  totalSalary: z.number().nonnegative().optional(),
  batchId: z.string().optional(),
  notes: z.string().optional(),
});

export const createProcessingSchema = z.object({
  batchId: z.string().min(1, 'Batch is required'),
  processingStage: z.string().min(1, 'Processing stage is required'),
  processingDate: z.string().min(1, 'Processing date is required'),
  quantity: z.number().positive('Quantity must be greater than zero'),
  maleWorkers: z.number().int().nonnegative().optional(),
  femaleWorkers: z.number().int().nonnegative().optional(),
  labourRate: z.number().nonnegative().optional(),
  otherExpenses: z.number().nonnegative().optional(),
  notes: z.string().optional(),
  updateBatchStatus: z.boolean().optional(),
});

export class ProcessingController {
  // Processing Batch Endpoints
  async getAvailableSourceBatches(_req: Request, res: Response): Promise<void> {
    try {
      const batches = await processingService.getAvailableSourceBatches();
      res.status(200).json({ success: true, data: batches });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getAllBatches(req: Request, res: Response): Promise<void> {
    try {
      const batches = await processingService.getAllBatches(req.query as any);
      res.status(200).json({ success: true, data: batches });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getBatchById(req: Request, res: Response): Promise<void> {
    try {
      const batch = await processingService.getBatchById(String(req.params.id));
      if (!batch) {
        res.status(404).json({ success: false, message: 'Processing Batch not found' });
        return;
      }
      res.status(200).json({ success: true, data: batch });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async createBatch(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const batch = await processingService.createProcessingBatch({
        ...req.body,
        recordedBy: req.user?.name || 'Admin',
      });
      res.status(201).json({
        success: true,
        message: `Processing Batch ${batch?.batchCode} created successfully`,
        data: batch,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async recordBatchStage(req: Request, res: Response): Promise<void> {
    try {
      const result = await processingService.recordBatchStage(
        String(req.params.id),
        req.body
      );
      res.status(201).json({
        success: true,
        message: `Stage "${req.body.processingStage}" recorded against ${result.processingBatch?.batchCode}`,
        data: result,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async completeBatch(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const result = await processingService.completeProcessingBatch(
        String(req.params.id),
        {
          ...req.body,
          recordedBy: req.user?.name || 'Admin',
        }
      );
      res.status(200).json({
        success: true,
        message: `Processing Batch ${result.processingBatch?.batchCode} completed and ${result.outputBatch?.currentQuantity} ${result.outputBatch?.quantityUnit} moved to Ready for Sale inventory`,
        data: result,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  // Stage Records & Summary Endpoints
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const records = await processingService.getAll(req.query as any);
      res.status(200).json({ success: true, data: records });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getStagesSummary(_req: Request, res: Response): Promise<void> {
    try {
      const summary = await processingService.getStageExpensesSummary();
      res.status(200).json({ success: true, data: summary });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const record = await processingService.getById(String(req.params.id));
      if (!record) {
        res.status(404).json({ success: false, message: 'Processing log entry not found' });
        return;
      }
      res.status(200).json({ success: true, data: record });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const record = await processingService.create(req.body);
      res.status(201).json({
        success: true,
        message: `Processing stage ${req.body.processingStage} logged successfully`,
        data: record,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  // Stage-Wise Worker Salary Endpoints (Batch-free)
  async getStageWorkers(req: Request, res: Response): Promise<void> {
    try {
      const data = await processingService.getStageWorkersOverview(req.query as any);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async createStageWorker(req: Request, res: Response): Promise<void> {
    try {
      const created = await processingService.createStageWorkerLog(req.body);
      res.status(201).json({
        success: true,
        message: `Worker salary recorded under stage "${req.body.processingStage}" and synced to Workforce & Salaries`,
        data: created,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async updateStageWorker(req: Request, res: Response): Promise<void> {
    try {
      const updated = await processingService.updateStageWorkerLog(String(req.params.id), req.body);
      res.status(200).json({
        success: true,
        message: 'Stage worker salary record updated successfully',
        data: updated,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async deleteStageWorker(req: Request, res: Response): Promise<void> {
    try {
      await processingService.deleteStageWorkerLog(String(req.params.id));
      res.status(200).json({
        success: true,
        message: 'Stage worker salary record deleted successfully',
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const processingController = new ProcessingController();
