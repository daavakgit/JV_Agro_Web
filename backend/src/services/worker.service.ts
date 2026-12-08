import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import { workTypeService } from './workType.service.js';

export class WorkerService {
  async getAll(query?: {
    workerType?: string;
    status?: string;
    search?: string;
  }) {
    if (dbManager.isUsingPrisma()) {
      const where: any = {};
      if (query?.workerType) where.workerType = query.workerType;
      if (query?.status) where.status = query.status;
      if (query?.search) {
        where.OR = [
          { name: { contains: query.search, mode: 'insensitive' } },
          { phone: { contains: query.search, mode: 'insensitive' } },
        ];
      }

      return prisma.worker.findMany({
        where,
        include: {
          workLogs: { orderBy: { date: 'desc' }, take: 10 },
          advances: { orderBy: { date: 'desc' }, take: 10 },
          weeklySalaries: { orderBy: { weekEndDate: 'desc' }, take: 10 },
        },
        orderBy: { name: 'asc' },
      });
    }

    const store = dbManager.getRawStore();
    let list = [...store.workers];

    if (query?.workerType) {
      list = list.filter((w) => w.workerType === query.workerType);
    }
    if (query?.status) {
      list = list.filter((w) => w.status === query.status);
    }
    if (query?.search) {
      const q = query.search.toLowerCase();
      list = list.filter(
        (w) => w.name.toLowerCase().includes(q) || w.phone.toLowerCase().includes(q)
      );
    }

    return list.map((w) => {
      const workLogs = store.workerWorkLogs
        .filter((l) => l.workerId === w.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 10);
      const advances = store.workerAdvances
        .filter((a) => a.workerId === w.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 10);
      const weeklySalaries = store.weeklySalaries
        .filter((s) => s.workerId === w.id)
        .sort((a, b) => new Date(b.weekEndDate).getTime() - new Date(a.weekEndDate).getTime())
        .slice(0, 10);
      return { ...w, workLogs, advances, weeklySalaries };
    });
  }

  async getById(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.worker.findUnique({
        where: { id },
        include: {
          workLogs: { orderBy: { date: 'desc' } },
          advances: { orderBy: { date: 'desc' } },
          weeklySalaries: { orderBy: { weekEndDate: 'desc' } },
        },
      });
    }

    const store = dbManager.getRawStore();
    const worker = store.workers.find((w) => w.id === id);
    if (!worker) return null;

