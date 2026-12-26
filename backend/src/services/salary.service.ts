import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import { workerService } from './worker.service.js';
import { settingService } from './setting.service.js';
import {
  PayrollWeekDay,
  formatDisplayDate,
  getOverlapDateRange,
  getPayrollWeekForDate,
  listConsecutivePayrollPeriods,
  normalizeWeekStartDay,
  periodsOverlap,
  toYmd,
  validatePayrollPeriod,
} from '../utils/payrollPeriod.js';

export interface OverlapConflictInfo {
  conflictingSalaryId: string;
  conflictingSalaryNumber: string;
  conflictingPeriod: string;
  overlapStartDate: string;
  overlapEndDate: string;
  overlapDays: number;
  overlappingLogsCount: number;
  estimatedDuplicateAmount: number;
  message: string;
}

export interface AuditCase {
  workerId: string;
  workerName: string;
  salaryIdA: string;
  salaryNumberA: string;
  periodA: string;
  amountPaidA: number;
  salaryIdB: string;
  salaryNumberB: string;
  periodB: string;
  amountPaidB: number;
  overlapPeriod: string;
  overlapDays: number;
  sharedDateLogsCount: number;
  estimatedDuplicateExposure: number;
  sharedWorkLogs: Array<{
    id: string;
    date: string;
    workType: string;
    unitsCount: number;
    totalEarnings: number;
  }>;
  status: 'FLAGGED_OVERLAP' | 'FLAGGED_DUPLICATE_LOG';
  note: string;
}

