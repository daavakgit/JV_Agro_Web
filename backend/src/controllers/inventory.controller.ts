import { Request, Response } from 'express';
import { z } from 'zod';
import { BatchConflictError, inventoryService } from '../services/inventory.service.js';
import { AuthenticatedRequest } from '../types/index.js';

export const createBatchSchema = z.object({
  batchName: z.string().max(100).optional(),
  warehouseLocation: z.string().max(100).optional(),
  purchaseDate: z.string().optional(),
  notes: z.string().max(500).optional(),
});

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

  async getSummary(req: Request, res: Response): Promise<void> {
    try {
      const batchId = req.query.batchId ? String(req.query.batchId) : undefined;
      const summary = await inventoryService.getInventorySummary(batchId);
      res.status(200).json({ success: true, data: summary });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const batch = await inventoryService.create({
        ...req.body,
        recordedBy: req.user?.name || 'Admin',
      });
      res.status(201).json({
        success: true,
        message: `New batch ${batch.batchNumber} created`,
        data: batch,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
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

  async archive(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const archived = await inventoryService.archive(String(req.params.id), {
        reason: req.body?.reason,
        recordedBy: req.user?.name || 'Admin',
      });
      res.status(200).json({
        success: true,
        message: 'Batch archived safely. All processing history and financial records preserved.',
        data: archived,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async completeBatch(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const completed = await inventoryService.completeBatch(String(req.params.id), {
        completionNotes: req.body?.completionNotes,
        recordedBy: req.user?.name || 'Admin',
      });
      res.status(200).json({
        success: true,
        message: `Batch ${completed.batchNumber} marked as Complete.`,
        data: completed,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const force = String(req.query.force) === 'true';
      await inventoryService.delete(String(req.params.id), { force });
      res.status(200).json({ success: true, message: 'Batch deleted successfully' });
    } catch (error: any) {
      const status = error instanceof BatchConflictError ? 409 : 400;
      res.status(status).json({ success: false, message: error.message });
    }
  }
}

export const inventoryController = new InventoryController();
