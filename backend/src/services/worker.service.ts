import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import { workTypeService } from './workType.service.js';
import { userService } from './user.service.js';

const toSafeLoginAccount = (u: any) =>
  u
    ? {
        id: u.id,
        username: u.username,
        status: u.status,
        mustChangePassword: Boolean(u.mustChangePassword),
        lastLogin: u.lastLogin || null,
      }
    : null;

const makeWorkerInternalEmail = (username: string) =>
  `${username.toLowerCase().trim()}@worker.jvagro.local`;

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

      const rows = await prisma.worker.findMany({
        where,
        include: {
          workLogs: { orderBy: { date: 'desc' }, take: 10 },
          advances: { orderBy: { date: 'desc' }, take: 10 },
          weeklySalaries: { orderBy: { weekEndDate: 'desc' }, take: 10 },
          userAccounts: {
            select: {
              id: true,
              username: true,
              status: true,
              mustChangePassword: true,
              lastLogin: true,
            },
          },
        },
        orderBy: { name: 'asc' },
      });

      return rows.map((w: any) => {
        const { userAccounts, ...rest } = w;
        return {
          ...rest,
          loginAccount: toSafeLoginAccount(userAccounts?.[0]),
        };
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
      const linkedUser = store.users.find((u) => u.workerId === w.id);
      return {
        ...w,
        workLogs,
        advances,
        weeklySalaries,
        loginAccount: toSafeLoginAccount(linkedUser),
      };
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
          userAccounts: {
            select: {
              id: true,
              username: true,
              status: true,
              mustChangePassword: true,
              lastLogin: true,
            },
          },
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
      const { userAccounts, ...workerBase } = worker as any;

      return {
        ...workerBase,
        workLogs: filteredLogs,
        weeklySalaries: filteredSalaries,
        summary,
        loginAccount: toSafeLoginAccount(userAccounts?.[0]),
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
    const linkedUser = store.users.find((u) => u.workerId === id);

    return {
      ...worker,
      workLogs,
      advances,
      weeklySalaries,
      summary,
      loginAccount: toSafeLoginAccount(linkedUser),
    };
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
    status?: 'ACTIVE' | 'INACTIVE';
    notes?: string;
    enableLogin?: boolean;
    username?: string;
    temporaryPassword?: string;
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
    const workerStatus = data.status || 'ACTIVE';

    const cleanUsername = data.username?.trim().toLowerCase() || '';
    const tempPassword = data.temporaryPassword?.trim() || '';

    if (data.enableLogin) {
      if (!cleanUsername || cleanUsername.length < 3 || /\s/.test(cleanUsername)) {
        throw new Error('Username must be at least 3 characters with no spaces.');
      }
      if (!tempPassword || tempPassword.length < 6) {
        throw new Error('Temporary password must be at least 6 characters.');
      }
      const existingAccount = await userService.findByEmailOrUsername(cleanUsername);
      if (existingAccount) {
        throw new Error(`Username "${cleanUsername}" is already taken. Please choose a different username.`);
      }
    }

    if (dbManager.isUsingPrisma()) {
      const worker = await prisma.worker.create({
        data: {
          name: data.name.trim(),
          phone: data.phone.trim(),
          workerType: data.workerType,
          wageCalculationType,
          defaultRate,
          outstandingAdvance: initialAdvance,
          status: workerStatus,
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

      let createdUser: any = null;
      if (data.enableLogin) {
        try {
          createdUser = await userService.create({
            name: worker.name,
            username: cleanUsername,
            email: makeWorkerInternalEmail(cleanUsername),
            password: tempPassword,
            role: 'WORKER',
            permissions: [],
            status: workerStatus,
            workerId: worker.id,
            mustChangePassword: false,
          });
        } catch (err) {
          // Clean up created worker so partial enrollment never leaves an inconsistent record
          await prisma.worker.delete({ where: { id: worker.id } }).catch(() => {});
          throw err;
        }
      }

      return {
        ...worker,
        loginAccount: toSafeLoginAccount(createdUser),
      };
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
      status: workerStatus,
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

    let createdUser: any = null;
    if (data.enableLogin) {
      createdUser = await userService.create({
        name: newWorker.name,
        username: cleanUsername,
        email: makeWorkerInternalEmail(cleanUsername),
        password: tempPassword,
        role: 'WORKER',
        permissions: [],
        status: workerStatus,
        workerId,
        mustChangePassword: false,
      });
    }

    dbManager.persist();
    return {
      ...newWorker,
      loginAccount: toSafeLoginAccount(createdUser),
    };
  }

  async createLoginAccount(
    workerId: string,
    data: { username: string; temporaryPassword: string }
  ) {
    const cleanUsername = data.username.trim().toLowerCase();
    const tempPassword = data.temporaryPassword.trim();
    if (!cleanUsername || cleanUsername.length < 3 || /\s/.test(cleanUsername)) {
      throw new Error('Username must be at least 3 characters with no spaces.');
    }
    if (!tempPassword || tempPassword.length < 6) {
      throw new Error('Temporary password must be at least 6 characters.');
    }

    const worker = await this.getById(workerId);
    if (!worker) throw new Error('Worker not found');
    if (worker.loginAccount) {
      throw new Error(`Worker "${worker.name}" already has a login account (@${worker.loginAccount.username}).`);
    }

    const existing = await userService.findByEmailOrUsername(cleanUsername);
    if (existing) {
      throw new Error(`Username "${cleanUsername}" is already taken. Please choose another.`);
    }

    const created = await userService.create({
      name: worker.name,
      username: cleanUsername,
      email: makeWorkerInternalEmail(cleanUsername),
      password: tempPassword,
      role: 'WORKER',
      permissions: [],
      status: worker.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      workerId: worker.id,
      mustChangePassword: false,
    });

    return toSafeLoginAccount(created);
  }

  async resetWorkerPassword(workerId: string, temporaryPassword: string) {
    const tempPass = temporaryPassword.trim();
    if (!tempPass || tempPass.length < 6) {
      throw new Error('Temporary password must be at least 6 characters.');
    }

    const worker = await this.getById(workerId);
    if (!worker) throw new Error('Worker not found');
    if (!worker.loginAccount) {
      throw new Error(`Worker "${worker.name}" does not have a login account yet.`);
    }

    const updated = await userService.update(worker.loginAccount.id, {
      password: tempPass,
      mustChangePassword: false,
    });
    return toSafeLoginAccount(updated);
  }

  async setLoginAccountStatus(workerId: string, status: 'ACTIVE' | 'INACTIVE') {
    const worker = await this.getById(workerId);
    if (!worker) throw new Error('Worker not found');

    if (dbManager.isUsingPrisma()) {
      await prisma.worker.update({
        where: { id: workerId },
        data: { status },
      });
      if (worker.loginAccount) {
        const updatedUser = await userService.update(worker.loginAccount.id, { status });
        return toSafeLoginAccount(updatedUser);
      }
      return null;
    }

    const store = dbManager.getRawStore();
    const wIdx = store.workers.findIndex((w) => w.id === workerId);
    if (wIdx !== -1) {
      store.workers[wIdx].status = status;
      store.workers[wIdx].updatedAt = new Date().toISOString();
    }
    if (worker.loginAccount) {
      const updatedUser = await userService.update(worker.loginAccount.id, { status });
      dbManager.persist();
      return toSafeLoginAccount(updatedUser);
    }
    dbManager.persist();
    return null;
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
      const updated = await prisma.worker.update({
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

      if (data.name || data.status) {
        await prisma.user.updateMany({
          where: { workerId: id, role: 'WORKER' },
          data: {
            ...(data.name ? { name: data.name.trim() } : {}),
            ...(data.status ? { status: data.status } : {}),
          },
        });
      }
      return updated;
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

    if (data.name || data.status) {
      store.users = store.users.map((u) =>
        u.workerId === id && u.role === 'WORKER'
          ? {
              ...u,
              ...(data.name ? { name: data.name.trim() } : {}),
              ...(data.status ? { status: data.status } : {}),
              updatedAt: new Date().toISOString(),
            }
          : u
      );
    }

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
    totalEarnings?: number;
    batchId?: string;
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
    const totalEarnings =
      data.totalEarnings !== undefined && !isNaN(Number(data.totalEarnings))
        ? Number(data.totalEarnings)
        : unitsCount * rateApplied;
    const requestedBatchId = data.batchId?.trim() || null;

    if (dbManager.isUsingPrisma()) {
      let resolvedBatchNumber: string | null = null;
      if (requestedBatchId) {
        const batch = await prisma.batch.findUnique({ where: { id: requestedBatchId } });
        if (!batch) throw new Error('Selected Shared Batch not found.');
        if (batch.isArchived) {
          throw new Error(`Batch ${batch.batchNumber} is archived and cannot receive work logs.`);
        }
        if (batch.isCompleted) {
          throw new Error(`Batch ${batch.batchNumber} is already completed and locked for processing.`);
        }
        resolvedBatchNumber = batch.batchNumber;
      }

      return prisma.$transaction(async (tx) => {
        const created = await tx.workerWorkLog.create({
          data: {
            workerId: data.workerId,
            workerName: worker.name,
            date: new Date(data.date),
            workTypeId: resolvedWorkTypeId,
            workType: resolvedWorkTypeName,
            unitsCount,
            rateApplied,
            totalEarnings,
            batchId: requestedBatchId,
            batchNumber: resolvedBatchNumber,
            notes: data.notes || null,
            salaryId: null,
            salaryNumber: null,
            isLocked: false,
          },
        });

        if (requestedBatchId && resolvedBatchNumber) {
          const batch = await tx.batch.findUnique({ where: { id: requestedBatchId } });
          if (batch && batch.processingStatus === 'Stored in Warehouse') {
            await tx.batch.update({
              where: { id: requestedBatchId },
              data: { processingStatus: 'In Processing' },
            });
          }
          await tx.batchEvent.create({
            data: {
              batchId: requestedBatchId,
              eventType: 'PROCESSING',
              fromStatus: batch?.processingStatus || null,
              toStatus:
                batch?.processingStatus === 'Stored in Warehouse'
                  ? 'In Processing'
                  : batch?.processingStatus || 'In Processing',
              description: `Logged ${resolvedWorkTypeName} work (${unitsCount} units • ₹${totalEarnings}) by ${worker.name}`,
              recordedBy: 'Admin',
            },
          });
        }

        return created;
      });
    }

    const store = dbManager.getRawStore();
    let resolvedBatchNumber: string | null = null;
    if (requestedBatchId) {
      const batchIdx = store.batches.findIndex((b) => b.id === requestedBatchId);
      if (batchIdx === -1) throw new Error('Selected Shared Batch not found.');
      const batch = store.batches[batchIdx];
      if (batch.isArchived) {
        throw new Error(`Batch ${batch.batchNumber} is archived and cannot receive work logs.`);
      }
      if (batch.isCompleted) {
        throw new Error(`Batch ${batch.batchNumber} is already completed and locked for processing.`);
      }
      resolvedBatchNumber = batch.batchNumber;
      const prevStatus = batch.processingStatus;
      if (batch.processingStatus === 'Stored in Warehouse') {
        batch.processingStatus = 'In Processing';
        batch.updatedAt = new Date().toISOString();
      }
      store.batchEvents.push({
        id: dbManager.generateId(),
        batchId: requestedBatchId,
        eventType: 'PROCESSING',
        fromStatus: prevStatus,
        toStatus: batch.processingStatus,
        quantityChanged: 0,
        description: `Logged ${resolvedWorkTypeName} work (${unitsCount} units • ₹${totalEarnings}) by ${worker.name}`,
        recordedBy: 'Admin',
        createdAt: new Date().toISOString(),
      });
    }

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
      batchId: requestedBatchId,
      batchNumber: resolvedBatchNumber,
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
      await prisma.user.deleteMany({ where: { workerId: id, role: 'WORKER' } });
      return prisma.worker.delete({ where: { id } });
    }
    const store = dbManager.getRawStore();
    const idx = store.workers.findIndex((w) => w.id === id);
    if (idx !== -1) {
      const deleted = store.workers.splice(idx, 1)[0];
      store.users = store.users.filter((u) => !(u.workerId === id && u.role === 'WORKER'));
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
