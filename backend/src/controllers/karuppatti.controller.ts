import { Request, Response } from 'express';
import { z } from 'zod';
import { karuppattiService } from '../services/karuppatti.service.js';

export const createKaruppattiSchema = z.object({
  purchaseDate: z.string().min(1, 'Purchase date is required'),
  supplierName: z.string().min(1, 'Supplier name is required'),
  supplierPhone: z.string().optional(),
  numberOfMuttai: z.number().int().positive('Number of Muttai must be greater than zero'),
  ratePerMuttai: z.number().positive('Rate per Muttai must be greater than zero'),
  quantity: z.number().nonnegative().optional(),
  amountPaid: z.number().nonnegative().optional(),
  paymentStatus: z.enum(['PAID', 'PARTIAL', 'PENDING']).optional(),
  notes: z.string().optional(),
});

export const updateKaruppattiSchema = z.object({
  supplierName: z.string().min(1).optional(),
  supplierPhone: z.string().optional(),
  amountPaid: z.number().nonnegative().optional(),
  paymentStatus: z.enum(['PAID', 'PARTIAL', 'PENDING']).optional(),
  notes: z.string().optional(),
});

export class KaruppattiController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const records = await karuppattiService.getAll(req.query as any);
      res.status(200).json({ success: true, data: records });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const record = await karuppattiService.getById(String(req.params.id));
      if (!record) {
        res.status(404).json({ success: false, message: 'Karuppatti record not found' });
        return;
      }
      res.status(200).json({ success: true, data: record });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const record = await karuppattiService.create(req.body);
      res.status(201).json({
        success: true,
        message: 'Karuppatti procurement recorded successfully',
        data: record,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const record = await karuppattiService.update(String(req.params.id), req.body);
      res.status(200).json({ success: true, message: 'Karuppatti record updated', data: record });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      await karuppattiService.delete(String(req.params.id));
      res.status(200).json({ success: true, message: 'Karuppatti record removed' });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const karuppattiController = new KaruppattiController();
