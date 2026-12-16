import { Request, Response } from 'express';
import { z } from 'zod';
import { purchaseService } from '../services/purchase.service.js';
import { BatchConflictError } from '../services/inventory.service.js';
import { AuthenticatedRequest } from '../types/index.js';

const muttaiWeightInputSchema = z.union([
  z.number().positive('Each muttai gross weight must be greater than zero'),
  z.object({
    muttaiNo: z.number().int().positive().optional(),
    muttaiType: z.enum(['RAASI', 'KURUSU']).optional(),
    grossWeightKg: z.number().positive('Each muttai gross weight must be greater than zero').optional(),
    weightKg: z.number().positive('Each muttai weight must be greater than zero').optional(),
  }).refine(
    (obj) => (obj.grossWeightKg ?? obj.weightKg ?? 0) > 0,
    'Each muttai gross weight must be greater than zero'
  ),
]);

export const createPurchaseSchema = z.object({
  farmerId: z.string().min(1, 'Farmer is required'),
  batchId: z.string().optional(),
  purchaseDate: z.string().min(1, 'Purchase date is required'),
  muttaiWeights: z
    .array(muttaiWeightInputSchema)
    .min(1, 'At least one muttai weight entry is required'),
  clothWeightPerMuttai: z
    .number()
    .nonnegative('Cloth weight per muttai cannot be negative')
    .optional(),
  tobaccoQuantity: z.number().positive('Quantity must be greater than zero').optional(),
  quantityUnit: z.string().optional(),
  ratePerUnit: z.number().nonnegative('Rate per unit cannot be negative').optional(),
  raasiRatePerUnit: z.number().nonnegative('Raasi rate cannot be negative').optional(),
  kurusuRatePerUnit: z.number().nonnegative('Kurusu rate cannot be negative').optional(),
  transportCost: z.number().nonnegative().optional(),
  truckRent: z.number().nonnegative().optional(),
  labourCost: z.number().nonnegative().optional(),
  otherExpenses: z.number().nonnegative().optional(),
  amountPaid: z.number().nonnegative().optional(),
  paymentStatus: z.enum(['PAID', 'PARTIAL', 'PENDING']).optional(),
  warehouseLocation: z.string().optional(),
  notes: z.string().optional(),
});

export const updatePurchaseSchema = z.object({
  farmerId: z.string().min(1).optional(),
  batchId: z.string().optional(),
  purchaseDate: z.string().min(1).optional(),
  muttaiWeights: z
    .array(muttaiWeightInputSchema)
    .min(1, 'At least one muttai weight entry is required')
    .optional(),
  clothWeightPerMuttai: z
    .number()
    .nonnegative('Cloth weight per muttai cannot be negative')
    .optional(),
  tobaccoQuantity: z.number().positive('Quantity must be greater than zero').optional(),
  quantityUnit: z.string().optional(),
  ratePerUnit: z.number().nonnegative('Rate per unit cannot be negative').optional(),
  raasiRatePerUnit: z.number().nonnegative('Raasi rate cannot be negative').optional(),
  kurusuRatePerUnit: z.number().nonnegative('Kurusu rate cannot be negative').optional(),
  transportCost: z.number().nonnegative().optional(),
  truckRent: z.number().nonnegative().optional(),
  labourCost: z.number().nonnegative().optional(),
  otherExpenses: z.number().nonnegative().optional(),
  amountPaid: z.number().nonnegative().optional(),
  remainingPayment: z.number().nonnegative().optional(),
  paymentStatus: z.enum(['PAID', 'PARTIAL', 'PENDING']).optional(),
  warehouseLocation: z.string().optional(),
  notes: z.string().optional(),
});

export class PurchasesController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const purchases = await purchaseService.getAll(req.query as any);
      res.status(200).json({ success: true, data: purchases });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const purchase = await purchaseService.getById(String(req.params.id));
      if (!purchase) {
        res.status(404).json({ success: false, message: 'Purchase record not found' });
        return;
      }
      res.status(200).json({ success: true, data: purchase });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const purchase = await purchaseService.create(req.body);
      res.status(201).json({
        success: true,
        message: 'Tobacco purchase recorded and warehouse batch generated',
        data: purchase,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const purchase = await purchaseService.update(String(req.params.id), req.body);
      res.status(200).json({ success: true, message: 'Purchase details updated', data: purchase });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async archive(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const archived = await purchaseService.archive(String(req.params.id), {
        reason: req.body?.reason,
        recordedBy: req.user?.name || 'Admin',
      });
      res.status(200).json({
        success: true,
        message: 'Purchase and linked inventory batch archived. Processing history and financial records preserved.',
        data: archived,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const force = String(req.query.force) === 'true';
      await purchaseService.delete(String(req.params.id), { force });
      res.status(200).json({ success: true, message: 'Purchase record deleted successfully' });
    } catch (error: any) {
      const status = error instanceof BatchConflictError ? 409 : 400;
      res.status(status).json({ success: false, message: error.message });
    }
  }
}

export const purchasesController = new PurchasesController();
