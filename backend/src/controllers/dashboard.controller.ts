import { Response } from 'express';
import { dashboardService } from '../services/dashboard.service.js';
import { AuthenticatedRequest } from '../types/index.js';

export class DashboardController {
  async getSummary(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const summary = await dashboardService.getMetrics();
      res.status(200).json({ success: true, data: summary });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getCharts(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const charts = await dashboardService.getCharts();
      res.status(200).json({ success: true, data: charts });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getRecentActivity(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const activity = await dashboardService.getRecentActivity();
      res.status(200).json({ success: true, data: activity });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const dashboardController = new DashboardController();
