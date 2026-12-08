import { Request, Response } from 'express';
import { z } from 'zod';
import { workTypeService } from '../services/workType.service.js';

export const rateCalculationTypeEnum = z.enum([
  'PER_MANI',
  'PER_DAY',
  'PER_COUNT',
  'CUSTOM',
]);

export const createWorkTypeSchema = z.object({
  name: z.string().trim().min(1, 'Work Type Name is required').max(100),
  description: z.string().trim().max(300).optional().nullable(),
  defaultRate: z.number().nonnegative('Default Rate cannot be negative').optional().nullable(),
  rateCalculationType: rateCalculationTypeEnum.default('CUSTOM'),
});

export const updateWorkTypeSchema = z.object({
  name: z.string().trim().min(1, 'Work Type Name is required').max(100).optional(),
  description: z.string().trim().max(300).optional().nullable(),
  defaultRate: z.number().nonnegative('Default Rate cannot be negative').optional().nullable(),
  rateCalculationType: rateCalculationTypeEnum.optional(),
  isActive: z.boolean().optional(),
});

export const toggleWorkTypeStatusSchema = z.object({
  isActive: z.boolean(),
});

export class WorkTypesController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const activeOnly = req.query.activeOnly === 'true';
      const workTypes = await workTypeService.getAll({ activeOnly });
      res.status(200).json({ success: true, data: workTypes });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const workType = await workTypeService.getById(String(req.params.id));
      if (!workType) {
        res.status(404).json({ success: false, message: 'Work Type not found' });
        return;
      }
      res.status(200).json({ success: true, data: workType });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const created = await workTypeService.create(req.body);
      res.status(201).json({
        success: true,
        message: `Work Type "${created.name}" added successfully`,
        data: created,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const updated = await workTypeService.update(String(req.params.id), req.body);
      res.status(200).json({
        success: true,
        message: 'Work Type updated successfully',
        data: updated,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async toggleStatus(req: Request, res: Response): Promise<void> {
    try {
      const updated = await workTypeService.setActiveStatus(
        String(req.params.id),
        req.body.isActive
      );
      res.status(200).json({
        success: true,
        message: `Work Type "${updated.name}" ${updated.isActive ? 'activated' : 'deactivated'}`,
        data: updated,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      await workTypeService.delete(String(req.params.id));
      res.status(200).json({
        success: true,
        message: 'Work Type deleted successfully',
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const workTypesController = new WorkTypesController();

