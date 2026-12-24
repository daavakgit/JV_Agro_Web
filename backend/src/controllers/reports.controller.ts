import { Request, Response } from 'express';
import { reportService } from '../services/report.service.js';
import { processingService } from '../services/processing.service.js';
import { karuppattiService } from '../services/karuppatti.service.js';

export class ReportsController {
  async getProfitAndLoss(req: Request, res: Response): Promise<void> {
    try {
      const pnl = await reportService.getProfitAndLoss(req.query as any);
      res.status(200).json({ success: true, data: pnl });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getInventory(req: Request, res: Response): Promise<void> {
    try {
      const batchId = req.query.batchId ? String(req.query.batchId) : undefined;
      const inventoryReport = await reportService.getInventoryReport(batchId);
      res.status(200).json({ success: true, data: inventoryReport });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getPurchases(req: Request, res: Response): Promise<void> {
    try {
      const report = await reportService.getPurchaseReport(req.query as any);
      res.status(200).json({ success: true, data: report });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getSales(req: Request, res: Response): Promise<void> {
    try {
      const report = await reportService.getSalesReport(req.query as any);
      res.status(200).json({ success: true, data: report });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getSalaries(req: Request, res: Response): Promise<void> {
    try {
      const report = await reportService.getWorkerSalaryReport(req.query as any);
      res.status(200).json({ success: true, data: report });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getProcessing(req: Request, res: Response): Promise<void> {
    try {
      const batchId = req.query.batchId ? String(req.query.batchId) : undefined;
      const summary = await processingService.getStageExpensesSummary(batchId);
      const records = await processingService.getAll(req.query as any);
      res.status(200).json({ success: true, data: { stageSummary: summary, records } });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getKaruppatti(req: Request, res: Response): Promise<void> {
    try {
      const batchId = req.query.batchId ? String(req.query.batchId).trim() : '';
      if (batchId) {
        res.status(200).json({
          success: true,
          data: {
            totalAmount: 0,
            totalMuttai: 0,
            recordsCount: 0,
            records: [],
          },
        });
        return;
      }
      const records = await karuppattiService.getAll(req.query as any);
      const totalAmount = records.reduce((sum, r) => sum + (Number(r.totalAmount) || 0), 0);
      const totalMuttai = records.reduce((sum, r) => sum + (Number(r.numberOfMuttai) || 0), 0);
      res.status(200).json({
        success: true,
        data: {
          totalAmount,
          totalMuttai,
          recordsCount: records.length,
          records,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getBatches(req: Request, res: Response): Promise<void> {
    try {
      const batchId = req.query.batchId ? String(req.query.batchId) : undefined;
      const report = await reportService.getBatchReport(batchId);
      res.status(200).json({ success: true, data: report });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const reportsController = new ReportsController();
