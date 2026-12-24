import { Response } from 'express';
import { dashboardService } from '../services/dashboard.service.js';
import { AuthenticatedRequest } from '../types/index.js';

export class DashboardController {
  async getSummary(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const batchId = req.query.batchId ? String(req.query.batchId) : undefined;
      const summary = await dashboardService.getMetrics(batchId);
      res.status(200).json({ success: true, data: summary });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getCharts(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const batchId = req.query.batchId ? String(req.query.batchId) : undefined;
      const charts = await dashboardService.getCharts(batchId);
      res.status(200).json({ success: true, data: charts });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getRecentActivity(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const batchId = req.query.batchId ? String(req.query.batchId) : undefined;
      const activity = await dashboardService.getRecentActivity(batchId);
      res.status(200).json({ success: true, data: activity });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const dashboardController = new DashboardController();
