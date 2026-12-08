import { Request, Response } from 'express';
import { z } from 'zod';
import { processingService } from '../services/processing.service.js';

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
}

export const processingController = new ProcessingController();
