import { workerService, WorkerDateFilter } from './worker.service.js';
import { advanceService } from './advance.service.js';
import { salaryService } from './salary.service.js';
import { settingService } from './setting.service.js';
import {
  formatDisplayDate,
  getPayrollWeekForDate,
  normalizeWeekStartDay,
  toYmd,
} from '../utils/payrollPeriod.js';

export class WorkerPortalService {
  private formatWorkerCode(workerId: string) {
    return `WRK-${workerId.slice(-4).toUpperCase()}`;
  }

  async getDashboard(workerId: string) {
    const worker: any = await workerService.getById(workerId);
    if (!worker) throw new Error('Worker profile not found.');

    const [settings, ledger] = await Promise.all([
      settingService.get(),
      advanceService.getWorkerLedger(workerId),
    ]);

    const weekStartDay = normalizeWeekStartDay(settings.payrollWeekStartDay);
    const todayYmd = toYmd(new Date());
    const currentWeek = getPayrollWeekForDate(todayYmd, weekStartDay);

    const allLogs: any[] = worker.workLogs || [];
    const allSalaries: any[] = worker.weeklySalaries || [];

    const thisWeekLogs = allLogs.filter((l) => {
      const d = toYmd(l.date);
      return d >= currentWeek.weekStartDate && d <= currentWeek.weekEndDate;
    });

    const thisWeekEarnedSalary = thisWeekLogs.reduce(
      (sum, l) => sum + (Number(l.totalEarnings) || 0),
      0
    );
    const thisWeekWorkUnits = thisWeekLogs.reduce(
      (sum, l) => sum + (Number(l.unitsCount) || 0),
      0
    );
    const thisWeekWorkDays = new Set(thisWeekLogs.map((l) => toYmd(l.date))).size;

    const totalSalaryReceived = allSalaries.reduce(
      (sum, s) => sum + (Number(s.amountPaid) || 0),
      0
    );
    const unpaidStatementBalance = allSalaries.reduce(
      (sum, s) => sum + (Number(s.remainingSalary) || 0),
      0
    );
    const unsettledWorkEarnings = allLogs
      .filter((l) => !l.isLocked && !l.salaryId)
      .reduce((sum, l) => sum + (Number(l.totalEarnings) || 0), 0);

    const pendingSalary = unpaidStatementBalance + unsettledWorkEarnings;
    const currentOutstandingAdvance = Number(worker.outstandingAdvance) || 0;

    return {
      profile: {
        id: worker.id,
        workerCode: this.formatWorkerCode(worker.id),
        name: worker.name,
        phone: worker.phone,
        workerType: worker.workerType,
        wageCalculationType: worker.wageCalculationType,
        defaultRate: Number(worker.defaultRate) || 0,
        status: worker.status,
        joiningDate: worker.joiningDate,
        outstandingAdvance: currentOutstandingAdvance,
        username: worker.loginAccount?.username || null,
        accountStatus: worker.loginAccount?.status || worker.status,
      },
      currentWeek: {
        weekStartDate: currentWeek.weekStartDate,
        weekEndDate: currentWeek.weekEndDate,
        periodLabel: `${formatDisplayDate(currentWeek.weekStartDate)} – ${formatDisplayDate(currentWeek.weekEndDate)}`,
      },
      cards: {
        thisWeekEarnedSalary,
        totalSalaryReceived,
        currentOutstandingAdvance,
        thisWeekWorkUnits,
        thisWeekWorkDays,
        pendingSalary,
        unpaidStatementBalance,
        unsettledWorkEarnings,
      },
      thisWeekLogs,
      recentSalaries: allSalaries.slice(0, 5).map((s) => ({
        ...s,
        periodLabel: `${formatDisplayDate(s.weekStartDate)} – ${formatDisplayDate(s.weekEndDate)}`,
      })),
      advanceSummary: ledger.summary,
      recentAdvanceEvents: ledger.ledger.slice(0, 6),
    };
  }

  async getMyWorkLogs(workerId: string, filter?: WorkerDateFilter) {
    const worker: any = await workerService.getById(workerId, filter);
    if (!worker) throw new Error('Worker profile not found.');

    return {
      worker: {
        id: worker.id,
        workerCode: this.formatWorkerCode(worker.id),
        name: worker.name,
        workerType: worker.workerType,
        wageCalculationType: worker.wageCalculationType,
        defaultRate: Number(worker.defaultRate) || 0,
      },
      summary: worker.summary || {
        totalWorkDays: 0,
        totalUnits: 0,
        workLogsCount: 0,
        earned: 0,
      },
      workLogs: worker.workLogs || [],
    };
  }

  async getMySalaries(workerId: string) {
    const worker: any = await workerService.getById(workerId);
    if (!worker) throw new Error('Worker profile not found.');

    const salaries = (worker.weeklySalaries || []).map((s: any) => ({
      ...s,
      periodLabel: `${formatDisplayDate(s.weekStartDate)} – ${formatDisplayDate(s.weekEndDate)}`,
    }));

    return {
      summary: {
        totalSlips: salaries.length,
        totalGrossEarned: salaries.reduce((sum: number, s: any) => sum + (Number(s.grossSalary) || 0), 0),
        totalAdvanceDeducted: salaries.reduce(
          (sum: number, s: any) => sum + (Number(s.advanceDeduction) || 0),
          0
        ),
        totalAmountPaid: salaries.reduce((sum: number, s: any) => sum + (Number(s.amountPaid) || 0), 0),
        totalRemainingDue: salaries.reduce(
          (sum: number, s: any) => sum + (Number(s.remainingSalary) || 0),
          0
        ),
        currentOutstandingAdvance: Number(worker.outstandingAdvance) || 0,
      },
      salaries,
    };
  }

  async getMySalaryReceipt(workerId: string, salaryId: string) {
    const salary: any = await salaryService.getById(salaryId);
    if (!salary || salary.workerId !== workerId) {
      throw new Error('ACCESS_DENIED: You can only view your own salary receipts.');
    }

    return {
      ...salary,
      periodLabel: `${formatDisplayDate(salary.weekStartDate)} – ${formatDisplayDate(salary.weekEndDate)}`,
    };
  }

  async getMyAdvances(workerId: string) {
    return advanceService.getWorkerLedger(workerId);
  }
}

export const workerPortalService = new WorkerPortalService();

