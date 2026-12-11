import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import { workerService } from './worker.service.js';
import { endOfYmdUtc, parseYmdUtc, toYmd } from '../utils/payrollPeriod.js';

export class AdvanceService {
  private async generateNextAdvanceNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `ADV-${year}-`;
    let numbers: string[] = [];

    if (dbManager.isUsingPrisma()) {
      const rows = await prisma.workerAdvance.findMany({ select: { advanceNumber: true } });
      numbers = rows.map((r) => r.advanceNumber);
    } else {
      numbers = dbManager.getRawStore().workerAdvances.map((a) => a.advanceNumber);
    }

    let maxSeq = 0;
    for (const num of numbers) {
      if (typeof num === 'string' && num.startsWith(prefix)) {
        const parsed = Number.parseInt(num.slice(prefix.length), 10);
        if (!Number.isNaN(parsed) && parsed > maxSeq) maxSeq = parsed;
      }
    }
    return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
  }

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
        if (query.startDate) where.date.gte = parseYmdUtc(query.startDate);
        if (query.endDate) where.date.lte = endOfYmdUtc(query.endDate);
      }

      return prisma.workerAdvance.findMany({
        where,
        include: { worker: true },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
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
      const startYmd = toYmd(query.startDate);
      list = list.filter((a) => toYmd(a.date) >= startYmd);
    }
    if (query?.endDate) {
      const endYmd = toYmd(query.endDate);
      list = list.filter((a) => toYmd(a.date) <= endYmd);
    }

    return list
      .map((a) => {
        const worker = store.workers.find((w) => w.id === a.workerId);
        return { ...a, worker };
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  async getWorkerLedger(workerId: string) {
    const worker = await workerService.getById(workerId);
    if (!worker) throw new Error('Worker not found');

    let advances: any[] = [];
    let salariesWithRecovery: any[] = [];

    if (dbManager.isUsingPrisma()) {
      [advances, salariesWithRecovery] = await Promise.all([
        prisma.workerAdvance.findMany({
          where: { workerId },
          orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
        }),
        prisma.weeklySalary.findMany({
          where: { workerId, advanceDeduction: { gt: 0 } },
          orderBy: [{ weekEndDate: 'asc' }, { createdAt: 'asc' }],
        }),
      ]);
    } else {
      const store = dbManager.getRawStore();
      advances = store.workerAdvances
        .filter((a) => a.workerId === workerId)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      salariesWithRecovery = store.weeklySalaries
        .filter((s) => s.workerId === workerId && Number(s.advanceDeduction) > 0)
        .sort((a, b) => new Date(a.weekEndDate).getTime() - new Date(b.weekEndDate).getTime());
    }

    const totalIssued = advances.reduce((s, a) => s + (Number(a.amount) || 0), 0);
    const totalRecovered = salariesWithRecovery.reduce(
      (s, x) => s + (Number(x.advanceDeduction) || 0),
      0
    );
    const currentOutstanding = Math.max(0, Number(worker.outstandingAdvance) || 0);

    // Build chronological running ledger
    type RawEvent = {
      id: string;
      entryType: 'ADVANCE_GIVEN' | 'SALARY_RECOVERY';
      referenceNumber: string;
      date: string;
      sortTs: number;
      amount: number;
      paymentMethod: string;
      status: string;
      notes: string;
      remainingOnRecord?: number;
    };

    const events: RawEvent[] = [
      ...advances.map((a) => ({
        id: a.id,
        entryType: 'ADVANCE_GIVEN' as const,
        referenceNumber: a.advanceNumber,
        date: toYmd(a.date),
        sortTs: parseYmdUtc(toYmd(a.date)).getTime(),
        amount: Number(a.amount) || 0,
        paymentMethod: a.paymentMethod || 'CASH',
        status: a.status || 'PENDING_DEDUCTION',
        notes: [a.reason, a.notes].filter(Boolean).join(' — ') || '-',
        remainingOnRecord: Number(a.remainingAmount ?? a.amount) || 0,
      })),
      ...salariesWithRecovery.map((s) => ({
        id: `rec-${s.id}`,
        entryType: 'SALARY_RECOVERY' as const,
        referenceNumber: s.salaryNumber,
        date: toYmd(s.weekEndDate),
        sortTs: parseYmdUtc(toYmd(s.weekEndDate)).getTime() + 43200000,
        amount: -(Number(s.advanceDeduction) || 0),
        paymentMethod: 'SALARY_OFFSET',
        status: s.paymentStatus || 'PAID',
        notes: `Recovered from weekly salary (${toYmd(s.weekStartDate)} to ${toYmd(s.weekEndDate)})`,
      })),
    ].sort((a, b) => a.sortTs - b.sortTs);

    let runningBalance = 0;
    const ledger = events
      .map((ev) => {
        runningBalance = Math.max(0, runningBalance + ev.amount);
        return {
          ...ev,
          runningBalance,
        };
      })
      .reverse();

    return {
      worker: {
        id: worker.id,
        name: worker.name,
        phone: worker.phone,
        workerType: worker.workerType,
        wageCalculationType: worker.wageCalculationType,
        defaultRate: worker.defaultRate,
        outstandingAdvance: currentOutstanding,
      },
      summary: {
        totalAdvancesIssued: totalIssued,
        totalRecoveredFromSalary: totalRecovered,
        currentOutstandingAdvance: currentOutstanding,
        advanceCount: advances.length,
        recoveryCount: salariesWithRecovery.length,
      },
      advances: [...advances].reverse(),
      recoveries: [...salariesWithRecovery].reverse(),
      ledger,
    };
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
    if (Number.isNaN(amount) || amount <= 0) {
      throw new Error('Advance amount must be a positive number');
    }

    const normalizedDate = toYmd(data.date);
    const worker = await workerService.getById(data.workerId);
    if (!worker) throw new Error('Worker not found');

    const advanceNumber = await this.generateNextAdvanceNumber();
    const method = (data.paymentMethod || 'CASH').toUpperCase();

    if (dbManager.isUsingPrisma()) {
      return prisma.$transaction(async (tx) => {
        const advance = await tx.workerAdvance.create({
          data: {
            advanceNumber,
            workerId: data.workerId,
            workerName: worker.name,
            date: parseYmdUtc(normalizedDate),
            amount,
            paymentMethod: method,
            status: 'PENDING_DEDUCTION',
            remainingAmount: amount,
            reason: data.reason || null,
            notes: data.notes || null,
          },
        });

        await tx.worker.update({
          where: { id: data.workerId },
          data: {
            outstandingAdvance: { increment: amount },
          },
        });

        return advance;
      });
    }

    const store = dbManager.getRawStore();
    const advId = dbManager.generateId();
    const newAdvance = {
      id: advId,
      advanceNumber,
      workerId: data.workerId,
      workerName: worker.name,
      date: normalizedDate,
      amount,
      paymentMethod: method,
      status: 'PENDING_DEDUCTION',
      remainingAmount: amount,
      reason: data.reason || '',
      notes: data.notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.workerAdvances.push(newAdvance);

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
