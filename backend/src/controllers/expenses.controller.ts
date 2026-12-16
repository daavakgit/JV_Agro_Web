import { Request, Response } from 'express';
import { z } from 'zod';
import { expenseService } from '../services/expense.service.js';

export const createExpenseSchema = z.object({
  expenseDate: z.string().min(1, 'Expense date is required'),
  category: z.string().min(1, 'Category is required'),
  amount: z.number().positive('Amount must be greater than zero'),
  description: z.string().min(1, 'Description is required'),
  batchId: z.string().optional(),
  relatedBatchNumber: z.string().optional(),
  paymentMethod: z.string().optional(),
  notes: z.string().optional(),
});

export const updateExpenseSchema = z.object({
  category: z.string().min(1).optional(),
  amount: z.number().positive().optional(),
  description: z.string().min(1).optional(),
  paymentMethod: z.string().optional(),
  notes: z.string().optional(),
});

export const bulkDeleteExpensesSchema = z.object({
  ids: z.array(z.string().min(1)).min(1, 'At least one expense ID is required'),
});

export class ExpensesController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const expenses = await expenseService.getAll(req.query as any);
      res.status(200).json({ success: true, data: expenses });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getCategoryBreakdown(req: Request, res: Response): Promise<void> {
    try {
      const breakdown = await expenseService.getCategoryBreakdown(req.query as any);
      res.status(200).json({ success: true, data: breakdown });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const expense = await expenseService.getById(String(req.params.id));
      if (!expense) {
        res.status(404).json({ success: false, message: 'Expense record not found' });
        return;
      }
      res.status(200).json({ success: true, data: expense });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const expense = await expenseService.create(req.body);
      res.status(201).json({ success: true, message: 'Expense logged successfully', data: expense });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const expense = await expenseService.update(String(req.params.id), req.body);
      res.status(200).json({ success: true, message: 'Expense updated', data: expense });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      await expenseService.delete(String(req.params.id));
      res.status(200).json({ success: true, message: 'Expense removed' });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async bulkDelete(req: Request, res: Response): Promise<void> {
    try {
      const { deletedCount } = await expenseService.deleteMany(req.body.ids);
      res.status(200).json({
        success: true,
        message: `${deletedCount} expense record(s) deleted`,
        data: { deletedCount },
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const expensesController = new ExpensesController();
