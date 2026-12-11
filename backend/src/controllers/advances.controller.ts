import { Request, Response } from 'express';
import { z } from 'zod';
import { advanceService } from '../services/advance.service.js';

export const createAdvanceSchema = z.object({
  workerId: z.string().min(1, 'Worker is required'),
  amount: z.number().positive('Advance amount must be greater than zero'),
  date: z.string().min(1, 'Date is required'),
  paymentMethod: z.string().optional(),
  reason: z.string().optional(),
  notes: z.string().optional(),
});

export class AdvancesController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const advances = await advanceService.getAll(req.query as any);
      res.status(200).json({ success: true, data: advances });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getWorkerLedger(req: Request, res: Response): Promise<void> {
    try {
      const ledger = await advanceService.getWorkerLedger(String(req.params.workerId));
      res.status(200).json({ success: true, data: ledger });
    } catch (error: any) {
      res.status(404).json({ success: false, message: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const advance = await advanceService.create(req.body);
      res.status(201).json({
        success: true,
        message: 'Worker advance disbursed and balance updated',
        data: advance,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const advancesController = new AdvancesController();
