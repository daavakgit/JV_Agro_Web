import { Request, Response } from 'express';
import { z } from 'zod';
import { userService } from '../services/user.service.js';

export const createUserSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  username: z.string().min(3, 'Username must be at least 3 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['ADMIN', 'STAFF']).default('STAFF'),
  permissions: z.array(z.string()).optional(),
});

export const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  role: z.enum(['ADMIN', 'STAFF']).optional(),
  permissions: z.array(z.string()).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  password: z.string().min(6).optional(),
});

export class UsersController {
  async getAll(_req: Request, res: Response): Promise<void> {
    try {
      const users = await userService.getAll();
      res.status(200).json({ success: true, data: users });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const user = await userService.findById(String(req.params.id));
      if (!user) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }
      const { passwordHash: _, ...safeUser } = user as any;
      res.status(200).json({ success: true, data: safeUser });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const existing = await userService.findByEmailOrUsername(req.body.email);
      if (existing) {
        res.status(400).json({ success: false, message: 'User with this email already exists' });
        return;
      }
      const existingUser = await userService.findByEmailOrUsername(req.body.username);
      if (existingUser) {
        res.status(400).json({ success: false, message: 'Username is already taken' });
        return;
      }

      const user = await userService.create(req.body);
      res.status(201).json({ success: true, message: 'User created successfully', data: user });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const updated = await userService.update(String(req.params.id), req.body);
      res.status(200).json({ success: true, message: 'User updated successfully', data: updated });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      await userService.delete(String(req.params.id));
      res.status(200).json({ success: true, message: 'User deleted successfully' });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}

export const usersController = new UsersController();
