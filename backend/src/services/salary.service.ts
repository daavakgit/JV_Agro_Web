import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import { workerService } from './worker.service.js';

export class SalaryService {
  async getAll(query?: {
    workerId?: string;
    paymentStatus?: string;
    startDate?: string;
    endDate?: string;
  }) {
    if (dbManager.isUsingPrisma()) {
      const where: any = {};
      if (query?.workerId) where.workerId = query.workerId;
      if (query?.paymentStatus) where.paymentStatus = query.paymentStatus;
      if (query?.startDate || query?.endDate) {
        where.weekStartDate = {};
        if (query.startDate) where.weekStartDate.gte = new Date(query.startDate);
        if (query.endDate) where.weekStartDate.lte = new Date(query.endDate);
      }

      return prisma.weeklySalary.findMany({
        where,
        include: { worker: true },
        orderBy: { weekEndDate: 'desc' },
      });
    }

    const store = dbManager.getRawStore();
    let list = [...store.weeklySalaries];

    if (query?.workerId) {
      list = list.filter((s) => s.workerId === query.workerId);
    }
    if (query?.paymentStatus) {
      list = list.filter((s) => s.paymentStatus === query.paymentStatus);
    }
    if (query?.startDate) {
      const start = new Date(query.startDate).getTime();
      list = list.filter((s) => new Date(s.weekStartDate).getTime() >= start);
    }
    if (query?.endDate) {
      const end = new Date(query.endDate).getTime();
      list = list.filter((s) => new Date(s.weekEndDate).getTime() <= end);
    }

    return list
      .map((s) => {
        const worker = store.workers.find((w) => w.id === s.workerId);
        return { ...s, worker };
      })
      .sort((a, b) => new Date(b.weekEndDate).getTime() - new Date(a.weekEndDate).getTime());
  }

  async getById(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.weeklySalary.findUnique({
        where: { id },
        include: { worker: true },
      });
    }

    const store = dbManager.getRawStore();
    const salary = store.weeklySalaries.find((s) => s.id === id);
    if (!salary) return null;