export class ConflictError extends Error {
  public statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class SalaryService {
  private async getConfiguredWeekStartDay(): Promise<PayrollWeekDay> {
    const settings = await settingService.get();
    return normalizeWeekStartDay(settings.payrollWeekStartDay);
  }

  private async getAllRawSalariesAndLogs(): Promise<{ salaries: any[]; workLogs: any[] }> {
    if (dbManager.isUsingPrisma()) {
      const [salaries, workLogs] = await Promise.all([
        prisma.weeklySalary.findMany({
          include: { worker: true, workLogs: true },
          orderBy: { weekEndDate: 'desc' },
        }),
        prisma.workerWorkLog.findMany({ orderBy: { date: 'asc' } }),
      ]);
      return { salaries, workLogs };
    }

    const store = dbManager.getRawStore();
    const salaries = store.weeklySalaries
      .map((s) => ({
        ...s,
        worker: store.workers.find((w) => w.id === s.workerId),
        workLogs: store.workerWorkLogs.filter((l) => l.salaryId === s.id),
      }))
      .sort((a, b) => new Date(b.weekEndDate).getTime() - new Date(a.weekEndDate).getTime());

    return { salaries, workLogs: [...store.workerWorkLogs] };
  }

  async getOverlapAudit() {
    const weekStartDay = await this.getConfiguredWeekStartDay();
    const { salaries, workLogs } = await this.getAllRawSalariesAndLogs();

    const byWorker = new Map<string, any[]>();
    for (const sal of salaries) {
      const list = byWorker.get(sal.workerId) || [];
      list.push(sal);
      byWorker.set(sal.workerId, list);
    }

    const cases: AuditCase[] = [];
    const flaggedMap = new Map<string, OverlapConflictInfo[]>();
    const nonAlignedMap = new Map<string, string>();

    for (const sal of salaries) {
      const check = validatePayrollPeriod(
        toYmd(sal.weekStartDate),
        toYmd(sal.weekEndDate),
        weekStartDay
      );
      if (!check.valid) {
        nonAlignedMap.set(
          sal.id,
          `Period ${formatDisplayDate(sal.weekStartDate)} – ${formatDisplayDate(sal.weekEndDate)} does not match configured ${weekStartDay} 7-day cycle.`
        );
      }
    }

    const addFlag = (salaryId: string, info: OverlapConflictInfo) => {
      const arr = flaggedMap.get(salaryId) || [];
      arr.push(info);
      flaggedMap.set(salaryId, arr);
    };

    for (const [workerId, workerSlips] of byWorker.entries()) {
      const sorted = [...workerSlips].sort((a, b) => {
        const diff = new Date(a.weekStartDate).getTime() - new Date(b.weekStartDate).getTime();
        if (diff !== 0) return diff;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
      const workerLogs = workLogs.filter((l) => l.workerId === workerId);

      for (let i = 0; i < sorted.length; i++) {
        for (let j = i + 1; j < sorted.length; j++) {
          const a = sorted[i];
          const b = sorted[j];

          const overlap = getOverlapDateRange(
            a.weekStartDate,
            a.weekEndDate,
            b.weekStartDate,
            b.weekEndDate
          );

          if (!overlap) continue;

          const startMs = new Date(`${overlap.overlapStart}T00:00:00.000Z`).getTime();
          const endMs = new Date(`${overlap.overlapEnd}T00:00:00.000Z`).getTime();
          const overlapDays = Math.round((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1;

          // Identify logs falling in the overlapping date range that existed when the earlier slip was created
          const earlierSlip =
            new Date(a.createdAt).getTime() <= new Date(b.createdAt).getTime() ? a : b;
          const sharedDateLogs = workerLogs.filter((l) => {
            const ly = toYmd(l.date);
            return (
              ly >= overlap.overlapStart &&
              ly <= overlap.overlapEnd &&
              new Date(l.createdAt).getTime() <= new Date(earlierSlip.createdAt).getTime()
            );
          });

          const overlappingAllLogs = workerLogs.filter((l) => {
            const ly = toYmd(l.date);
            return ly >= overlap.overlapStart && ly <= overlap.overlapEnd;
          });

          const candidateLogs = sharedDateLogs.length > 0 ? sharedDateLogs : overlappingAllLogs;
          const logsSum = candidateLogs.reduce(
            (sum, l) => sum + (Number(l.totalEarnings) || 0),
            0
          );
          const estimatedDuplicateExposure = Math.min(
            Number(a.grossSalary) || 0,
            Number(b.grossSalary) || 0,
            logsSum
          );

          const periodA = `${formatDisplayDate(a.weekStartDate)} – ${formatDisplayDate(a.weekEndDate)}`;
          const periodB = `${formatDisplayDate(b.weekStartDate)} – ${formatDisplayDate(b.weekEndDate)}`;
          const overlapPeriod = `${formatDisplayDate(overlap.overlapStart)} – ${formatDisplayDate(overlap.overlapEnd)}`;

          const msgA = `Overlaps with ${b.salaryNumber} (${periodB}) for ${overlapDays} day(s): ${overlapPeriod}`;
          const msgB = `Overlaps with ${a.salaryNumber} (${periodA}) for ${overlapDays} day(s): ${overlapPeriod}`;

          addFlag(a.id, {
            conflictingSalaryId: b.id,
            conflictingSalaryNumber: b.salaryNumber,
            conflictingPeriod: periodB,
            overlapStartDate: overlap.overlapStart,
            overlapEndDate: overlap.overlapEnd,
            overlapDays,
            overlappingLogsCount: candidateLogs.length,
            estimatedDuplicateAmount: estimatedDuplicateExposure,
            message: msgA,
          });
          addFlag(b.id, {
            conflictingSalaryId: a.id,
            conflictingSalaryNumber: a.salaryNumber,
            conflictingPeriod: periodA,
            overlapStartDate: overlap.overlapStart,
            overlapEndDate: overlap.overlapEnd,
            overlapDays,
            overlappingLogsCount: candidateLogs.length,
            estimatedDuplicateAmount: estimatedDuplicateExposure,
            message: msgB,
          });

          cases.push({
            workerId,
            workerName: a.workerName || b.workerName,
            salaryIdA: a.id,
            salaryNumberA: a.salaryNumber,
            periodA,
            amountPaidA: Number(a.amountPaid) || 0,
            salaryIdB: b.id,
            salaryNumberB: b.salaryNumber,
            periodB,
            amountPaidB: Number(b.amountPaid) || 0,
            overlapPeriod,
            overlapDays,
            sharedDateLogsCount: candidateLogs.length,
            estimatedDuplicateExposure,
            sharedWorkLogs: candidateLogs.map((l) => ({
              id: l.id,
              date: toYmd(l.date),
              workType: l.workType,
              unitsCount: Number(l.unitsCount) || 0,
              totalEarnings: Number(l.totalEarnings) || 0,
            })),
            status: 'FLAGGED_OVERLAP',
            note: `Historical slips ${a.salaryNumber} and ${b.salaryNumber} overlap by ${overlapDays} day(s) (${overlapPeriod}). Preserved for audit review; not deleted or altered.`,
          });
        }
      }
    }

    const totalDuplicateExposure = cases.reduce(
      (sum, c) => sum + c.estimatedDuplicateExposure,
      0
    );

    return {
      weekStartDay,
      hasIssues: cases.length > 0,
      overlapCount: cases.length,
      flaggedSalaryIds: Array.from(flaggedMap.keys()),
      totalDuplicateExposure,
      cases,
      flaggedMap,
      nonAlignedMap,
    };
  }

  async getPayrollConfigAndAudit() {
    const audit = await this.getOverlapAudit();
    const periods = listConsecutivePayrollPeriods(audit.weekStartDay, 12, 1);

    return {
      payrollWeekStartDay: audit.weekStartDay,
      periods,
      audit: {
        hasIssues: audit.hasIssues,
        overlapCount: audit.overlapCount,
        flaggedSalaryIds: audit.flaggedSalaryIds,
        totalDuplicateExposure: audit.totalDuplicateExposure,
        cases: audit.cases,
      },
    };
  }

  async getAll(query?: {
    workerId?: string;
    paymentStatus?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const audit = await this.getOverlapAudit();

    let list: any[];
    if (dbManager.isUsingPrisma()) {
      const where: any = {};
      if (query?.workerId) where.workerId = query.workerId;
      if (query?.paymentStatus) where.paymentStatus = query.paymentStatus;
      if (query?.startDate) {
        where.weekStartDate = { gte: new Date(`${toYmd(query.startDate)}T00:00:00.000Z`) };
      }
      if (query?.endDate) {
        where.weekEndDate = { lte: new Date(`${toYmd(query.endDate)}T23:59:59.999Z`) };
      }

      list = await prisma.weeklySalary.findMany({
        where,
        include: { worker: true, workLogs: true },
        orderBy: { weekEndDate: 'desc' },
      });
    } else {
      const store = dbManager.getRawStore();
      list = [...store.weeklySalaries];
      if (query?.workerId) {
        list = list.filter((s) => s.workerId === query.workerId);
      }
      if (query?.paymentStatus) {
        list = list.filter((s) => s.paymentStatus === query.paymentStatus);
      }
      if (query?.startDate) {
        const startYmd = toYmd(query.startDate);
        list = list.filter((s) => toYmd(s.weekStartDate) >= startYmd);
      }
      if (query?.endDate) {
        const endYmd = toYmd(query.endDate);
        list = list.filter((s) => toYmd(s.weekEndDate) <= endYmd);
      }

      list = list
        .map((s) => ({
          ...s,
          worker: store.workers.find((w) => w.id === s.workerId),
          workLogs: store.workerWorkLogs.filter((l) => l.salaryId === s.id),
        }))
        .sort((a, b) => new Date(b.weekEndDate).getTime() - new Date(a.weekEndDate).getTime());
    }

    return list.map((s) => {
      const conflicts = audit.flaggedMap.get(s.id) || [];
      const nonAlignedWarning = audit.nonAlignedMap.get(s.id) || null;
      return {
        ...s,
        hasOverlapFlag: conflicts.length > 0,
        overlapConflicts: conflicts,
        nonAlignedWarning,
      };
    });
  }

  async getById(id: string) {
    let salary: any = null;
    if (dbManager.isUsingPrisma()) {
      salary = await prisma.weeklySalary.findUnique({
        where: { id },
        include: { worker: true, workLogs: true },
      });
    } else {
      const store = dbManager.getRawStore();
      const found = store.weeklySalaries.find((s) => s.id === id);
      if (found) {
        salary = {
          ...found,
          worker: store.workers.find((w) => w.id === found.workerId),
          workLogs: store.workerWorkLogs.filter((l) => l.salaryId === found.id),
        };
      }
    }

    if (!salary) return null;

    const audit = await this.getOverlapAudit();
    const conflicts = audit.flaggedMap.get(salary.id) || [];
    return {
      ...salary,
      hasOverlapFlag: conflicts.length > 0,
      overlapConflicts: conflicts,
      nonAlignedWarning: audit.nonAlignedMap.get(salary.id) || null,
    };
  }

  private async buildWorkerPayrollContext(
    workerId: string,
    weekStartDate: string,
    weekEndDate: string
  ) {
    const worker = await workerService.getById(workerId);
    if (!worker) throw new Error('Worker not found');

    const weekStartDay = await this.getConfiguredWeekStartDay();
    const periodValidation = validatePayrollPeriod(weekStartDate, weekEndDate, weekStartDay);
    const normStart = periodValidation.weekStartDate;
    const normEnd = periodValidation.weekEndDate;

    let workerSalaries: any[] = [];
    let workerLogs: any[] = [];
    let workerAdvances: any[] = [];

    if (dbManager.isUsingPrisma()) {
      [workerSalaries, workerLogs, workerAdvances] = await Promise.all([
        prisma.weeklySalary.findMany({
          where: { workerId },
          orderBy: { weekStartDate: 'asc' },
        }),
        prisma.workerWorkLog.findMany({
          where: { workerId },
          orderBy: { date: 'asc' },
        }),
        prisma.workerAdvance.findMany({
          where: { workerId },
          orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
        }),
      ]);
    } else {
      const store = dbManager.getRawStore();
      workerSalaries = store.weeklySalaries
        .filter((s) => s.workerId === workerId)
        .sort((a, b) => new Date(a.weekStartDate).getTime() - new Date(b.weekStartDate).getTime());
      workerLogs = store.workerWorkLogs
        .filter((l) => l.workerId === workerId)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      workerAdvances = store.workerAdvances
        .filter((a) => a.workerId === workerId)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }

    const overlappingStatements = workerSalaries.filter((s) =>
      periodsOverlap(normStart, normEnd, s.weekStartDate, s.weekEndDate)
    );

    const logsInPeriod = workerLogs.filter((l) => {
      const ly = toYmd(l.date);
      return ly >= normStart && ly <= normEnd;
    });

    const eligibleLogs: any[] = [];
    const alreadySettledLogs: any[] = [];

    for (const log of logsInPeriod) {
      if (log.isLocked || log.salaryId) {
        alreadySettledLogs.push({
          ...log,
          settledBySalaryNumber: log.salaryNumber || 'FINALIZED',
          reason: `Locked by ${log.salaryNumber || 'finalized statement'}`,
        });
        continue;
      }

      const logYmd = toYmd(log.date);
      const coveringSlip = workerSalaries.find((s) => {
        const sStart = toYmd(s.weekStartDate);
        const sEnd = toYmd(s.weekEndDate);
        return (
          logYmd >= sStart &&
          logYmd <= sEnd &&
          new Date(log.createdAt).getTime() <= new Date(s.createdAt).getTime()
        );
      });

      if (coveringSlip) {
        alreadySettledLogs.push({
          ...log,
          settledBySalaryNumber: coveringSlip.salaryNumber,
          reason: `Covered by historical slip ${coveringSlip.salaryNumber} (${formatDisplayDate(coveringSlip.weekStartDate)} – ${formatDisplayDate(coveringSlip.weekEndDate)})`,
        });
      } else {
        eligibleLogs.push(log);
      }
    }

    const totalWork = eligibleLogs.reduce((sum, l) => sum + (Number(l.unitsCount) || 0), 0);
    const grossSalary = eligibleLogs.reduce(
      (sum, l) => sum + (Number(l.totalEarnings) || 0),
      0
    );

    // Advance ledger decomposition for the period (prevents double counting advances given this week)
    const totalCurrentOutstanding = Math.max(0, Number(worker.outstandingAdvance) || 0);
    const advancesAfterWeekList = workerAdvances.filter((a) => toYmd(a.date) > normEnd);
    const advancesAfterWeek = advancesAfterWeekList.reduce(
      (sum, a) => sum + (Number(a.remainingAmount ?? a.amount) || 0),
      0
    );
    const relevantDebtThroughWeekEnd = Math.max(0, totalCurrentOutstanding - advancesAfterWeek);

    const advancesInPeriod = workerAdvances.filter((a) => {
      const ay = toYmd(a.date);
      return ay >= normStart && ay <= normEnd;
    });
    const recordedAdvancesInWeekRaw = advancesInPeriod.reduce(
      (sum, a) => sum + (Number(a.remainingAmount ?? a.amount) || 0),
      0
    );
    const recordedAdvancesInWeek = Math.min(relevantDebtThroughWeekEnd, recordedAdvancesInWeekRaw);
    const previousAdvanceBalance = Math.max(0, relevantDebtThroughWeekEnd - recordedAdvancesInWeek);

    return {
      worker,
      weekStartDay,
      periodValidation,
      workerSalaries,
      overlappingStatements,
      logsInPeriod,
      eligibleLogs,
      alreadySettledLogs,
      totalWork,
      grossSalary,
      workerAdvances,
      advancesInPeriod,
      recordedAdvancesInWeek,
      previousAdvanceBalance,
      advancesAfterWeek,
    };
  }

  private evaluatePeriodSettlementEligibility(
    workerName: string,
    periodValidation: ReturnType<typeof validatePayrollPeriod>,
    overlappingStatements: any[],
    eligibleLogs: any[],
    alreadySettledLogs: any[]
  ) {
    const normStart = periodValidation.weekStartDate;
    const normEnd = periodValidation.weekEndDate;
    const exactSlips = overlappingStatements.filter(
      (s) => toYmd(s.weekStartDate) === normStart && toYmd(s.weekEndDate) === normEnd
    );
    const historicalOverlaps = overlappingStatements.filter(
      (s) => toYmd(s.weekStartDate) !== normStart || toYmd(s.weekEndDate) !== normEnd
    );

    if (!periodValidation.valid) {
      return {
        canPay: false,
        rowState: 'INVALID_PERIOD' as const,
        blockingReason: periodValidation.error || 'Invalid weekly payroll period.',
        exactSlips,
        historicalOverlaps,
      };
    }

    // Rule 6: Do NOT block a valid new weekly payment merely because historical overlapping slips exist.
    // Check whether actual work logs for the selected week remain unsettled.
    if (eligibleLogs.length > 0) {
      return {
        canPay: true,
        rowState: 'READY' as const,
        blockingReason: null,
        exactSlips,
        historicalOverlaps,
      };
    }

    // No unsettled work logs remain in this week:
    // If an exact Monday-Sunday slip already exists for this week -> prevent duplicate payout.
    if (exactSlips.length > 0) {
      const latest = exactSlips[exactSlips.length - 1];
      return {
        canPay: false,
        rowState: 'SETTLED' as const,
        blockingReason: `Weekly salary (${latest.salaryNumber}) has already been settled for ${workerName} for ${formatDisplayDate(normStart)} – ${formatDisplayDate(normEnd)} and no new unsettled work logs exist.`,
        exactSlips,
        historicalOverlaps,
      };
    }

    // If historical slips overlap and ALL work logs in this week were already settled in those slips -> block duplicate payout.
    if (alreadySettledLogs.length > 0) {
      const slipRefs = Array.from(
        new Set(alreadySettledLogs.map((l) => l.settledBySalaryNumber))
      ).join(', ');
      return {
        canPay: false,
        rowState: 'ALL_LOGS_SETTLED' as const,
        blockingReason: `All work logs for ${workerName} in ${formatDisplayDate(normStart)} – ${formatDisplayDate(normEnd)} have already been settled in ${slipRefs}.`,
        exactSlips,
        historicalOverlaps,
      };
    }

    // 0 logs and 0 exact slips (e.g. Siva): allow Managing Director to enter manual weekly salary.
    return {
      canPay: true,
      rowState: 'READY' as const,
      blockingReason: null,
      exactSlips,
      historicalOverlaps,
    };
  }

  async previewCalculation(
    workerId: string,
    weekStartDate: string,
    weekEndDate: string,
    _customWork?: number,
    customGross?: number,
    customNewAdvance?: number,
    customAdvanceRecovery?: number
  ) {
    const ctx = await this.buildWorkerPayrollContext(workerId, weekStartDate, weekEndDate);
    const {
      worker,
      weekStartDay,
      periodValidation,
      overlappingStatements,
      eligibleLogs,
      alreadySettledLogs,
      totalWork,
      grossSalary: logsReferenceAmount,
      advancesInPeriod,
      recordedAdvancesInWeek,
      previousAdvanceBalance,
    } = ctx;

    // Pre-fill editable gross salary from actual unsettled work logs unless explicitly overridden
    const grossSalary =
      customGross !== undefined && customGross !== null
        ? Math.max(0, Number(customGross) || 0)
        : logsReferenceAmount;

    const inlineNewAdvance = Math.max(0, Number(customNewAdvance || 0));
    const advancesGivenDuringWeek = recordedAdvancesInWeek + inlineNewAdvance;
    const totalAdvance = previousAdvanceBalance + advancesGivenDuringWeek;
    const maxRecoverableAdvance = Math.min(grossSalary, totalAdvance);

    // IMPORTANT BUSINESS RULE: Never auto-deduct the entire advance balance.
    // Default to 0 so the Managing Director explicitly enters the deduction amount.
    const advanceRecovery =
      customAdvanceRecovery !== undefined && customAdvanceRecovery !== null
        ? Number(customAdvanceRecovery)
        : 0;

    let recoveryValidationError: string | null = null;
    if (Number.isNaN(advanceRecovery) || advanceRecovery < 0) {
      recoveryValidationError = 'Advance deduction amount cannot be negative.';
    } else if (totalAdvance === 0 && advanceRecovery > 0) {
      recoveryValidationError = `${worker.name} has no outstanding advance balance; deduction must be ₹0.`;
    } else if (advanceRecovery > totalAdvance) {
      recoveryValidationError = `Advance deduction (₹${advanceRecovery}) cannot exceed Outstanding Advance Balance (₹${totalAdvance}).`;
    } else if (advanceRecovery > grossSalary) {
      recoveryValidationError = `Advance deduction (₹${advanceRecovery}) cannot exceed Weekly Salary Amount (₹${grossSalary}).`;
    }

    const safeRecovery = recoveryValidationError ? 0 : advanceRecovery;
    const netSalary = Math.max(0, grossSalary - safeRecovery);
    const outstandingAdvance = Math.max(0, totalAdvance - safeRecovery);

    const eligibility = this.evaluatePeriodSettlementEligibility(
      worker.name,
      periodValidation,
      overlappingStatements,
      eligibleLogs,
      alreadySettledLogs
    );

    const conflicts: string[] = [];
    if (!eligibility.canPay && eligibility.blockingReason) {
      conflicts.push(eligibility.blockingReason);
    }
    if (recoveryValidationError) {
      conflicts.push(recoveryValidationError);
    }

    return {
      workerId: worker.id,
      workerName: worker.name,
      workerType: worker.workerType,
      wageCalculationType: worker.wageCalculationType,
      defaultRate: worker.defaultRate,
      payrollWeekStartDay: weekStartDay,
      weekStartDate: periodValidation.weekStartDate,
      weekEndDate: periodValidation.weekEndDate,
      periodLabel: `${formatDisplayDate(periodValidation.weekStartDate)} – ${formatDisplayDate(periodValidation.weekEndDate)}`,
      periodValid: periodValidation.valid,
      suggestedPeriod: periodValidation.suggestedPeriod,
      hasConflict: conflicts.length > 0,
      conflictMessage: conflicts[0] || null,
      conflicts,
      overlappingStatements: overlappingStatements.map((s) => ({
        id: s.id,
        salaryNumber: s.salaryNumber,
        weekStartDate: toYmd(s.weekStartDate),
        weekEndDate: toYmd(s.weekEndDate),
        period: `${formatDisplayDate(s.weekStartDate)} – ${formatDisplayDate(s.weekEndDate)}`,
        grossSalary: s.grossSalary,
        amountPaid: s.amountPaid,
        paymentStatus: s.paymentStatus,
      })),
      eligibleLogs: eligibleLogs.map((l) => ({
        id: l.id,
        date: toYmd(l.date),
        workType: l.workType,
        unitsCount: Number(l.unitsCount) || 0,
        rateApplied: Number(l.rateApplied) || 0,
        totalEarnings: Number(l.totalEarnings) || 0,
        notes: l.notes || '',
      })),
      alreadySettledLogs: alreadySettledLogs.map((l) => ({
        id: l.id,
        date: toYmd(l.date),
        workType: l.workType,
        unitsCount: Number(l.unitsCount) || 0,
        totalEarnings: Number(l.totalEarnings) || 0,
        settledBySalaryNumber: l.settledBySalaryNumber,
        reason: l.reason,
      })),
      advancesInPeriod: advancesInPeriod.map((a) => ({
        id: a.id,
        advanceNumber: a.advanceNumber,
        date: toYmd(a.date),
        amount: Number(a.amount) || 0,
        remainingAmount: Number(a.remainingAmount ?? a.amount) || 0,
        paymentMethod: a.paymentMethod || 'CASH',
        reason: a.reason || a.notes || '',
      })),
      logsCount: eligibleLogs.length,
      settledLogsCount: alreadySettledLogs.length,
      totalWork,
      grossSalary,
      workLogsReferenceAmount: logsReferenceAmount,
      previousAdvanceBalance,
      previousOutstandingAdvance: previousAdvanceBalance,
      recordedAdvancesInWeek,
      inlineNewAdvance,
      advancesGivenDuringWeek,
      newAdvance: advancesGivenDuringWeek,
      totalAdvance,
      totalOutstandingAdvance: totalAdvance,
      maxRecoverableAdvance,
      advanceRecovery: safeRecovery,
      advanceDeduction: safeRecovery,
      netSalary,
      netSalaryPayable: netSalary,
      outstandingAdvance,
      remainingAdvanceBalance: outstandingAdvance,
      recoveryValidationError,
    };
  }

  async getWorkerSalaryDetails(workerId: string, weekStartDate: string, weekEndDate: string) {
    const ctx = await this.buildWorkerPayrollContext(workerId, weekStartDate, weekEndDate);
    const {
      worker,
      weekStartDay,
      periodValidation,
      workerSalaries,
      overlappingStatements,
      logsInPeriod,
      eligibleLogs,
      alreadySettledLogs,
      totalWork,
      grossSalary: unsettledEarnings,
      workerAdvances,
      advancesInPeriod,
      recordedAdvancesInWeek,
      previousAdvanceBalance,
    } = ctx;

    const eligibility = this.evaluatePeriodSettlementEligibility(
      worker.name,
      periodValidation,
      overlappingStatements,
      eligibleLogs,
      alreadySettledLogs
    );

    const eligibleIdSet = new Set(eligibleLogs.map((l) => l.id));
    const settledMap = new Map(alreadySettledLogs.map((l) => [l.id, l.settledBySalaryNumber]));

    const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dailyWorkRecords = logsInPeriod.map((l) => {
      const ymd = toYmd(l.date);
      const dt = new Date(`${ymd}T00:00:00.000Z`);
      const isUnsettled = eligibleIdSet.has(l.id);
      return {
        id: l.id,
        date: ymd,
        dayName: SHORT_DAYS[dt.getUTCDay()] || '',
        workType: l.workType,
        unitsCount: Number(l.unitsCount) || 0,
        rateApplied: Number(l.rateApplied) || 0,
        totalEarnings: Number(l.totalEarnings) || 0,
        notes: l.notes || '',
        isSettled: !isUnsettled,
        settledBySalaryNumber: isUnsettled ? null : settledMap.get(l.id) || l.salaryNumber || 'SETTLED',
      };
    });

    const settledUnits = alreadySettledLogs.reduce((s, l) => s + (Number(l.unitsCount) || 0), 0);
    const settledEarnings = alreadySettledLogs.reduce(
      (s, l) => s + (Number(l.totalEarnings) || 0),
      0
    );

    const audit = await this.getOverlapAudit();

    // Actual historical salary & advance records (never invented or altered)
    const salaryHistoryItems = workerSalaries.map((s) => ({
      id: `sal-${s.id}`,
      recordId: s.id,
      entryType: 'SALARY' as const,
      referenceNumber: s.salaryNumber,
      sortDate: toYmd(s.weekEndDate),
      sortTs: new Date(s.createdAt).getTime(),
      dateOrWeek: `${formatDisplayDate(s.weekStartDate)} – ${formatDisplayDate(s.weekEndDate)}`,
      salaryEarned: Number(s.grossSalary) || 0,
      salaryPaid: Number(s.amountPaid) || 0,
      remainingSalary: Number(s.remainingSalary) || 0,
      advanceGiven: Number(s.newAdvance) || 0,
      advanceDeducted: Number(s.advanceDeduction) || 0,
      remainingAdvance: Number(s.outstandingAdvance) || 0,
      paymentMethod: s.paymentMethod || 'CASH',
      paymentStatus: s.paymentStatus || 'PAID',
      hasOverlapFlag: (audit.flaggedMap.get(s.id) || []).length > 0,
      details: s,
    }));

    const advanceHistoryItems = workerAdvances.map((a) => ({
      id: `adv-${a.id}`,
      recordId: a.id,
      entryType: 'ADVANCE' as const,
      referenceNumber: a.advanceNumber,
      sortDate: toYmd(a.date),
      sortTs: new Date(a.createdAt).getTime(),
      dateOrWeek: formatDisplayDate(a.date),
      salaryEarned: null,
      salaryPaid: null,
      remainingSalary: null,
      advanceGiven: Number(a.amount) || 0,
      advanceDeducted: null,
      remainingAdvance: Number(a.remainingAmount ?? a.amount) || 0,
      paymentMethod: a.paymentMethod || 'CASH',
      paymentStatus: a.status || 'PENDING_DEDUCTION',
      hasOverlapFlag: false,
      details: a,
    }));

    const historyRows = [...salaryHistoryItems, ...advanceHistoryItems].sort((a, b) => {
      if (b.sortDate !== a.sortDate) return b.sortDate.localeCompare(a.sortDate);
      return b.sortTs - a.sortTs;
    });

    const totalOutstandingAdvance = previousAdvanceBalance + recordedAdvancesInWeek;

    return {
      worker: {
        id: worker.id,
        name: worker.name,
        phone: worker.phone,
        workerType: worker.workerType,
        wageCalculationType: worker.wageCalculationType,
        defaultRate: Number(worker.defaultRate) || 0,
        outstandingAdvance: Number(worker.outstandingAdvance) || 0,
        status: worker.status,
      },
      period: {
        payrollWeekStartDay: weekStartDay,
        weekStartDate: periodValidation.weekStartDate,
        weekEndDate: periodValidation.weekEndDate,
        periodLabel: `${formatDisplayDate(periodValidation.weekStartDate)} – ${formatDisplayDate(periodValidation.weekEndDate)}`,
        periodValid: periodValidation.valid,
      },
      dailyWorkRecords,
      earningsSummary: {
        unsettledLogsCount: eligibleLogs.length,
        unsettledUnits: totalWork,
        unsettledEarnings,
        settledLogsCount: alreadySettledLogs.length,
        settledUnits,
        settledEarnings,
        totalLogsInWeek: logsInPeriod.length,
        totalUnitsInWeek: totalWork + settledUnits,
        totalEarningsInWeek: unsettledEarnings + settledEarnings,
      },
      advanceSummary: {
        previousOutstandingAdvance: previousAdvanceBalance,
        advancesGivenThisWeek: recordedAdvancesInWeek,
        totalOutstandingAdvance,
        advancesInPeriod: advancesInPeriod.map((a) => ({
          id: a.id,
          advanceNumber: a.advanceNumber,
          date: toYmd(a.date),
          amount: Number(a.amount) || 0,
          remainingAmount: Number(a.remainingAmount ?? a.amount) || 0,
          paymentMethod: a.paymentMethod || 'CASH',
          notes: a.notes || a.reason || '',
        })),
      },
      settlementState: {
        rowState: eligibility.rowState,
        canPayNewSalary: eligibility.canPay,
        blockingReason: eligibility.blockingReason,
        settledSlipsInWeek: eligibility.exactSlips,
        historicalOverlappingSlips: eligibility.historicalOverlaps.map((s) => ({
          id: s.id,
          salaryNumber: s.salaryNumber,
          period: `${formatDisplayDate(s.weekStartDate)} – ${formatDisplayDate(s.weekEndDate)}`,
          grossSalary: s.grossSalary,
          amountPaid: s.amountPaid,
          paymentStatus: s.paymentStatus,
        })),
      },
      eligibleWorkLogIds: eligibleLogs.map((l) => l.id),
      historyRows,
    };
  }

  async getWeeklyPayrollSheet(weekStartDate: string, weekEndDate: string) {
    const weekStartDay = await this.getConfiguredWeekStartDay();
    const periodValidation = validatePayrollPeriod(weekStartDate, weekEndDate, weekStartDay);
    const workers = await workerService.getAll();

    const rows = await Promise.all(
      workers.map(async (w: any) => {
        const ctx = await this.buildWorkerPayrollContext(
          w.id,
          periodValidation.weekStartDate,
          periodValidation.weekEndDate
        );

        const eligibility = this.evaluatePeriodSettlementEligibility(
          w.name,
          periodValidation,
          ctx.overlappingStatements,
          ctx.eligibleLogs,
          ctx.alreadySettledLogs
        );

        const latestExactSlip =
          eligibility.exactSlips.length > 0
            ? eligibility.exactSlips[eligibility.exactSlips.length - 1]
            : null;

        if (eligibility.rowState === 'SETTLED' && latestExactSlip) {
          return {
            workerId: w.id,
            workerName: w.name,
            workerType: w.workerType,
            wageCalculationType: w.wageCalculationType,
            defaultRate: w.defaultRate,
            status: w.status,
            weekStartDate: periodValidation.weekStartDate,
            weekEndDate: periodValidation.weekEndDate,
            periodLabel: `${formatDisplayDate(periodValidation.weekStartDate)} – ${formatDisplayDate(periodValidation.weekEndDate)}`,
            rowState: 'SETTLED' as const,
            settledSalary: latestExactSlip,
            priorSlipsInWeek: eligibility.exactSlips,
            salaryNumber: latestExactSlip.salaryNumber,
            totalWork: Number(latestExactSlip.totalWork) || 0,
            grossEarnedSalary: Number(latestExactSlip.grossSalary) || 0,
            previousAdvanceBalance: Number(latestExactSlip.previousOutstandingAdvance) || 0,
            advancesGivenDuringWeek: Number(latestExactSlip.newAdvance) || 0,
            totalOutstandingAdvance: Number(latestExactSlip.totalAdvance) || 0,
            maxRecoverableAdvance: 0,
            advanceRecovery: Number(latestExactSlip.advanceDeduction) || 0,
            netSalaryPayable: Number(latestExactSlip.netSalary) || 0,
            salaryPaid: Number(latestExactSlip.amountPaid) || 0,
            remainingSalary: Number(latestExactSlip.remainingSalary) || 0,
            remainingAdvanceBalance: Number(w.outstandingAdvance) || 0,
            paymentStatus: latestExactSlip.paymentStatus,
            eligibleLogs: [],
            advancesInPeriod: ctx.advancesInPeriod.map((a) => ({
              id: a.id,
              advanceNumber: a.advanceNumber,
              date: toYmd(a.date),
              amount: Number(a.amount) || 0,
              paymentMethod: a.paymentMethod || 'CASH',
            })),
            conflictMessage: null,
          };
        }

        const totalOutstandingAdvance =
          ctx.previousAdvanceBalance + ctx.recordedAdvancesInWeek;
        const maxRecoverableAdvance = Math.min(ctx.grossSalary, totalOutstandingAdvance);

        return {
          workerId: w.id,
          workerName: w.name,
          workerType: w.workerType,
          wageCalculationType: w.wageCalculationType,
          defaultRate: w.defaultRate,
          status: w.status,
          weekStartDate: periodValidation.weekStartDate,
          weekEndDate: periodValidation.weekEndDate,
          periodLabel: `${formatDisplayDate(periodValidation.weekStartDate)} – ${formatDisplayDate(periodValidation.weekEndDate)}`,
          rowState: eligibility.rowState,
          settledSalary: latestExactSlip,
          priorSlipsInWeek: eligibility.exactSlips,
          salaryNumber: latestExactSlip?.salaryNumber || null,
          totalWork: ctx.totalWork,
          grossEarnedSalary: ctx.grossSalary,
          previousAdvanceBalance: ctx.previousAdvanceBalance,
          advancesGivenDuringWeek: ctx.recordedAdvancesInWeek,
          totalOutstandingAdvance,
          maxRecoverableAdvance,
          advanceRecovery: 0,
          netSalaryPayable: ctx.grossSalary,
          salaryPaid: latestExactSlip ? Number(latestExactSlip.amountPaid) || 0 : 0,
          remainingSalary: ctx.grossSalary,
          remainingAdvanceBalance: Number(w.outstandingAdvance) || totalOutstandingAdvance,
          paymentStatus:
            eligibility.rowState === 'ALL_LOGS_SETTLED'
              ? 'SETTLED'
              : ctx.eligibleLogs.length > 0
              ? 'UNSETTLED'
              : 'PENDING',
          eligibleLogs: ctx.eligibleLogs.map((l) => ({
            id: l.id,
            date: toYmd(l.date),
            workType: l.workType,
            unitsCount: Number(l.unitsCount) || 0,
            rateApplied: Number(l.rateApplied) || 0,
            totalEarnings: Number(l.totalEarnings) || 0,
            notes: l.notes || '',
          })),
          advancesInPeriod: ctx.advancesInPeriod.map((a) => ({
            id: a.id,
            advanceNumber: a.advanceNumber,
            date: toYmd(a.date),
            amount: Number(a.amount) || 0,
            paymentMethod: a.paymentMethod || 'CASH',
          })),
          conflictMessage: eligibility.blockingReason,
        };
      })
    );

    return {
      payrollWeekStartDay: weekStartDay,
      weekStartDate: periodValidation.weekStartDate,
      weekEndDate: periodValidation.weekEndDate,
      periodLabel: `${formatDisplayDate(periodValidation.weekStartDate)} – ${formatDisplayDate(periodValidation.weekEndDate)}`,
      periodValid: periodValidation.valid,
      periodError: periodValidation.error || null,
      rows: rows.filter(
        (r) =>
          r.status === 'ACTIVE' ||
          r.grossEarnedSalary > 0 ||
          r.settledSalary !== null ||
          r.totalOutstandingAdvance > 0
      ),
    };
  }

  /**
   * Read-only consolidated unsettled salary view across ALL consecutive payroll weeks.
   * Preserves every original Monday–Sunday week record and salary locking rule.
   * Never merges, alters, or deletes database records.
   */
  async getConsolidatedUnsettledSalaries() {
    const weekStartDay = await this.getConfiguredWeekStartDay();
    const currentWeekPeriod = getPayrollWeekForDate(new Date(), weekStartDay);
    const workers = await workerService.getAll();

    let allSalaries: any[] = [];
    let allWorkLogs: any[] = [];
    let allAdvances: any[] = [];

    if (dbManager.isUsingPrisma()) {
      [allSalaries, allWorkLogs, allAdvances] = await Promise.all([
        prisma.weeklySalary.findMany({
          include: { workLogs: true },
          orderBy: [{ weekEndDate: 'desc' }, { createdAt: 'desc' }],
        }),
        prisma.workerWorkLog.findMany({
          orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
        }),
        prisma.workerAdvance.findMany({
          orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
        }),
      ]);
    } else {
      const store = dbManager.getRawStore();
      allSalaries = store.weeklySalaries
        .map((s) => ({
          ...s,
          workLogs: store.workerWorkLogs.filter((l) => l.salaryId === s.id),
        }))
        .sort((a, b) => new Date(b.weekEndDate).getTime() - new Date(a.weekEndDate).getTime());
      allWorkLogs = [...store.workerWorkLogs].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      );
      allAdvances = [...store.workerAdvances].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      );
    }

    const audit = await this.getOverlapAudit();
    const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

    // Group raw records by workerId to avoid N+1 remote DB queries
    const salariesByWorker = new Map<string, any[]>();
    for (const s of allSalaries) {
      const list = salariesByWorker.get(s.workerId) || [];
      list.push(s);
      salariesByWorker.set(s.workerId, list);
    }

    const logsByWorker = new Map<string, any[]>();
    for (const l of allWorkLogs) {
      const list = logsByWorker.get(l.workerId) || [];
      list.push(l);
      logsByWorker.set(l.workerId, list);
    }

    const advancesByWorker = new Map<string, any[]>();
    for (const a of allAdvances) {
      const list = advancesByWorker.get(a.workerId) || [];
      list.push(a);
      advancesByWorker.set(a.workerId, list);
    }

    const rows = workers.map((w: any) => {
      const workerSalaries = (salariesByWorker.get(w.id) || []).slice().sort((a, b) => {
        const diff = new Date(a.weekStartDate).getTime() - new Date(b.weekStartDate).getTime();
        if (diff !== 0) return diff;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
      const workerLogs = logsByWorker.get(w.id) || [];
      const workerAdvances = advancesByWorker.get(w.id) || [];

      // Deduplicate and apply exact same locking/coverage check as buildWorkerPayrollContext
      const seenLogIds = new Set<string>();
      const unsettledLogs: any[] = [];
      let settledLogsCount = 0;

      for (const log of workerLogs) {
        if (seenLogIds.has(log.id)) continue;
        seenLogIds.add(log.id);

        if (log.isLocked || log.salaryId) {
          settledLogsCount += 1;
          continue;
        }

        const logYmd = toYmd(log.date);
        const coveringSlip = workerSalaries.find((s) => {
          const sStart = toYmd(s.weekStartDate);
          const sEnd = toYmd(s.weekEndDate);
          return (
            logYmd >= sStart &&
            logYmd <= sEnd &&
            new Date(log.createdAt).getTime() <= new Date(s.createdAt).getTime()
          );
        });

        if (coveringSlip) {
          settledLogsCount += 1;
        } else {
          unsettledLogs.push(log);
        }
      }

      // Group unsettled logs into consecutive Monday–Sunday payroll week buckets
      const weekBuckets = new Map<
        string,
        {
          weekStartDate: string;
          weekEndDate: string;
          periodLabel: string;
          isCurrentWeek: boolean;
          unitsCount: number;
          earnedAmount: number;
          logsCount: number;
          workLogs: any[];
          advancesInWeek: any[];
          existingSlipsInWeek: any[];
        }
      >();

      for (const log of unsettledLogs) {
        const ymd = toYmd(log.date);
        const week = getPayrollWeekForDate(ymd, weekStartDay);
        const dt = new Date(`${ymd}T00:00:00.000Z`);
        const dayName = SHORT_DAYS[dt.getUTCDay()] || '';

        let bucket = weekBuckets.get(week.weekStartDate);
        if (!bucket) {
          const existingSlipsInWeek = workerSalaries
            .filter((s) =>
              periodsOverlap(week.weekStartDate, week.weekEndDate, s.weekStartDate, s.weekEndDate)
            )
            .map((s) => ({
              id: s.id,
              salaryNumber: s.salaryNumber,
              weekStartDate: toYmd(s.weekStartDate),
              weekEndDate: toYmd(s.weekEndDate),
              periodLabel: `${formatDisplayDate(s.weekStartDate)} – ${formatDisplayDate(s.weekEndDate)}`,
              grossSalary: Number(s.grossSalary) || 0,
              amountPaid: Number(s.amountPaid) || 0,
              remainingSalary: Number(s.remainingSalary) || 0,
              paymentStatus: s.paymentStatus,
            }));

          const advancesInWeek = workerAdvances
            .filter((a) => {
              const ay = toYmd(a.date);
              return ay >= week.weekStartDate && ay <= week.weekEndDate;
            })
            .map((a) => ({
              id: a.id,
              advanceNumber: a.advanceNumber,
              date: toYmd(a.date),
              amount: Number(a.amount) || 0,
              remainingAmount: Number(a.remainingAmount ?? a.amount) || 0,
              paymentMethod: a.paymentMethod || 'CASH',
              notes: a.notes || a.reason || '',
            }));

          bucket = {
            weekStartDate: week.weekStartDate,
            weekEndDate: week.weekEndDate,
            periodLabel: `${formatDisplayDate(week.weekStartDate)} – ${formatDisplayDate(week.weekEndDate)}`,
            isCurrentWeek: week.isCurrentWeek,
            unitsCount: 0,
            earnedAmount: 0,
            logsCount: 0,
            workLogs: [],
            advancesInWeek,
            existingSlipsInWeek,
          };
          weekBuckets.set(week.weekStartDate, bucket);
        }

        const units = Number(log.unitsCount) || 0;
        const earned = Number(log.totalEarnings) || 0;
        bucket.unitsCount = round2(bucket.unitsCount + units);
        bucket.earnedAmount = round2(bucket.earnedAmount + earned);
        bucket.logsCount += 1;
        bucket.workLogs.push({
          id: log.id,
          date: ymd,
          dayName,
          workType: log.workType,
          unitsCount: units,
          rateApplied: Number(log.rateApplied) || 0,
          totalEarnings: earned,
          notes: log.notes || '',
        });
      }

      const unsettledWeeks = Array.from(weekBuckets.values()).sort((a, b) =>
        a.weekStartDate.localeCompare(b.weekStartDate)
      );

      // Existing partial / pending salary statements (never double-counted with unsettled work logs)
      const unpaidSlips = workerSalaries
        .filter((s) => Number(s.remainingSalary) > 0)
        .map((s) => ({
          ...s,
          periodLabel: `${formatDisplayDate(s.weekStartDate)} – ${formatDisplayDate(s.weekEndDate)}`,
          hasOverlapFlag: (audit.flaggedMap.get(s.id) || []).length > 0,
        }));

      const latestSlip =
        workerSalaries.length > 0
          ? {
              ...workerSalaries[workerSalaries.length - 1],
              periodLabel: `${formatDisplayDate(workerSalaries[workerSalaries.length - 1].weekStartDate)} – ${formatDisplayDate(workerSalaries[workerSalaries.length - 1].weekEndDate)}`,
            }
          : null;

      const unsettledWorkUnits = round2(
        unsettledLogs.reduce((sum, l) => sum + (Number(l.unitsCount) || 0), 0)
      );
      const unsettledWorkEarnings = round2(
        unsettledLogs.reduce((sum, l) => sum + (Number(l.totalEarnings) || 0), 0)
      );
      const unpaidSlipsBalance = round2(
        unpaidSlips.reduce((sum, s) => sum + (Number(s.remainingSalary) || 0), 0)
      );
      const totalUnsettledSalary = round2(unsettledWorkEarnings + unpaidSlipsBalance);
      const outstandingAdvance = Math.max(0, round2(Number(w.outstandingAdvance) || 0));
      const hasUnsettledSalary = unsettledLogs.length > 0 || unpaidSlips.length > 0;

      const salaryStatus:
        | 'UNSETTLED_AND_PARTIAL'
        | 'UNSETTLED'
        | 'PARTIAL_DUE'
        | 'SETTLED'
        | 'NO_PENDING' =
        unsettledLogs.length > 0 && unpaidSlips.length > 0
          ? 'UNSETTLED_AND_PARTIAL'
          : unsettledLogs.length > 0
          ? 'UNSETTLED'
          : unpaidSlips.length > 0
          ? 'PARTIAL_DUE'
          : workerSalaries.length > 0
          ? 'SETTLED'
          : 'NO_PENDING';

      // Full actual salary & advance history for this worker (preserved intact)
      const salaryHistoryItems = workerSalaries.map((s) => ({
        id: `sal-${s.id}`,
        recordId: s.id,
        entryType: 'SALARY' as const,
        referenceNumber: s.salaryNumber,
        sortDate: toYmd(s.weekEndDate),
        sortTs: new Date(s.createdAt).getTime(),
        dateOrWeek: `${formatDisplayDate(s.weekStartDate)} – ${formatDisplayDate(s.weekEndDate)}`,
        salaryEarned: Number(s.grossSalary) || 0,
        salaryPaid: Number(s.amountPaid) || 0,
        remainingSalary: Number(s.remainingSalary) || 0,
        advanceGiven: Number(s.newAdvance) || 0,
        advanceDeducted: Number(s.advanceDeduction) || 0,
        remainingAdvance: Number(s.outstandingAdvance) || 0,
        paymentMethod: s.paymentMethod || 'CASH',
        paymentStatus: s.paymentStatus || 'PAID',
        hasOverlapFlag: (audit.flaggedMap.get(s.id) || []).length > 0,
      }));

      const advanceHistoryItems = workerAdvances.map((a) => ({
        id: `adv-${a.id}`,
        recordId: a.id,
        entryType: 'ADVANCE' as const,
        referenceNumber: a.advanceNumber,
        sortDate: toYmd(a.date),
        sortTs: new Date(a.createdAt).getTime(),
        dateOrWeek: formatDisplayDate(a.date),
        salaryEarned: null,
        salaryPaid: null,
        remainingSalary: null,
        advanceGiven: Number(a.amount) || 0,
        advanceDeducted: null,
        remainingAdvance: Number(a.remainingAmount ?? a.amount) || 0,
        paymentMethod: a.paymentMethod || 'CASH',
        paymentStatus: a.status || 'PENDING_DEDUCTION',
        hasOverlapFlag: false,
      }));

      const historyRows = [...salaryHistoryItems, ...advanceHistoryItems].sort((a, b) => {
        if (b.sortDate !== a.sortDate) return b.sortDate.localeCompare(a.sortDate);
        return b.sortTs - a.sortTs;
      });

      return {
        workerId: w.id,
        workerName: w.name,
        phone: w.phone || '',
        workerType: w.workerType,
        wageCalculationType: w.wageCalculationType,
        defaultRate: Number(w.defaultRate) || 0,
        status: w.status,
        unsettledLogsCount: unsettledLogs.length,
        settledLogsCount,
        unsettledWeeksCount: unsettledWeeks.length,
        unsettledWorkUnits,
        unsettledWorkEarnings,
        unpaidSlipsCount: unpaidSlips.length,
        unpaidSlipsBalance,
        totalUnsettledSalary,
        outstandingAdvance,
        hasUnsettledSalary,
        salaryStatus,
        unsettledWeeks,
        unpaidSlips,
        latestSlip,
        historyRows,
        totalSlipsCount: workerSalaries.length,
      };
    });

    const visibleRows = rows.filter(
      (r) =>
        r.hasUnsettledSalary ||
        r.status === 'ACTIVE' ||
        r.outstandingAdvance > 0 ||
        r.totalSlipsCount > 0
    );

    const unsettledRows = visibleRows.filter((r) => r.hasUnsettledSalary);

    const totalWorkersWithUnsettledSalary = unsettledRows.length;
    const totalUnsettledWorkDays = round2(
      unsettledRows
        .filter((r) => r.wageCalculationType !== 'PUDI_COUNT')
        .reduce((sum, r) => sum + r.unsettledWorkUnits, 0)
    );
    const totalUnsettledPieceUnits = round2(
      unsettledRows
        .filter((r) => r.wageCalculationType === 'PUDI_COUNT')
        .reduce((sum, r) => sum + r.unsettledWorkUnits, 0)
    );
    const totalUnsettledWorkEarnings = round2(
      unsettledRows.reduce((sum, r) => sum + r.unsettledWorkEarnings, 0)
    );
    const totalUnpaidSlipsBalance = round2(
      unsettledRows.reduce((sum, r) => sum + r.unpaidSlipsBalance, 0)
    );
    const totalPendingSalary = round2(
      unsettledRows.reduce((sum, r) => sum + r.totalUnsettledSalary, 0)
    );
    const totalOutstandingAdvance = round2(
      visibleRows.reduce((sum, r) => sum + r.outstandingAdvance, 0)
    );

    // Sort unsettled workers first (highest pending first), then alphabetically
    visibleRows.sort((a, b) => {
      if (a.hasUnsettledSalary !== b.hasUnsettledSalary) {
        return a.hasUnsettledSalary ? -1 : 1;
      }
      if (b.totalUnsettledSalary !== a.totalUnsettledSalary) {
        return b.totalUnsettledSalary - a.totalUnsettledSalary;
      }
      return a.workerName.localeCompare(b.workerName);
    });

    return {
      payrollWeekStartDay: weekStartDay,
      currentWeekPeriod: {
        weekStartDate: currentWeekPeriod.weekStartDate,
        weekEndDate: currentWeekPeriod.weekEndDate,
        periodLabel: `${formatDisplayDate(currentWeekPeriod.weekStartDate)} – ${formatDisplayDate(currentWeekPeriod.weekEndDate)}`,
      },
      summary: {
        totalWorkersWithUnsettledSalary,
        totalUnsettledWorkDays,
        totalUnsettledPieceUnits,
        totalUnsettledWorkEarnings,
        totalUnpaidSlipsBalance,
        totalPendingSalary,
        totalOutstandingAdvance,
      },
      rows: visibleRows,
      audit: {
        hasIssues: audit.hasIssues,
        overlapCount: audit.overlapCount,
        flaggedSalaryIds: audit.flaggedSalaryIds,
        totalDuplicateExposure: audit.totalDuplicateExposure,
        cases: audit.cases,
      },
    };
  }

  private async generateNextSalaryNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `SAL-${year}-`;
    let numbers: string[] = [];

    if (dbManager.isUsingPrisma()) {
      const existing = await prisma.weeklySalary.findMany({
        select: { salaryNumber: true },
      });
      numbers = existing.map((x) => x.salaryNumber);
    } else {
      numbers = dbManager.getRawStore().weeklySalaries.map((x) => x.salaryNumber);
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

  private async generateNextAdvanceNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `ADV-${year}-`;
    let numbers: string[] = [];

    if (dbManager.isUsingPrisma()) {
      const existing = await prisma.workerAdvance.findMany({
        select: { advanceNumber: true },
      });
      numbers = existing.map((x) => x.advanceNumber);
    } else {
      numbers = dbManager.getRawStore().workerAdvances.map((x) => x.advanceNumber);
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

  /**
   * Generates an expenseNumber guaranteed not to collide with existing rows
   * in Expense (e.g. if orphaned EXP-SAL-* rows remain after clearing salaries
   * or during partial balance settlements).
   */
  private async generateUniqueSalaryExpenseNumber(
    client: { expense: { findMany: (args: any) => Promise<Array<{ expenseNumber: string }>> } },
    salaryNumber: string,
    preferSuffix = false
  ): Promise<string> {
    const base = `EXP-SAL-${salaryNumber}`;
    const existing = await client.expense.findMany({
      where: { expenseNumber: { startsWith: base } },
      select: { expenseNumber: true },
    });
    const used = new Set(existing.map((e) => e.expenseNumber));

    if (!preferSuffix && !used.has(base)) {
      return base;
    }

    let seq = 2;
    while (used.has(`${base}-${seq}`)) {
      seq += 1;
    }
    return `${base}-${seq}`;
  }

  private generateUniqueSalaryExpenseNumberJson(
    expenses: Array<{ expenseNumber: string }>,
    salaryNumber: string,
    preferSuffix = false
  ): string {
    const base = `EXP-SAL-${salaryNumber}`;
    const used = new Set(expenses.map((e) => e.expenseNumber));

    if (!preferSuffix && !used.has(base)) {
      return base;
    }

    let seq = 2;
    while (used.has(`${base}-${seq}`)) {
      seq += 1;
    }
    return `${base}-${seq}`;
  }

  async generateWeeklySalary(data: {
    workerId: string;
    weekStartDate: string;
    weekEndDate: string;
    totalWork?: number;
    grossSalary?: number;
    newAdvance?: number;
    advanceRecovery?: number;
    advanceDeduction?: number;
    amountPaid?: number;
    paymentMethod?: string;
    paymentStatus?: string;
    notes?: string;
    workLogIds?: string[];
  }) {
    const ctx = await this.buildWorkerPayrollContext(
      data.workerId,
      data.weekStartDate,
      data.weekEndDate
    );
    const {
      worker,
      periodValidation,
      overlappingStatements,
      eligibleLogs,
      alreadySettledLogs,
      workerAdvances,
      recordedAdvancesInWeek,
      previousAdvanceBalance,
      advancesAfterWeek,
    } = ctx;

    const eligibility = this.evaluatePeriodSettlementEligibility(
      worker.name,
      periodValidation,
      overlappingStatements,
      eligibleLogs,
      alreadySettledLogs
    );

    // 1. Validate aligned 7-day consecutive payroll period & work-log settlement eligibility
    if (!eligibility.canPay) {
      if (eligibility.rowState === 'INVALID_PERIOD') {
        throw new Error(eligibility.blockingReason || 'Invalid weekly payroll period.');
      }
      throw new ConflictError(
        eligibility.blockingReason || 'Duplicate payout blocked: work logs already settled.'
      );
    }

    // 2. Reject if any requested workLogIds are already locked or invalid
    let selectedLogs = eligibleLogs;
    if (data.workLogIds && data.workLogIds.length > 0) {
      const requestedSet = new Set(data.workLogIds);
      const lockedRequested = alreadySettledLogs.filter((l) => requestedSet.has(l.id));
      if (lockedRequested.length > 0) {
        const slipRefs = Array.from(
          new Set(lockedRequested.map((l) => l.settledBySalaryNumber))
        ).join(', ');
        throw new ConflictError(
          `Duplicate payout blocked: ${lockedRequested.length} selected work log(s) are already locked in salary statement(s): ${slipRefs}.`
        );
      }
      selectedLogs = eligibleLogs.filter((l) => requestedSet.has(l.id));
    }

    // 4. Optional work-log locking: if explicit workLogIds were locked/rejected above we already threw.
    // Do NOT require work logs for manual Weekly Salary Amount entry (supports both Male & Female workers with or without logs).

    // 5. Use Managing Director's manually entered Weekly Salary Amount when supplied, or fallback to logs reference
    const logsTotalWork = selectedLogs.reduce((sum, l) => sum + (Number(l.unitsCount) || 0), 0);
    const logsTotalEarnings = selectedLogs.reduce(
      (sum, l) => sum + (Number(l.totalEarnings) || 0),
      0
    );

    const grossSalary =
      data.grossSalary !== undefined && data.grossSalary !== null
        ? Number(data.grossSalary)
        : logsTotalEarnings;

    if (Number.isNaN(grossSalary) || grossSalary <= 0) {
      throw new Error('Weekly Salary Amount must be greater than zero.');
    }

    const totalWork =
      data.totalWork !== undefined && data.totalWork !== null
        ? Number(data.totalWork)
        : logsTotalWork;

    const inlineNewAdvance = Math.max(0, Number(data.newAdvance || 0));
    const advancesGivenDuringWeek = recordedAdvancesInWeek + inlineNewAdvance;
    const totalAdvance = previousAdvanceBalance + advancesGivenDuringWeek;

    // Editable Advance Recovery chosen by Managing Director (defaults to 0, NEVER auto-deducts full balance)
    const rawRecovery =
      data.advanceRecovery !== undefined
        ? data.advanceRecovery
        : data.advanceDeduction !== undefined
        ? data.advanceDeduction
        : 0;
    const advanceDeduction = Number(rawRecovery);

    if (Number.isNaN(advanceDeduction) || advanceDeduction < 0) {
      throw new Error('Advance recovery amount cannot be negative.');
    }
    if (totalAdvance === 0 && advanceDeduction > 0) {
      throw new Error(
        `${worker.name} has ₹0 outstanding advance balance. Advance recovery must be ₹0.`
      );
    }
    if (advanceDeduction > totalAdvance) {
      throw new Error(
        `Advance recovery (₹${advanceDeduction}) cannot exceed Total Outstanding Advance (₹${totalAdvance}).`
      );
    }
    if (advanceDeduction > grossSalary) {
      throw new Error(
        `Advance recovery (₹${advanceDeduction}) cannot exceed Gross Earned Salary (₹${grossSalary}).`
      );
    }

    // Net Salary Payable = Gross Earned Salary - Advance Recovery This Week
    const netSalary = Math.max(0, grossSalary - advanceDeduction);
    // Remaining Advance Balance = Total Outstanding Advance - Advance Recovery This Week
    const outstandingAdvance = Math.max(0, totalAdvance - advanceDeduction);
    const newWorkerOutstandingBalance = outstandingAdvance + advancesAfterWeek;

    const amountPaid = data.amountPaid !== undefined ? Number(data.amountPaid) : netSalary;
    if (Number.isNaN(amountPaid) || amountPaid < 0) {
      throw new Error('Paid amount cannot be negative.');
    }
    if (amountPaid > netSalary) {
      throw new Error(
        `Paid amount (₹${amountPaid}) cannot exceed net payable salary (₹${netSalary}).`
      );
    }

    const remainingSalary = Math.max(0, netSalary - amountPaid);

    let paymentStatus = data.paymentStatus;
    if (!paymentStatus) {
      if (netSalary === 0 || amountPaid >= netSalary) paymentStatus = 'PAID';
      else if (amountPaid > 0) paymentStatus = 'PARTIAL';
      else paymentStatus = 'PENDING';
    }

    const salaryNumber = await this.generateNextSalaryNumber();
    const advanceNumber = inlineNewAdvance > 0 ? await this.generateNextAdvanceNumber() : null;
    const expenseNumber =
      amountPaid > 0 && dbManager.isUsingPrisma()
        ? await this.generateUniqueSalaryExpenseNumber(prisma, salaryNumber)
        : null;
    const selectedLogIds = selectedLogs.map((l) => l.id);
    const periodLabel = `${formatDisplayDate(periodValidation.weekStartDate)} – ${formatDisplayDate(periodValidation.weekEndDate)}`;
    const paymentMethod = (data.paymentMethod || 'CASH').toUpperCase();

    // Prepare FIFO advance ledger allocations for advances up to weekEndDate
    const orderedAdvances = [
      ...workerAdvances.filter((a) => toYmd(a.date) <= periodValidation.weekEndDate),
      ...workerAdvances.filter((a) => toYmd(a.date) > periodValidation.weekEndDate),
    ];

    if (dbManager.isUsingPrisma()) {
      const salary = await prisma.$transaction(async (tx) => {
        const created = await tx.weeklySalary.create({
          data: {
            salaryNumber,
            workerId: data.workerId,
            workerName: worker.name,
            weekStartDate: new Date(`${periodValidation.weekStartDate}T00:00:00.000Z`),
            weekEndDate: new Date(`${periodValidation.weekEndDate}T00:00:00.000Z`),
            totalWork,
            grossSalary,
            previousOutstandingAdvance: previousAdvanceBalance,
            newAdvance: advancesGivenDuringWeek,
            totalAdvance,
            advanceDeduction,
            netSalary,
            amountPaid,
            remainingSalary,
            outstandingAdvance,
            paymentStatus,
            paymentMethod,
            paymentDate: amountPaid > 0 ? new Date() : null,
            notes: data.notes || null,
          },
        });

        // Atomically lock any unsettled work logs in this period so they cannot be included again
        if (selectedLogIds.length > 0) {
          const lockedRes = await tx.workerWorkLog.updateMany({
            where: {
              id: { in: selectedLogIds },
              OR: [{ salaryId: null }, { salaryId: { isSet: false } }],
            },
            data: {
              salaryId: created.id,
              salaryNumber: created.salaryNumber,
              isLocked: true,
            },
          });

          if (lockedRes.count !== selectedLogIds.length) {
            throw new ConflictError(
              'Concurrent payout blocked: One or more work logs were just locked by another salary statement.'
            );
          }
        }

        // FIFO apply advanceRecovery against unsettled WorkerAdvance ledger entries
        let recoveryLeftToAllocate = advanceDeduction;
        for (const adv of orderedAdvances) {
          if (recoveryLeftToAllocate <= 0) break;
          const rem = Number(adv.remainingAmount ?? adv.amount) || 0;
          if (rem <= 0) continue;
          const recoverHere = Math.min(rem, recoveryLeftToAllocate);
          const nextRem = Math.max(0, rem - recoverHere);
          recoveryLeftToAllocate -= recoverHere;
          await tx.workerAdvance.update({
            where: { id: adv.id },
            data: {
              remainingAmount: nextRem,
              status:
                nextRem === 0
                  ? 'SETTLED'
                  : nextRem < Number(adv.amount)
                  ? 'PARTIAL'
                  : 'PENDING_DEDUCTION',
            },
          });
        }

        // Record extra inline advance if issued directly inside settlement modal
        if (inlineNewAdvance > 0 && advanceNumber) {
          const recoverFromInline = Math.min(inlineNewAdvance, recoveryLeftToAllocate);
          const newAdvRemaining = Math.max(0, inlineNewAdvance - recoverFromInline);
          await tx.workerAdvance.create({
            data: {
              advanceNumber,
              workerId: data.workerId,
              workerName: worker.name,
              date: new Date(`${periodValidation.weekEndDate}T00:00:00.000Z`),
              amount: inlineNewAdvance,
              paymentMethod: 'CASH',
              status:
                newAdvRemaining === 0
                  ? 'SETTLED'
                  : newAdvRemaining < inlineNewAdvance
                  ? 'PARTIAL'
                  : 'PENDING_DEDUCTION',
              remainingAmount: newAdvRemaining,
              reason: `Issued during ${created.salaryNumber} (${periodLabel})`,
              notes: data.notes || null,
            },
          });
        }

        // Persist updated worker carry-forward advance balance
        await tx.worker.update({
          where: { id: data.workerId },
          data: { outstandingAdvance: newWorkerOutstandingBalance },
        });

        // Auto-log expense entry ONLY for salary payout (kept separate from advances already disbursed)
        if (amountPaid > 0 && expenseNumber) {
          await tx.expense.create({
            data: {
              expenseNumber,
              expenseDate: new Date(),
              category: 'Worker Salaries',
              amount: amountPaid,
              description: `Worker Weekly Salary - ${worker.name} (${periodLabel})`,
              paymentMethod,
              isAutoGenerated: true,
              sourceModule: 'SALARIES',
              sourceReferenceId: created.id,
            },
          });
        }

        return created;
      }, { maxWait: 10000, timeout: 30000 });

      return this.getById(salary.id);
    }

    // Fallback JSON store
    const store = dbManager.getRawStore();
    const salId = dbManager.generateId();
    const nowIso = new Date().toISOString();

    const newSalary = {
      id: salId,
      salaryNumber,
      workerId: data.workerId,
      workerName: worker.name,
      weekStartDate: periodValidation.weekStartDate,
      weekEndDate: periodValidation.weekEndDate,
      totalWork,
      grossSalary,
      previousOutstandingAdvance: previousAdvanceBalance,
      newAdvance: advancesGivenDuringWeek,
      totalAdvance,
      advanceDeduction,
      netSalary,
      amountPaid,
      remainingSalary,
      outstandingAdvance,
      paymentStatus,
      paymentMethod,
      paymentDate: amountPaid > 0 ? nowIso : null,
      notes: data.notes || '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.weeklySalaries.push(newSalary);

    // Lock included work logs in JSON store
    const selectedSet = new Set(selectedLogIds);
    store.workerWorkLogs = store.workerWorkLogs.map((l) =>
      selectedSet.has(l.id)
        ? { ...l, salaryId: salId, salaryNumber, isLocked: true, updatedAt: nowIso }
        : l
    );

    // FIFO update existing advances in JSON store
    let recoveryLeftJson = advanceDeduction;
    for (const adv of orderedAdvances) {
      if (recoveryLeftJson <= 0) break;
      const idxAdv = store.workerAdvances.findIndex((a) => a.id === adv.id);
      if (idxAdv === -1) continue;
      const rem = Number(store.workerAdvances[idxAdv].remainingAmount ?? store.workerAdvances[idxAdv].amount) || 0;
      if (rem <= 0) continue;
      const recoverHere = Math.min(rem, recoveryLeftJson);
      const nextRem = Math.max(0, rem - recoverHere);
      recoveryLeftJson -= recoverHere;
      store.workerAdvances[idxAdv] = {
        ...store.workerAdvances[idxAdv],
        remainingAmount: nextRem,
        status:
          nextRem === 0
            ? 'SETTLED'
            : nextRem < Number(store.workerAdvances[idxAdv].amount)
            ? 'PARTIAL'
            : 'PENDING_DEDUCTION',
        updatedAt: nowIso,
      };
    }

    if (inlineNewAdvance > 0 && advanceNumber) {
      const recoverFromInline = Math.min(inlineNewAdvance, recoveryLeftJson);
      const newAdvRemaining = Math.max(0, inlineNewAdvance - recoverFromInline);
      store.workerAdvances.push({
        id: dbManager.generateId(),
        advanceNumber,
        workerId: data.workerId,
        workerName: worker.name,
        date: periodValidation.weekEndDate,
        amount: inlineNewAdvance,
        paymentMethod: 'CASH',
        status:
          newAdvRemaining === 0
            ? 'SETTLED'
            : newAdvRemaining < inlineNewAdvance
            ? 'PARTIAL'
            : 'PENDING_DEDUCTION',
        remainingAmount: newAdvRemaining,
        reason: `Issued during ${salaryNumber} (${periodLabel})`,
        notes: data.notes || '',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    const wIdx = store.workers.findIndex((w) => w.id === data.workerId);
    if (wIdx !== -1) {
      store.workers[wIdx].outstandingAdvance = newWorkerOutstandingBalance;
      store.workers[wIdx].updatedAt = nowIso;
    }

    if (amountPaid > 0) {
      const expenseNumber = this.generateUniqueSalaryExpenseNumberJson(store.expenses, salaryNumber);
      store.expenses.push({
        id: dbManager.generateId(),
        expenseNumber,
        expenseDate: nowIso,
        category: 'Worker Salaries',
        amount: amountPaid,
        description: `Worker Weekly Salary - ${worker.name} (${periodLabel})`,
        paymentMethod,
        isAutoGenerated: true,
        sourceModule: 'SALARIES',
        sourceReferenceId: salId,
        notes: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    dbManager.persist();
    return this.getById(salId);
  }

  async markPaid(id: string, amountPaid: number, notes?: string, paymentMethod?: string) {
    const payAmt = Number(amountPaid);
    if (Number.isNaN(payAmt) || payAmt <= 0) {
      throw new Error('Payment amount must be greater than zero');
    }
    const method = paymentMethod ? paymentMethod.toUpperCase() : undefined;

    if (dbManager.isUsingPrisma()) {
      const salary = await prisma.weeklySalary.findUnique({ where: { id } });
      if (!salary) throw new Error('Salary record not found');

      const alreadyPaid = Number(salary.amountPaid) || 0;
      const currentRemaining = Math.max(0, salary.netSalary - alreadyPaid);
      if (currentRemaining === 0) {
        throw new Error(`Salary statement ${salary.salaryNumber} is already fully paid.`);
      }
      if (payAmt > currentRemaining) {
        throw new Error(
          `Payment amount (₹${payAmt}) exceeds remaining payable balance (₹${currentRemaining}).`
        );
      }

      const totalPaid = alreadyPaid + payAmt;
      const remaining = Math.max(0, salary.netSalary - totalPaid);
      const paymentStatus = remaining === 0 ? 'PAID' : 'PARTIAL';
      const expenseNumber = await this.generateUniqueSalaryExpenseNumber(
        prisma,
        salary.salaryNumber,
        true
      );

      const updated = await prisma.$transaction(async (tx) => {
        const up = await tx.weeklySalary.update({
          where: { id },
          data: {
            amountPaid: totalPaid,
            remainingSalary: remaining,
            paymentStatus,
            ...(method ? { paymentMethod: method } : {}),
            paymentDate: new Date(),
            notes: notes ? `${salary.notes ? `${salary.notes} | ` : ''}${notes}` : salary.notes,
          },
        });

        await tx.expense.create({
          data: {
            expenseNumber,
            expenseDate: new Date(),
            category: 'Worker Salaries',
            amount: payAmt,
            description: `Balance Salary Settlement - ${salary.workerName} (${salary.salaryNumber})`,
            paymentMethod: method || salary.paymentMethod || 'CASH',
            isAutoGenerated: true,
            sourceModule: 'SALARIES',
            sourceReferenceId: salary.id,
          },
        });

        return up;
      }, { maxWait: 10000, timeout: 30000 });

      return updated;
    }

    const store = dbManager.getRawStore();
    const idx = store.weeklySalaries.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Salary record not found');

    const salary = store.weeklySalaries[idx];
    const alreadyPaid = Number(salary.amountPaid) || 0;
    const currentRemaining = Math.max(0, salary.netSalary - alreadyPaid);
    if (currentRemaining === 0) {
      throw new Error(`Salary statement ${salary.salaryNumber} is already fully paid.`);
    }
    if (payAmt > currentRemaining) {
      throw new Error(
        `Payment amount (₹${payAmt}) exceeds remaining payable balance (₹${currentRemaining}).`
      );
    }

    const totalPaid = alreadyPaid + payAmt;
    const remaining = Math.max(0, salary.netSalary - totalPaid);
    const paymentStatus = remaining === 0 ? 'PAID' : 'PARTIAL';
    const nowIso = new Date().toISOString();

    store.weeklySalaries[idx] = {
      ...salary,
      amountPaid: totalPaid,
      remainingSalary: remaining,
      paymentStatus,
      ...(method ? { paymentMethod: method } : {}),
      paymentDate: nowIso,
      notes: notes ? `${salary.notes ? `${salary.notes} | ` : ''}${notes}` : salary.notes,
      updatedAt: nowIso,
    };

    const balanceExpenseNumber = this.generateUniqueSalaryExpenseNumberJson(
      store.expenses,
      salary.salaryNumber,
      true
    );
    store.expenses.push({
      id: dbManager.generateId(),
      expenseNumber: balanceExpenseNumber,
      expenseDate: nowIso,
      category: 'Worker Salaries',
      amount: payAmt,
      description: `Balance Salary Settlement - ${salary.workerName} (${salary.salaryNumber})`,
      paymentMethod: method || salary.paymentMethod || 'CASH',
      isAutoGenerated: true,
      sourceModule: 'SALARIES',
      sourceReferenceId: salary.id,
      notes: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    dbManager.persist();
    return store.weeklySalaries[idx];
  }

  async getPaymentHistory(query?: {
    workerId?: string;
    datePreset?: 'ALL' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM';
    startDate?: string;
    endDate?: string;
  }) {
    const weekStartDay = await this.getConfiguredWeekStartDay();
    const { salaries, workLogs } = await this.getAllRawSalariesAndLogs();

    let advances: any[];
    if (dbManager.isUsingPrisma()) {
      advances = await prisma.workerAdvance.findMany({
        where: query?.workerId ? { workerId: query.workerId } : undefined,
        include: { worker: true },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      });
    } else {
      const store = dbManager.getRawStore();
      advances = store.workerAdvances
        .filter((a) => !query?.workerId || a.workerId === query.workerId)
        .map((a) => ({
          ...a,
          worker: store.workers.find((w) => w.id === a.workerId),
        }));
    }

    const filteredSalaries = query?.workerId
      ? salaries.filter((s) => s.workerId === query.workerId)
      : salaries;

    // Resolve date filter bounds
    let rangeStart: string | null = null;
    let rangeEnd: string | null = null;
    const preset = query?.datePreset || 'ALL';
    if (preset === 'THIS_WEEK') {
      const todayYmd = toYmd(new Date());
      const curWeek = listConsecutivePayrollPeriods(weekStartDay, 0, 0).find(
        (p) => todayYmd >= p.weekStartDate && todayYmd <= p.weekEndDate
      ) || listConsecutivePayrollPeriods(weekStartDay, 1, 0)[0];
      if (curWeek) {
        rangeStart = curWeek.weekStartDate;
        rangeEnd = curWeek.weekEndDate;
      }
    } else if (preset === 'THIS_MONTH') {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
      rangeStart = `${y}-${m}-01`;
      rangeEnd = `${y}-${m}-${String(lastDay).padStart(2, '0')}`;
    } else if (preset === 'CUSTOM' && (query?.startDate || query?.endDate)) {
      rangeStart = query.startDate ? toYmd(query.startDate) : null;
      rangeEnd = query.endDate ? toYmd(query.endDate) : null;
    }

    const salaryItems = filteredSalaries.map((s) => {
      const txDate = toYmd(s.paymentDate || s.createdAt || s.weekEndDate);
      const linkedLogs =
        s.workLogs?.length > 0
          ? s.workLogs
          : workLogs.filter((l) => l.salaryId === s.id);
      return {
        id: `sal-${s.id}`,
        recordId: s.id,
        transactionType: 'SALARY' as const,
        referenceNumber: s.salaryNumber,
        date: txDate,
        sortTs: new Date(s.paymentDate || s.createdAt).getTime(),
        workerId: s.workerId,
        workerName: s.workerName,
        workerType: s.worker?.workerType || 'WORKER',
        wageCalculationType: s.worker?.wageCalculationType || 'DAILY_WAGE',
        amount: Number(s.amountPaid) || 0,
        grossSalary: Number(s.grossSalary) || 0,
        advanceDeduction: Number(s.advanceDeduction) || 0,
        netSalary: Number(s.netSalary) || 0,
        outstandingAdvance: Number(s.outstandingAdvance) || 0,
        paymentMethod: s.paymentMethod || 'CASH',
        paymentStatus: s.paymentStatus,
        periodLabel: `${formatDisplayDate(s.weekStartDate)} – ${formatDisplayDate(s.weekEndDate)}`,
        notes: s.notes || `Week: ${formatDisplayDate(s.weekStartDate)} – ${formatDisplayDate(s.weekEndDate)}`,
        details: { ...s, workLogs: linkedLogs },
      };
    });

    const advanceItems = advances.map((a) => {
      const txDate = toYmd(a.date);
      return {
        id: `adv-${a.id}`,
        recordId: a.id,
        transactionType: 'ADVANCE' as const,
        referenceNumber: a.advanceNumber,
        date: txDate,
        sortTs: new Date(a.date).getTime(),
        workerId: a.workerId,
        workerName: a.workerName,
        workerType: a.worker?.workerType || 'WORKER',
        wageCalculationType: a.worker?.wageCalculationType || 'DAILY_WAGE',
        amount: Number(a.amount) || 0,
        remainingAmount: Number(a.remainingAmount ?? a.amount) || 0,
        paymentMethod: a.paymentMethod || 'CASH',
        paymentStatus: a.status || 'PENDING_DEDUCTION',
        periodLabel: null,
        notes: a.notes || a.reason || '-',
        details: a,
      };
    });

    let combined = [...salaryItems, ...advanceItems];
    if (rangeStart) {
      combined = combined.filter((item) => item.date >= rangeStart!);
    }
    if (rangeEnd) {
      combined = combined.filter((item) => item.date <= rangeEnd!);
    }

    combined.sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return b.sortTs - a.sortTs;
    });

    const totalSalaryPaid = combined
      .filter((t) => t.transactionType === 'SALARY')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalAdvancesGiven = combined
      .filter((t) => t.transactionType === 'ADVANCE')
      .reduce((sum, t) => sum + t.amount, 0);

    return {
      filter: {
        workerId: query?.workerId || null,
        datePreset: preset,
        startDate: rangeStart,
        endDate: rangeEnd,
      },
      summary: {
        totalSalaryPaid,
        totalAdvancesGiven,
        count: combined.length,
      },
      transactions: combined,
    };
  }
}

export const salaryService = new SalaryService();
