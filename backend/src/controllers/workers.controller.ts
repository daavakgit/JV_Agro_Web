import { Request, Response } from 'express';
import { z } from 'zod';
import { workerService } from '../services/worker.service.js';

export const createWorkerSchema = z.object({
  name: z.string().min(1, 'Worker name is required'),
  phone: z.string().min(5, 'Valid contact number is required'),
  workerType: z.enum(['MALE', 'FEMALE', 'OTHER']),
  wageCalculationType: z.enum(['PUDI_COUNT', 'DAILY_WAGE', 'CUSTOM']).optional(),
  defaultRate: z.number().nonnegative().optional(),
  initialAdvance: z.number().nonnegative().optional(),
  joiningDate: z.string().optional(),
  notes: z.string().optional(),
});

export const updateWorkerSchema = z.object({
  name: z.string().min(1).optional(),
  phone: z.string().min(5).optional(),
  workerType: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  wageCalculationType: z.enum(['PUDI_COUNT', 'DAILY_WAGE', 'CUSTOM']).optional(),
  defaultRate: z.number().nonnegative().optional(),
  outstandingAdvance: z.number().nonnegative().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  notes: z.string().optional(),
});

export const logWorkSchema = z.object({
  date: z.string().min(1, 'Date is required'),
  workTypeId: z.string().optional(),
  workType: z.string().min(1, 'Work type is required'),
  unitsCount: z.number().positive('Units / days count must be greater than zero'),
  rateApplied: z.number().nonnegative().optional(),
  notes: z.string().optional(),
});

export class WorkersController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const workers = await workerService.getAll(req.query as any);
      res.status(200).json({ success: true, data: workers });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getSalarySummary(req: Request, res: Response): Promise<void> {
    try {
      const summary = await workerService.getSalarySummary(req.query as any);
      res.status(200).json({ success: true, data: summary });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const worker = await workerService.getById(String(req.params.id), req.query as any);
      if (!worker) {
        res.status(404).json({ success: false, message: 'Worker not found' });
        return;
      }
      res.status(200).json({ success: true, data: worker });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const worker = await workerService.create(req.body);
      res.status(201).json({ success: true, message: 'Worker enrolled successfully', data: worker });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const worker = await workerService.update(String(req.params.id), req.body);
      res.status(200).json({ success: true, message: 'Worker details updated', data: worker });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      await workerService.delete(String(req.params.id));
      res.status(200).json({ success: true, message: 'Worker record removed' });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async logWork(req: Request, res: Response): Promise<void> {
    try {
      const log = await workerService.logWork({
        workerId: String(req.params.id),
        ...req.body,
      });
      res.status(201).json({ success: true, message: 'Daily work logged successfully', data: log });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const workersController = new WorkersController();
