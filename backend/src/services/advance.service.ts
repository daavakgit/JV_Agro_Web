import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import { workerService } from './worker.service.js';

export class AdvanceService {
  async getAll(query?: {
    workerId?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
  }) {
    if (dbManager.isUsingPrisma()) {
      const where: any = {};
      if (query?.workerId) where.workerId = query.workerId;
      if (query?.status) where.status = query.status;
      if (query?.startDate || query?.endDate) {
        where.date = {};
        if (query.startDate) where.date.gte = new Date(query.startDate);
        if (query.endDate) where.date.lte = new Date(query.endDate);
      }

      return prisma.workerAdvance.findMany({
        where,
        include: { worker: true },
        orderBy: { date: 'desc' },
      });
    }

    const store = dbManager.getRawStore();
    let list = [...store.workerAdvances];

    if (query?.workerId) {
      list = list.filter((a) => a.workerId === query.workerId);
    }
    if (query?.status) {
      list = list.filter((a) => a.status === query.status);
    }
    if (query?.startDate) {
      const start = new Date(query.startDate).getTime();
      list = list.filter((a) => new Date(a.date).getTime() >= start);
    }
    if (query?.endDate) {
      const end = new Date(query.endDate).getTime();
      list = list.filter((a) => new Date(a.date).getTime() <= end);
    }

    return list
      .map((a) => {
        const worker = store.workers.find((w) => w.id === a.workerId);
        return { ...a, worker };
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  async create(data: {
    workerId: string;
    amount: number;
    date: string;
    paymentMethod?: string;
    reason?: string;
    notes?: string;
  }) {
    const amount = Number(data.amount);
    if (isNaN(amount) || amount <= 0) {
      throw new Error('Advance amount must be a positive number');
    }

    const worker = await workerService.getById(data.workerId);
    if (!worker) throw new Error('Worker not found');

    const count = dbManager.isUsingPrisma()
      ? await prisma.workerAdvance.count()
      : dbManager.getRawStore().workerAdvances.length;
    const advanceNumber = `ADV-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    if (dbManager.isUsingPrisma()) {
      const advance = await prisma.workerAdvance.create({
        data: {
          advanceNumber,
          workerId: data.workerId,
          workerName: worker.name,
          date: new Date(data.date),
          amount,
          paymentMethod: data.paymentMethod || 'CASH',
          status: 'PENDING_DEDUCTION',
          remainingAmount: amount,
          reason: data.reason || null,
          notes: data.notes || null,
        },
      });

      // Increase worker outstanding advance balance
      await prisma.worker.update({
        where: { id: data.workerId },
        data: {
          outstandingAdvance: { increment: amount },
        },
      });

      return advance;
    }

    const store = dbManager.getRawStore();
    const advId = dbManager.generateId();
    const newAdvance = {
      id: advId,
      advanceNumber,
      workerId: data.workerId,
      workerName: worker.name,
      date: data.date,
      amount,
      paymentMethod: data.paymentMethod || 'CASH',
      status: 'PENDING_DEDUCTION',
      remainingAmount: amount,
      reason: data.reason || '',
      notes: data.notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.workerAdvances.push(newAdvance);

    // Update worker advance
    const wIdx = store.workers.findIndex((w) => w.id === data.workerId);
    if (wIdx !== -1) {
      store.workers[wIdx].outstandingAdvance =
        (Number(store.workers[wIdx].outstandingAdvance) || 0) + amount;
      store.workers[wIdx].updatedAt = new Date().toISOString();
    }

    dbManager.persist();
    return newAdvance;
  }
}

export const advanceService = new AdvanceService();
