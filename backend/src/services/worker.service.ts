import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import { workTypeService } from './workType.service.js';

export interface WorkerDateFilter {
  datePreset?: 'ALL' | 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'LAST_MONTH' | 'CUSTOM';
  startDate?: string;
  endDate?: string;
}

export class WorkerService {
  private getDateBounds(filter?: WorkerDateFilter): { start: Date; end: Date } | null {
    const preset = filter?.datePreset;
    if (!preset || preset === 'ALL') {
      if (filter?.startDate || filter?.endDate) {
        const start = filter.startDate ? new Date(filter.startDate) : new Date(0);
        start.setHours(0, 0, 0, 0);
        const end = filter.endDate ? new Date(filter.endDate) : new Date();
        end.setHours(23, 59, 59, 999);
        return { start, end };
      }
      return null;
    }

    const now = new Date();
    let start = new Date(now);
    let end = new Date(now);
    end.setHours(23, 59, 59, 999);

    if (preset === 'TODAY') {
      start.setHours(0, 0, 0, 0);
    } else if (preset === 'THIS_WEEK') {
      const day = start.getDay();
      const diff = start.getDate() - day + (day === 0 ? -6 : 1);
      start.setDate(diff);
      start.setHours(0, 0, 0, 0);
    } else if (preset === 'THIS_MONTH') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      start.setHours(0, 0, 0, 0);
    } else if (preset === 'LAST_MONTH') {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      start.setHours(0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), 0);
      end.setHours(23, 59, 59, 999);
    } else if (preset === 'CUSTOM') {
      start = filter?.startDate ? new Date(filter.startDate) : new Date(0);
      start.setHours(0, 0, 0, 0);
      end = filter?.endDate ? new Date(filter.endDate) : new Date();
      end.setHours(23, 59, 59, 999);
    }

    return { start, end };
  }

  private computeWorkerSalaryMetrics(workLogs: any[], weeklySalaries: any[]) {
    const uniqueDays = new Set(
      workLogs.map((l) => {
        const d = new Date(l.date);
        return isNaN(d.getTime()) ? String(l.date).slice(0, 10) : d.toISOString().split('T')[0];
      })
    );
    const totalUnits = workLogs.reduce((sum, l) => sum + (Number(l.unitsCount) || 0), 0);
    const earned = workLogs.reduce((sum, l) => sum + (Number(l.totalEarnings) || 0), 0);
    const paid = weeklySalaries.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0);
    const advanceAdjusted = weeklySalaries.reduce(
      (sum, s) => sum + (Number(s.advanceDeduction) || 0),
      0
    );
    const unpaidFromStatements = weeklySalaries.reduce(
      (sum, s) => sum + (Number(s.remainingSalary) || 0),
      0
    );
    const settled = paid + advanceAdjusted;
    const pending = Math.max(0, Math.max(earned - settled, unpaidFromStatements));

    return {
      totalWorkDays: uniqueDays.size,
      totalUnits,
      workLogsCount: workLogs.length,
      earned,
      paid,
      advanceAdjusted,
      pending,
    };
  }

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

  async getById(id: string, filter?: WorkerDateFilter) {
    const bounds = this.getDateBounds(filter);

    if (dbManager.isUsingPrisma()) {
      const worker = await prisma.worker.findUnique({
        where: { id },
        include: {
          workLogs: { orderBy: { date: 'desc' } },
          advances: { orderBy: { date: 'desc' } },
          weeklySalaries: { orderBy: { weekEndDate: 'desc' } },
        },
      });
      if (!worker) return null;

      const filteredLogs = bounds
        ? worker.workLogs.filter((l) => {
            const t = new Date(l.date).getTime();
            return t >= bounds.start.getTime() && t <= bounds.end.getTime();
          })
        : worker.workLogs;

      const filteredSalaries = bounds
        ? worker.weeklySalaries.filter((s) => {
            const t = new Date(s.weekEndDate).getTime();
            return t >= bounds.start.getTime() && t <= bounds.end.getTime();
          })
        : worker.weeklySalaries;

      const summary = this.computeWorkerSalaryMetrics(filteredLogs, filteredSalaries);

      return {
        ...worker,
        workLogs: filteredLogs,
        weeklySalaries: filteredSalaries,
        summary,
      };
    }

    const store = dbManager.getRawStore();
    const worker = store.workers.find((w) => w.id === id);
    if (!worker) return null;

    const allLogs = store.workerWorkLogs
      .filter((l) => l.workerId === id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const advances = store.workerAdvances
      .filter((a) => a.workerId === id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const allSalaries = store.weeklySalaries
      .filter((s) => s.workerId === id)
      .sort((a, b) => new Date(b.weekEndDate).getTime() - new Date(a.weekEndDate).getTime());

    const workLogs = bounds
      ? allLogs.filter((l) => {
          const t = new Date(l.date).getTime();
          return t >= bounds.start.getTime() && t <= bounds.end.getTime();
        })
      : allLogs;

    const weeklySalaries = bounds
      ? allSalaries.filter((s) => {
          const t = new Date(s.weekEndDate).getTime();
          return t >= bounds.start.getTime() && t <= bounds.end.getTime();
        })
      : allSalaries;

    const summary = this.computeWorkerSalaryMetrics(workLogs, weeklySalaries);

    return { ...worker, workLogs, advances, weeklySalaries, summary };
  }

  async getSalarySummary(filter?: WorkerDateFilter) {
    const bounds = this.getDateBounds(filter);

    let workers: any[] = [];
    let workLogs: any[] = [];
    let weeklySalaries: any[] = [];

    if (dbManager.isUsingPrisma()) {
      [workers, workLogs, weeklySalaries] = await Promise.all([
        prisma.worker.findMany(),
        prisma.workerWorkLog.findMany({
          where: bounds
            ? { date: { gte: bounds.start, lte: bounds.end } }
            : undefined,
        }),
        prisma.weeklySalary.findMany({
          where: bounds
            ? { weekEndDate: { gte: bounds.start, lte: bounds.end } }
            : undefined,
        }),
      ]);
    } else {
      const store = dbManager.getRawStore();
      workers = [...store.workers];
      workLogs = bounds
        ? store.workerWorkLogs.filter((l) => {
            const t = new Date(l.date).getTime();
            return t >= bounds.start.getTime() && t <= bounds.end.getTime();
          })
        : [...store.workerWorkLogs];
      weeklySalaries = bounds
        ? store.weeklySalaries.filter((s) => {
            const t = new Date(s.weekEndDate).getTime();
            return t >= bounds.start.getTime() && t <= bounds.end.getTime();
          })
        : [...store.weeklySalaries];
    }

    const totalWorkforce = workers.length;
    const maleWorkers = workers.filter((w) => w.workerType === 'MALE');
    const femaleWorkers = workers.filter((w) => w.workerType === 'FEMALE');
    const totalOutstandingAdvance = workers.reduce(
      (sum, w) => sum + (Number(w.outstandingAdvance) || 0),
      0
    );

    const aggregateByCategory = (categoryWorkers: any[]) => {
      let earned = 0;
      let paid = 0;
      let advanceAdjusted = 0;
      let pending = 0;
      let totalUnits = 0;
      let workLogsCount = 0;

      for (const w of categoryWorkers) {
        const wLogs = workLogs.filter((l) => l.workerId === w.id);
        const wSalaries = weeklySalaries.filter((s) => s.workerId === w.id);
        const metrics = this.computeWorkerSalaryMetrics(wLogs, wSalaries);
        earned += metrics.earned;
        paid += metrics.paid;
        advanceAdjusted += metrics.advanceAdjusted;
        pending += metrics.pending;
        totalUnits += metrics.totalUnits;
        workLogsCount += metrics.workLogsCount;
      }

      return {
        workerCount: categoryWorkers.length,
        earned,
        paid,
        advanceAdjusted,
        pending,
        totalUnits,
        workLogsCount,
      };
    };

    return {
      totalWorkforce,
      totalMaleWorkers: maleWorkers.length,
      totalFemaleWorkers: femaleWorkers.length,
      totalOutstandingAdvance,
      maleSalary: aggregateByCategory(maleWorkers),
      femaleSalary: aggregateByCategory(femaleWorkers),
      period: bounds ? { startDate: bounds.start, endDate: bounds.end } : null,
    };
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
          salaryId: null,
          salaryNumber: null,
          isLocked: false,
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
      salaryId: null,
      salaryNumber: null,
      isLocked: false,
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