    const worker = store.workers.find((w) => w.id === salary.workerId);
    return { ...salary, worker };
  }

  async previewCalculation(
    workerId: string,
    weekStartDate: string,
    weekEndDate: string,
    customWork?: number,
    customGross?: number,
    customNewAdvance?: number
  ) {
    const worker = await workerService.getById(workerId);
    if (!worker) throw new Error('Worker not found');

    const previousOutstandingAdvance = Number(worker.outstandingAdvance) || 0;

    // Check existing work logs for that week
    const start = new Date(weekStartDate).getTime();
    const end = new Date(weekEndDate).getTime();

    const logs = (worker.workLogs || []).filter((l: any) => {
      const d = new Date(l.date).getTime();
      return d >= start && d <= end;
    });

    const loggedUnits = logs.reduce((sum: number, l: any) => sum + (Number(l.unitsCount) || 0), 0);
    const loggedEarnings = logs.reduce(
      (sum: number, l: any) => sum + (Number(l.totalEarnings) || 0),
      0
    );

    const totalWork = customWork !== undefined ? Number(customWork) : loggedUnits;
    const grossSalary =
      customGross !== undefined
        ? Number(customGross)
        : loggedEarnings > 0
        ? loggedEarnings
        : totalWork * Number(worker.defaultRate);

    const newAdvance = Number(customNewAdvance || 0);
    const totalAdvance = previousOutstandingAdvance + newAdvance;
    const advanceDeduction = Math.min(grossSalary, totalAdvance);
    const netSalary = Math.max(0, grossSalary - advanceDeduction);
    const outstandingAdvance = Math.max(0, totalAdvance - advanceDeduction);

    return {
      workerId: worker.id,
      workerName: worker.name,
      workerType: worker.workerType,
      defaultRate: worker.defaultRate,
      weekStartDate,
      weekEndDate,
      totalWork,
      grossSalary,
      previousOutstandingAdvance,
      newAdvance,
      totalAdvance,
      advanceDeduction,
      netSalary,
      outstandingAdvance,
      logsCount: logs.length,
    };
  }

  async generateWeeklySalary(data: {
    workerId: string;
    weekStartDate: string;
    weekEndDate: string;
    totalWork: number;
    grossSalary?: number;
    newAdvance?: number;
    amountPaid?: number;
    paymentStatus?: string;
    notes?: string;
  }) {
    const worker = await workerService.getById(data.workerId);
    if (!worker) throw new Error('Worker not found');

    // Duplicate check: prevent duplicate salary generation for same worker and week
    const existing = await this.getAll({
      workerId: data.workerId,
      startDate: data.weekStartDate,
      endDate: data.weekEndDate,
    });

    if (existing.length > 0) {
      throw new Error(
        `Weekly salary statement has already been generated for ${worker.name} for the period ${data.weekStartDate} to ${data.weekEndDate}. Duplicate generation is prevented.`
      );
    }

    const totalWork = Number(data.totalWork);
    const defaultGross = totalWork * Number(worker.defaultRate);
    const grossSalary = data.grossSalary !== undefined ? Number(data.grossSalary) : defaultGross;

    const previousOutstandingAdvance = Number(worker.outstandingAdvance) || 0;
    const newAdvance = Number(data.newAdvance || 0);
    const totalAdvance = previousOutstandingAdvance + newAdvance;

    // Strict domain formulas:
    // Advance Deduction = Minimum of Gross Salary and Total Available Advance
    const advanceDeduction = Math.min(grossSalary, totalAdvance);
    // Net Salary = Gross Salary - Advance Deduction (Never negative)
    const netSalary = Math.max(0, grossSalary - advanceDeduction);
    // Remaining Advance = Total Available Advance - Advance Deduction
    const outstandingAdvance = Math.max(0, totalAdvance - advanceDeduction);

    const amountPaid = data.amountPaid !== undefined ? Number(data.amountPaid) : netSalary;
    const remainingSalary = Math.max(0, netSalary - amountPaid);

    let paymentStatus = data.paymentStatus;
    if (!paymentStatus) {
      if (amountPaid >= netSalary) paymentStatus = 'PAID';
      else if (amountPaid > 0) paymentStatus = 'PARTIAL';
      else paymentStatus = 'PENDING';
    }

    const count = dbManager.isUsingPrisma()
      ? await prisma.weeklySalary.count()
      : dbManager.getRawStore().weeklySalaries.length;
    const salaryNumber = `SAL-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    if (dbManager.isUsingPrisma()) {
      const salary = await prisma.weeklySalary.create({
        data: {
          salaryNumber,
          workerId: data.workerId,
          workerName: worker.name,
          weekStartDate: new Date(data.weekStartDate),
          weekEndDate: new Date(data.weekEndDate),
          totalWork,
          grossSalary,
          previousOutstandingAdvance,
          newAdvance,
          totalAdvance,
          advanceDeduction,
          netSalary,
          amountPaid,
          remainingSalary,
          outstandingAdvance,
          paymentStatus,
          paymentDate: amountPaid > 0 ? new Date() : null,
          notes: data.notes || null,
        },
      });

      // Update worker's carried-forward advance
      await prisma.worker.update({
        where: { id: data.workerId },
        data: {
          outstandingAdvance,
        },
      });

      // Auto-log expense entry for worker salary paid
      if (amountPaid > 0) {
        await prisma.expense.create({
          data: {
            expenseNumber: `EXP-SAL-${salary.salaryNumber}`,
            expenseDate: new Date(),
            category: 'Worker Salaries',
            amount: amountPaid,
            description: `Worker Weekly Salary - ${worker.name} (${data.weekStartDate} to ${data.weekEndDate})`,
            isAutoGenerated: true,
            sourceModule: 'SALARIES',
            sourceReferenceId: salary.id,
          },
        });
      }

      return salary;
    }

    const store = dbManager.getRawStore();
    const salId = dbManager.generateId();
    const newSalary = {
      id: salId,
      salaryNumber,
      workerId: data.workerId,
      workerName: worker.name,
      weekStartDate: data.weekStartDate,
      weekEndDate: data.weekEndDate,
      totalWork,
      grossSalary,
      previousOutstandingAdvance,
      newAdvance,
      totalAdvance,
      advanceDeduction,
      netSalary,
      amountPaid,
      remainingSalary,
      outstandingAdvance,
      paymentStatus,
      paymentDate: amountPaid > 0 ? new Date().toISOString() : null,
      notes: data.notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.weeklySalaries.push(newSalary);

    // Update worker's carried-forward advance
    const wIdx = store.workers.findIndex((w) => w.id === data.workerId);
    if (wIdx !== -1) {
      store.workers[wIdx].outstandingAdvance = outstandingAdvance;
      store.workers[wIdx].updatedAt = new Date().toISOString();
    }

    // Auto-log expense
    if (amountPaid > 0) {
      store.expenses.push({
        id: dbManager.generateId(),
        expenseNumber: `EXP-SAL-${salaryNumber}`,
        expenseDate: new Date().toISOString(),
        category: 'Worker Salaries',
        amount: amountPaid,
        description: `Worker Weekly Salary - ${worker.name} (${data.weekStartDate} to ${data.weekEndDate})`,
        paymentMethod: 'CASH',
        isAutoGenerated: true,
        sourceModule: 'SALARIES',
        sourceReferenceId: salId,
        notes: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    dbManager.persist();
    return newSalary;
  }

  async markPaid(id: string, amountPaid: number, notes?: string) {
    if (dbManager.isUsingPrisma()) {
      const salary = await prisma.weeklySalary.findUnique({ where: { id } });
      if (!salary) throw new Error('Salary record not found');

      const totalPaid = (Number(salary.amountPaid) || 0) + Number(amountPaid);
      const remaining = Math.max(0, salary.netSalary - totalPaid);
      const paymentStatus = remaining === 0 ? 'PAID' : 'PARTIAL';

      return prisma.weeklySalary.update({
        where: { id },
        data: {
          amountPaid: totalPaid,
          remainingSalary: remaining,
          paymentStatus,
          paymentDate: new Date(),
          notes: notes ? `${salary.notes || ''} | ${notes}` : salary.notes,
        },
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.weeklySalaries.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Salary record not found');

    const salary = store.weeklySalaries[idx];
    const totalPaid = (Number(salary.amountPaid) || 0) + Number(amountPaid);
    const remaining = Math.max(0, salary.netSalary - totalPaid);
    const paymentStatus = remaining === 0 ? 'PAID' : 'PARTIAL';

    store.weeklySalaries[idx] = {
      ...salary,
      amountPaid: totalPaid,
      remainingSalary: remaining,
      paymentStatus,
      paymentDate: new Date().toISOString(),
      notes: notes ? `${salary.notes || ''} | ${notes}` : salary.notes,
      updatedAt: new Date().toISOString(),
    };
    dbManager.persist();
    return store.weeklySalaries[idx];
  }
}

export const salaryService = new SalaryService();
