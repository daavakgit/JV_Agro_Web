import { Request, Response } from 'express';
import { z } from 'zod';
import { inventoryService } from '../services/inventory.service.js';
import { AuthenticatedRequest } from '../types/index.js';

export const updateBatchStatusSchema = z.object({
  newStatus: z.string().min(1, 'Target processing status is required'),
  warehouseLocation: z.string().optional(),
  notes: z.string().optional(),
});

export const adjustStockSchema = z.object({
  newQuantity: z.number().nonnegative('Quantity cannot be negative'),
  reason: z.string().min(1, 'Reason for adjustment is mandatory'),
});

export class InventoryController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const batches = await inventoryService.getAll(req.query as any);
      res.status(200).json({ success: true, data: batches });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getSummary(_req: Request, res: Response): Promise<void> {
    try {
      const summary = await inventoryService.getInventorySummary();
      res.status(200).json({ success: true, data: summary });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const batch = await inventoryService.getById(String(req.params.id));
      if (!batch) {
        res.status(404).json({ success: false, message: 'Batch not found' });
        return;
      }
      res.status(200).json({ success: true, data: batch });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async updateStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const updated = await inventoryService.updateStatus(String(req.params.id), {
        ...req.body,
        recordedBy: req.user?.name || 'Staff',
      });
      res.status(200).json({
        success: true,
        message: `Batch status transitioned to ${req.body.newStatus}`,
        data: updated,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async adjustStock(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const updated = await inventoryService.adjustQuantity(String(req.params.id), {
        ...req.body,
        recordedBy: req.user?.name || 'Staff',
      });
      res.status(200).json({
        success: true,
        message: 'Batch stock quantity adjusted successfully',
        data: updated,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const inventoryController = new InventoryController();
