import { Response } from 'express';
import { AuthenticatedRequest } from '../types/index.js';
import { workerPortalService } from '../services/workerPortal.service.js';
import { authController } from './auth.controller.js';

export class WorkerPortalController {
  async getDashboard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const workerId = req.user!.workerId!;
      const data = await workerPortalService.getDashboard(workerId);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getWorkLogs(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const workerId = req.user!.workerId!;
      const data = await workerPortalService.getMyWorkLogs(workerId, req.query as any);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getSalaries(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const workerId = req.user!.workerId!;
      const data = await workerPortalService.getMySalaries(workerId);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getSalaryReceipt(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const workerId = req.user!.workerId!;
      const data = await workerPortalService.getMySalaryReceipt(
        workerId,
        String(req.params.salaryId)
      );
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      const isForbidden = String(error.message || '').startsWith('ACCESS_DENIED');
      res.status(isForbidden ? 403 : 404).json({
        success: false,
        message: error.message.replace(/^ACCESS_DENIED:\s*/, ''),
      });
    }
  }

  async getAdvances(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const workerId = req.user!.workerId!;
      const data = await workerPortalService.getMyAdvances(workerId);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
    return authController.changePassword(req, res);
  }
}

export const workerPortalController = new WorkerPortalController();

