import { Request, Response } from 'express';
import { z } from 'zod';
import { salaryService, ConflictError } from '../services/salary.service.js';

export const previewSalarySchema = z.object({
  workerId: z.string().min(1, 'Worker is required'),
  weekStartDate: z.string().min(1, 'Week start date is required'),
  weekEndDate: z.string().min(1, 'Week end date is required'),
  customWork: z.number().nonnegative().optional(),
  customGross: z.number().nonnegative().optional(),
  customNewAdvance: z.number().nonnegative().optional(),
  customAdvanceRecovery: z.number().nonnegative().optional(),
});

export const generateSalarySchema = z.object({
  workerId: z.string().min(1, 'Worker is required'),
  weekStartDate: z.string().min(1, 'Week start date is required'),
  weekEndDate: z.string().min(1, 'Week end date is required'),
  totalWork: z.number().nonnegative('Total work units cannot be negative').optional(),
  grossSalary: z.number().nonnegative().optional(),
  newAdvance: z.number().nonnegative().optional(),
  advanceRecovery: z.number().nonnegative('Advance recovery cannot be negative').optional(),
  advanceDeduction: z.number().nonnegative().optional(),
  amountPaid: z.number().nonnegative().optional(),
  paymentMethod: z.string().optional(),
  paymentStatus: z.enum(['PAID', 'PARTIAL', 'PENDING']).optional(),
  notes: z.string().optional(),
  workLogIds: z.array(z.string()).optional(),
});

export const paySalarySchema = z.object({
  amountPaid: z.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.string().optional(),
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

  async getConfigAndAudit(_req: Request, res: Response): Promise<void> {
    try {
      const payload = await salaryService.getPayrollConfigAndAudit();
      res.status(200).json({ success: true, data: payload });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getConsolidated(_req: Request, res: Response): Promise<void> {
    try {
      const data = await salaryService.getConsolidatedUnsettledSalaries();
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getPayrollSheet(req: Request, res: Response): Promise<void> {
    try {
      const weekStartDate = String(req.query.weekStartDate || '');
      const weekEndDate = String(req.query.weekEndDate || '');
      if (!weekStartDate || !weekEndDate) {
        res.status(400).json({
          success: false,
          message: 'weekStartDate and weekEndDate query parameters are required',
        });
        return;
      }
      const sheet = await salaryService.getWeeklyPayrollSheet(weekStartDate, weekEndDate);
      res.status(200).json({ success: true, data: sheet });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async getPaymentHistory(req: Request, res: Response): Promise<void> {
    try {
      const data = await salaryService.getPaymentHistory(req.query as any);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async getWorkerSalaryDetails(req: Request, res: Response): Promise<void> {
    try {
      const workerId = String(req.query.workerId || '');
      const weekStartDate = String(req.query.weekStartDate || '');
      const weekEndDate = String(req.query.weekEndDate || '');
      if (!workerId || !weekStartDate || !weekEndDate) {
        res.status(400).json({
          success: false,
          message: 'workerId, weekStartDate, and weekEndDate query parameters are required',
        });
        return;
      }
      const details = await salaryService.getWorkerSalaryDetails(
        workerId,
        weekStartDate,
        weekEndDate
      );
      res.status(200).json({ success: true, data: details });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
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
      const {
        workerId,
        weekStartDate,
        weekEndDate,
        customWork,
        customGross,
        customNewAdvance,
        customAdvanceRecovery,
      } = req.body;
      const preview = await salaryService.previewCalculation(
        workerId,
        weekStartDate,
        weekEndDate,
        customWork,
        customGross,
        customNewAdvance,
        customAdvanceRecovery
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
        message: 'Weekly salary statement generated, work logs locked, and advance adjusted',
        data: salary,
      });
    } catch (error: any) {
      const status = error instanceof ConflictError ? 409 : 400;
      res.status(status).json({ success: false, message: error.message });
    }
  }

  async markPaid(req: Request, res: Response): Promise<void> {
    try {
      const { amountPaid, notes, paymentMethod } = req.body;
      const updated = await salaryService.markPaid(
        String(req.params.id),
        amountPaid,
        notes,
        paymentMethod
      );
      res.status(200).json({ success: true, message: 'Salary payment recorded', data: updated });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const salariesController = new SalariesController();
