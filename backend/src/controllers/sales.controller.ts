import { Request, Response } from 'express';
import { z } from 'zod';
import { saleService } from '../services/sale.service.js';

export const createSaleSchema = z
  .object({
    batchId: z.string().optional(),
    saleDate: z.string().min(1, 'Sale date is required'),
    customerName: z.string().min(1, 'Buyer / Customer name is required'),
    customerPhone: z.string().optional(),
    customerAddress: z.string().optional(),
    clothWeightPerMuttai: z
      .number()
      .nonnegative('Cloth weight per muttai cannot be negative')
      .optional(),
    muttaiWeights: z
      .array(
        z.union([
          z.number().nonnegative('Muttai weight cannot be negative'),
          z
            .object({
              weightKg: z.number().nonnegative('Muttai weight cannot be negative').optional(),
              grossWeightKg: z.number().nonnegative('Muttai gross weight cannot be negative').optional(),
            })
            .refine(
              (v) => typeof v.grossWeightKg === 'number' || typeof v.weightKg === 'number',
              { message: 'Each muttai must include a gross weight' }
            ),
        ])
      )
      .optional(),
    quantitySold: z.number().positive('Quantity sold must be greater than zero').optional(),
    ratePerUnit: z.number().positive('Price per KG must be greater than zero'),
    amountPaid: z.number().nonnegative().optional(),
    amountReceived: z.number().nonnegative().optional(),
    paymentStatus: z.enum(['PAID', 'PARTIAL', 'PENDING']).optional(),
    paymentMethod: z.string().optional(),
    notes: z.string().optional(),
  })
  .refine(
    (val) =>
      (Array.isArray(val.muttaiWeights) && val.muttaiWeights.length > 0) ||
      (typeof val.quantitySold === 'number' && val.quantitySold > 0),
    { message: 'Add at least one muttai weight or total quantity sold' }
  );

export const recordSalePaymentSchema = z.object({
  amount: z.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.string().optional(),
  notes: z.string().optional(),
});

export class SalesController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const sales = await saleService.getAll(req.query as any);
      res.status(200).json({ success: true, data: sales });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const sale = await saleService.getById(String(req.params.id));
      if (!sale) {
        res.status(404).json({ success: false, message: 'Sale invoice not found' });
        return;
      }
      res.status(200).json({ success: true, data: sale });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const sale = await saleService.create(req.body);
      res.status(201).json({
        success: true,
        message: 'Sale finalized, inventory batch stock adjusted, and invoice generated',
        data: sale,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async recordPayment(req: Request, res: Response): Promise<void> {
    try {
      const sale = await saleService.recordPayment(String(req.params.id), req.body);
      res.status(200).json({
        success: true,
        message: 'Customer payment recorded and invoice balance updated',
        data: sale,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      await saleService.delete(String(req.params.id));
      res.status(200).json({
        success: true,
        message: 'Sale cancelled and inventory quantity restored',
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const salesController = new SalesController();
