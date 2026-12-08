import { Request, Response } from 'express';
import { z } from 'zod';
import { salaryService } from '../services/salary.service.js';

export const previewSalarySchema = z.object({
  workerId: z.string().min(1, 'Worker is required'),
  weekStartDate: z.string().min(1, 'Week start date is required'),
  weekEndDate: z.string().min(1, 'Week end date is required'),
  customWork: z.number().nonnegative().optional(),
  customGross: z.number().nonnegative().optional(),
  customNewAdvance: z.number().nonnegative().optional(),
});

export const generateSalarySchema = z.object({
  workerId: z.string().min(1, 'Worker is required'),
  weekStartDate: z.string().min(1, 'Week start date is required'),
  weekEndDate: z.string().min(1, 'Week end date is required'),
  totalWork: z.number().nonnegative('Total work units cannot be negative'),
  grossSalary: z.number().nonnegative().optional(),
  newAdvance: z.number().nonnegative().optional(),
  amountPaid: z.number().nonnegative().optional(),
  paymentStatus: z.enum(['PAID', 'PARTIAL', 'PENDING']).optional(),
  notes: z.string().optional(),
});

export const paySalarySchema = z.object({
  amountPaid: z.number().positive('Payment amount must be greater than zero'),
  notes: z.string().optional(),
});

export class SalariesController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const salaries = await salaryService.getAll(req.query as any);
      res.status(200).json({ success: true, data: salaries });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const salary = await salaryService.getById(String(req.params.id));
      if (!salary) {
        res.status(404).json({ success: false, message: 'Salary statement not found' });
        return;
      }
      res.status(200).json({ success: true, data: salary });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async preview(req: Request, res: Response): Promise<void> {
    try {
      const { workerId, weekStartDate, weekEndDate, customWork, customGross, customNewAdvance } =
        req.body;
      const preview = await salaryService.previewCalculation(
        workerId,
        weekStartDate,
        weekEndDate,
        customWork,
        customGross,
        customNewAdvance
      );
      res.status(200).json({ success: true, data: preview });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async generate(req: Request, res: Response): Promise<void> {
    try {
      const salary = await salaryService.generateWeeklySalary(req.body);
      res.status(201).json({
        success: true,
        message: 'Weekly salary statement generated and advance adjusted',
        data: salary,
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async markPaid(req: Request, res: Response): Promise<void> {
    try {
      const { amountPaid, notes } = req.body;
      const updated = await salaryService.markPaid(String(req.params.id), amountPaid, notes);
      res.status(200).json({ success: true, message: 'Salary payment recorded', data: updated });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const salariesController = new SalariesController();
