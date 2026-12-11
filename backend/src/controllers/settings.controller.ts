import { Request, Response } from 'express';
import { z } from 'zod';
import { settingService } from '../services/setting.service.js';

export const updateSettingsSchema = z.object({
  businessName: z.string().min(1).optional(),
  tagline: z.string().optional(),
  address: z.string().optional(),
  contactNumber: z.string().optional(),
  email: z.string().email().optional(),
  currency: z.string().optional(),
  currencySymbol: z.string().optional(),
  dateFormat: z.string().optional(),
  defaultMalePudiRate: z.number().nonnegative().optional(),
  defaultFemaleDailyWage: z.number().nonnegative().optional(),
  payrollWeekStartDay: z
    .enum(['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'])
    .optional(),
  processingRates: z.record(z.string(), z.number()).optional(),
  expenseCategories: z.array(z.string()).optional(),
});

export class SettingsController {
  async get(_req: Request, res: Response): Promise<void> {
    try {
      const settings = await settingService.get();
      res.status(200).json({ success: true, data: settings });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const updated = await settingService.update(req.body);
      res.status(200).json({ success: true, message: 'Settings saved successfully', data: updated });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const settingsController = new SettingsController();