    const workLogs = store.workerWorkLogs
      .filter((l) => l.workerId === id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const advances = store.workerAdvances
      .filter((a) => a.workerId === id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const weeklySalaries = store.weeklySalaries
      .filter((s) => s.workerId === id)
      .sort((a, b) => new Date(b.weekEndDate).getTime() - new Date(a.weekEndDate).getTime());

    return { ...worker, workLogs, advances, weeklySalaries };
  }

  async create(data: {
    name: string;
    phone: string;
    workerType: 'MALE' | 'FEMALE' | 'OTHER';
    wageCalculationType?: 'PUDI_COUNT' | 'DAILY_WAGE' | 'CUSTOM';
    defaultRate?: number;
    initialAdvance?: number;
    joiningDate?: string;
    notes?: string;
  }) {
    const defaultRate =
      data.defaultRate !== undefined
        ? Number(data.defaultRate)
        : data.workerType === 'MALE'
        ? 5.0
        : 380.0;
    const wageCalculationType =
      data.wageCalculationType ||
      (data.workerType === 'MALE' ? 'PUDI_COUNT' : 'DAILY_WAGE');
    const initialAdvance = Number(data.initialAdvance || 0);

    if (dbManager.isUsingPrisma()) {
      const worker = await prisma.worker.create({
        data: {
          name: data.name.trim(),
          phone: data.phone.trim(),
          workerType: data.workerType,
          wageCalculationType,
          defaultRate,
          outstandingAdvance: initialAdvance,
          status: 'ACTIVE',
          joiningDate: data.joiningDate ? new Date(data.joiningDate) : new Date(),
          notes: data.notes?.trim() || null,
        },
      });

      if (initialAdvance > 0) {
        await prisma.workerAdvance.create({
          data: {
            advanceNumber: `ADV-${new Date().getFullYear()}-${worker.id.slice(-4).toUpperCase()}-INIT`,
            workerId: worker.id,
            workerName: worker.name,
            date: new Date(),
            amount: initialAdvance,
            remainingAmount: initialAdvance,
            reason: 'Opening advance balance upon worker registration',
          },
        });
      }

      return worker;
    }

    const store = dbManager.getRawStore();
    const workerId = dbManager.generateId();
    const newWorker = {
      id: workerId,
      name: data.name.trim(),
      phone: data.phone.trim(),
      workerType: data.workerType,
      wageCalculationType,
      defaultRate,
      outstandingAdvance: initialAdvance,
      status: 'ACTIVE',
      joiningDate: data.joiningDate || new Date().toISOString(),
      notes: data.notes?.trim() || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.workers.push(newWorker);

    if (initialAdvance > 0) {
      store.workerAdvances.push({
        id: dbManager.generateId(),
        advanceNumber: `ADV-${new Date().getFullYear()}-${workerId.slice(-4).toUpperCase()}-INIT`,
        workerId,
        workerName: newWorker.name,
        date: new Date().toISOString(),
        amount: initialAdvance,
        paymentMethod: 'CASH',
        status: 'PENDING_DEDUCTION',
        remainingAmount: initialAdvance,
        reason: 'Opening advance balance upon worker registration',
        notes: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    dbManager.persist();
    return newWorker;
  }

  async update(
    id: string,
    data: {
      name?: string;
      phone?: string;
      workerType?: 'MALE' | 'FEMALE' | 'OTHER';
      wageCalculationType?: 'PUDI_COUNT' | 'DAILY_WAGE' | 'CUSTOM';
      defaultRate?: number;
      outstandingAdvance?: number;
      status?: 'ACTIVE' | 'INACTIVE';
      notes?: string;
    }
  ) {
    if (dbManager.isUsingPrisma()) {
      return prisma.worker.update({
        where: { id },
        data: {
          ...(data.name ? { name: data.name.trim() } : {}),
          ...(data.phone ? { phone: data.phone.trim() } : {}),
          ...(data.workerType ? { workerType: data.workerType } : {}),
          ...(data.wageCalculationType ? { wageCalculationType: data.wageCalculationType } : {}),
          ...(data.defaultRate !== undefined ? { defaultRate: Number(data.defaultRate) } : {}),
          ...(data.outstandingAdvance !== undefined ? { outstandingAdvance: Number(data.outstandingAdvance) } : {}),
          ...(data.status ? { status: data.status } : {}),
          ...(data.notes !== undefined ? { notes: data.notes.trim() } : {}),
        },
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.workers.findIndex((w) => w.id === id);
    if (idx === -1) throw new Error('Worker not found');

    store.workers[idx] = {
      ...store.workers[idx],
      ...(data.name ? { name: data.name.trim() } : {}),
      ...(data.phone ? { phone: data.phone.trim() } : {}),
      ...(data.workerType ? { workerType: data.workerType } : {}),
      ...(data.wageCalculationType ? { wageCalculationType: data.wageCalculationType } : {}),
      ...(data.defaultRate !== undefined ? { defaultRate: Number(data.defaultRate) } : {}),
      ...(data.outstandingAdvance !== undefined ? { outstandingAdvance: Number(data.outstandingAdvance) } : {}),
      ...(data.status ? { status: data.status } : {}),
      ...(data.notes !== undefined ? { notes: data.notes.trim() } : {}),
      updatedAt: new Date().toISOString(),
    };
    dbManager.persist();
    return store.workers[idx];
  }

  async logWork(data: {
    workerId: string;
    date: string;
    workTypeId?: string;
    workType: string;
    unitsCount: number;
    rateApplied?: number;
    notes?: string;
  }) {
    const unitsCount = Number(data.unitsCount);
    const worker = await this.getById(data.workerId);
    if (!worker) throw new Error('Worker not found');

    const allWorkTypes = await workTypeService.getAll();
    const matchedWorkType = data.workTypeId
      ? allWorkTypes.find((wt) => wt.id === data.workTypeId)
      : allWorkTypes.find((wt) => wt.name.toLowerCase() === data.workType.trim().toLowerCase());

    if (matchedWorkType && matchedWorkType.isActive === false) {
      throw new Error(`Work Type "${matchedWorkType.name}" is deactivated and cannot be used for new work logs.`);
    }

    const resolvedWorkTypeName = matchedWorkType ? matchedWorkType.name : data.workType.trim();
    const resolvedWorkTypeId = matchedWorkType ? matchedWorkType.id : data.workTypeId || null;

    const rateApplied =
      data.rateApplied !== undefined ? Number(data.rateApplied) : Number(worker.defaultRate);
    const totalEarnings = unitsCount * rateApplied;

    if (dbManager.isUsingPrisma()) {
      return prisma.workerWorkLog.create({
        data: {
          workerId: data.workerId,
          workerName: worker.name,
          date: new Date(data.date),
          workTypeId: resolvedWorkTypeId,
          workType: resolvedWorkTypeName,
          unitsCount,
          rateApplied,
          totalEarnings,
          notes: data.notes || null,
        },
      });
    }

    const store = dbManager.getRawStore();
    const newLog = {
      id: dbManager.generateId(),
      workerId: data.workerId,
      workerName: worker.name,
      date: data.date,
      workTypeId: resolvedWorkTypeId,
      workType: resolvedWorkTypeName,
      unitsCount,
      rateApplied,
      totalEarnings,
      notes: data.notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.workerWorkLogs.push(newLog);
    dbManager.persist();
    return newLog;
  }

  async delete(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.worker.delete({ where: { id } });
    }
    const store = dbManager.getRawStore();
    const idx = store.workers.findIndex((w) => w.id === id);
    if (idx !== -1) {
      const deleted = store.workers.splice(idx, 1)[0];
      store.workerWorkLogs = store.workerWorkLogs.filter((l) => l.workerId !== id);
      store.workerAdvances = store.workerAdvances.filter((a) => a.workerId !== id);
      store.weeklySalaries = store.weeklySalaries.filter((s) => s.workerId !== id);
      dbManager.persist();
      return deleted;
    }
    throw new Error('Worker not found');
  }
}

export const workerService = new WorkerService();
