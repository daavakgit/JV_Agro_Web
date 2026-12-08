import { Request, Response } from 'express';
import { z } from 'zod';
import { farmerService } from '../services/farmer.service.js';

export const createFarmerSchema = z.object({
  name: z.string().min(1, 'Farmer name is required'),
  phone: z.string().min(5, 'Valid contact number is required'),
  village: z.string().min(1, 'Village is required'),
  address: z.string().optional(),
  notes: z.string().optional(),
  registrationDate: z.string().optional(),
});

export const updateFarmerSchema = z.object({
  name: z.string().min(1).optional(),
  phone: z.string().min(5).optional(),
  village: z.string().min(1).optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
});

export class FarmersController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const { search, village } = req.query as { search?: string; village?: string };
      const farmers = await farmerService.getAll({ search, village });
      res.status(200).json({ success: true, data: farmers });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const farmer = await farmerService.getById(String(req.params.id));
      if (!farmer) {
        res.status(404).json({ success: false, message: 'Farmer not found' });
        return;
      }
      res.status(200).json({ success: true, data: farmer });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const farmer = await farmerService.create(req.body);
      res.status(201).json({ success: true, message: 'Farmer registered successfully', data: farmer });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const farmer = await farmerService.update(String(req.params.id), req.body);
      res.status(200).json({ success: true, message: 'Farmer details updated', data: farmer });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      await farmerService.delete(String(req.params.id));
      res.status(200).json({ success: true, message: 'Farmer removed successfully' });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const farmersController = new FarmersController();
