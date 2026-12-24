import { purchaseService } from './purchase.service.js';
import { saleService } from './sale.service.js';
import { inventoryService } from './inventory.service.js';
import { processingService } from './processing.service.js';
import { salaryService } from './salary.service.js';
import { advanceService } from './advance.service.js';
import { karuppattiService } from './karuppatti.service.js';
import { expenseService } from './expense.service.js';
import { farmerService } from './farmer.service.js';
import { workerService } from './worker.service.js';

export interface ReportFilter {
  datePreset?: 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'LAST_MONTH' | 'CUSTOM';
  startDate?: string;
  endDate?: string;
  batchId?: string;
}

export class ReportService {
  private getDateBounds(preset?: string, start?: string, end?: string): { startDate: Date; endDate: Date } {
    const now = new Date();
    let s = new Date(now);
    let e = new Date(now);
    e.setHours(23, 59, 59, 999);

    if (preset === 'TODAY') {
      s.setHours(0, 0, 0, 0);
    } else if (preset === 'YESTERDAY') {
      s.setDate(s.getDate() - 1);
      s.setHours(0, 0, 0, 0);
      e.setDate(e.getDate() - 1);
      e.setHours(23, 59, 59, 999);
    } else if (preset === 'THIS_WEEK') {
      const day = s.getDay();
      const diff = s.getDate() - day + (day === 0 ? -6 : 1);
      s.setDate(diff);
      s.setHours(0, 0, 0, 0);
    } else if (preset === 'THIS_MONTH') {
      s = new Date(now.getFullYear(), now.getMonth(), 1);
      s.setHours(0, 0, 0, 0);
    } else if (preset === 'LAST_MONTH') {
      s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      s.setHours(0, 0, 0, 0);
      e = new Date(now.getFullYear(), now.getMonth(), 0);
      e.setHours(23, 59, 59, 999);
    } else if (start && end) {
      s = new Date(start);
      s.setHours(0, 0, 0, 0);
      e = new Date(end);
      e.setHours(23, 59, 59, 999);
    } else {
      // Default: Last 30 days
      s.setDate(s.getDate() - 30);
      s.setHours(0, 0, 0, 0);
    }

    return { startDate: s, endDate: e };
  }

  async getProfitAndLoss(filter: ReportFilter) {
    const { startDate, endDate } = this.getDateBounds(filter.datePreset, filter.startDate, filter.endDate);
    const startStr = startDate.toISOString();
    const endStr = endDate.toISOString();
    const cleanBatchId = filter.batchId?.trim() || undefined;

    const [purchases, sales, directExpenses, processingRecords, salaries, karuppatti] =
      await Promise.all([
        purchaseService.getAll({ startDate: startStr, endDate: endStr, ...(cleanBatchId ? { batchId: cleanBatchId } : {}) }),
        saleService.getAll({ startDate: startStr, endDate: endStr, ...(cleanBatchId ? { batchId: cleanBatchId } : {}) }),
        expenseService.getAll({ startDate: startStr, endDate: endStr, includeAuto: false, ...(cleanBatchId ? { batchId: cleanBatchId } : {}) }),
        processingService.getAll({ startDate: startStr, endDate: endStr, ...(cleanBatchId ? { batchId: cleanBatchId } : {}) }),
        cleanBatchId ? Promise.resolve([]) : salaryService.getAll({ startDate: startStr, endDate: endStr }),
        cleanBatchId ? Promise.resolve([]) : karuppattiService.getAll({ startDate: startStr, endDate: endStr }),
      ]);

    const totalSalesRevenue = sales.reduce((sum, s) => sum + (Number(s.totalSaleAmount) || 0), 0);
    const totalCashReceived = sales.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0);
    const salesReceivables = Math.max(0, totalSalesRevenue - totalCashReceived);

    const rawPurchaseCost = purchases.reduce(
      (sum, p) => sum + (Number(p.totalPurchaseCost) || Number(p.purchaseAmount) || 0),
      0
    );
    const rawPurchasePaid = purchases.reduce((sum, p) => sum + (Number(p.amountPaid) || 0), 0);
    const purchasePayables = Math.max(0, rawPurchaseCost - rawPurchasePaid);

    const totalProcessingCost = processingRecords.reduce(
      (sum, pr) => sum + (Number(pr.totalLabourCost) || 0) + (Number(pr.otherExpenses) || 0),
      0
    );

    const totalWorkerSalaries = salaries.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0);
    const pendingWorkerSalaries = salaries.reduce((sum, s) => sum + (Number(s.remainingSalary) || 0), 0);

    const totalKaruppattiCost = karuppatti.reduce((sum, k) => sum + (Number(k.totalAmount) || 0), 0);
    const totalKaruppattiPaid = karuppatti.reduce((sum, k) => sum + (Number(k.amountPaid) || 0), 0);
    const karuppattiPayables = Math.max(0, totalKaruppattiCost - totalKaruppattiPaid);

    const totalDirectExpenses = directExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    // Cost of Goods Procurement & Processing
    const costOfGoodsProcured = rawPurchaseCost + totalProcessingCost + totalKaruppattiCost;
    // Total Operating & Procurement Outflows
    const totalExpenses = costOfGoodsProcured + totalWorkerSalaries + totalDirectExpenses;

    const netProfit = totalSalesRevenue - totalExpenses;
    const cashInflow = totalCashReceived;
    const cashOutflow =
      rawPurchasePaid + totalProcessingCost + totalWorkerSalaries + totalKaruppattiPaid + totalDirectExpenses;
    const netCashFlow = cashInflow - cashOutflow;

    return {
      period: { startDate, endDate },
      totalRevenue: totalSalesRevenue,
      totalExpenses,
      netProfit,
      cashInflow,
      cashOutflow,
      netCashFlow,
      breakdown: {
        rawPurchaseCost,
        rawPurchasePaid,
        purchasePayables,
        totalProcessingCost,
        totalWorkerSalaries,
        pendingWorkerSalaries,
        totalKaruppattiCost,
        totalKaruppattiPaid,
        karuppattiPayables,
        totalDirectExpenses,
        totalSalesRevenue,
        totalCashReceived,
        salesReceivables,
      },
    };
  }

  async getInventoryReport(batchId?: string) {
    const cleanBatchId = batchId?.trim() || undefined;
    const batches = await inventoryService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined);
    const purchases = await purchaseService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined);

    // Map purchase rate per unit for stock valuation
    const purchaseRateMap: Record<string, number> = {};
    purchases.forEach((p) => {
      purchaseRateMap[p.id] = Number(p.ratePerUnit) || 0;
    });

    let totalValuation = 0;
    const detailedBatches = batches.map((b: any) => {
      const linked: any[] = Array.isArray(b.linkedPurchases) ? b.linkedPurchases : [];
      let rate = (b.purchaseId && purchaseRateMap[b.purchaseId]) || 0;
      if (!rate && linked.length > 0) {
        const totalQty = linked.reduce((s, p) => s + (Number(p.tobaccoQuantity) || 0), 0);
        const totalCost = linked.reduce((s, p) => s + (Number(p.purchaseAmount) || 0), 0);
        rate = totalQty > 0 ? totalCost / totalQty : Number(linked[0].ratePerUnit) || 0;
      }
      if (!rate) rate = 120.0;
      const estimatedValue = Number(b.currentQuantity) * rate;
      totalValuation += estimatedValue;
      return {
        id: b.id,
        batchNumber: b.batchNumber,
        farmerName: b.farmerName,
        purchaseDate: b.purchaseDate,
        initialQuantity: b.initialQuantity,
        currentQuantity: b.currentQuantity,
        quantityUnit: b.quantityUnit,
        processingStatus: b.processingStatus,
        warehouseLocation: b.warehouseLocation,
        estimatedRate: rate,
        estimatedValue,
      };
    });

    const statusBreakdown: Record<string, { count: number; quantity: number; value: number }> = {};
    for (const b of detailedBatches) {
      if (!statusBreakdown[b.processingStatus]) {
        statusBreakdown[b.processingStatus] = { count: 0, quantity: 0, value: 0 };
      }
      statusBreakdown[b.processingStatus].count += 1;
      statusBreakdown[b.processingStatus].quantity += b.currentQuantity;
      statusBreakdown[b.processingStatus].value += b.estimatedValue;
    }

    return {
      totalBatches: batches.length,
      totalStockQuantity: detailedBatches.reduce((sum, b) => sum + b.currentQuantity, 0),
      totalValuation,
      statusBreakdown,
      batches: detailedBatches,
    };
  }

  async getWorkerSalaryReport(filter: ReportFilter) {
    const { startDate, endDate } = this.getDateBounds(filter.datePreset, filter.startDate, filter.endDate);
    if (filter.batchId?.trim()) {
      return {
        period: { startDate, endDate },
        totalGross: 0,
        totalDeductions: 0,
        totalNet: 0,
        totalPaid: 0,
        totalPending: 0,
        totalNewAdvancesGiven: 0,
        currentOutstandingAdvanceAllWorkers: 0,
        salaries: [],
        advances: [],
      };
    }
    const startStr = startDate.toISOString();
    const endStr = endDate.toISOString();

    const [salaries, advances, workers] = await Promise.all([
      salaryService.getAll({ startDate: startStr, endDate: endStr }),
      advanceService.getAll({ startDate: startStr, endDate: endStr }),
      workerService.getAll(),
    ]);

    const totalGross = salaries.reduce((sum, s) => sum + (Number(s.grossSalary) || 0), 0);
    const totalDeductions = salaries.reduce((sum, s) => sum + (Number(s.advanceDeduction) || 0), 0);
    const totalNet = salaries.reduce((sum, s) => sum + (Number(s.netSalary) || 0), 0);
    const totalPaid = salaries.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0);
    const totalPending = salaries.reduce((sum, s) => sum + (Number(s.remainingSalary) || 0), 0);
    const totalNewAdvancesGiven = advances.reduce((sum, a) => sum + (Number(a.amount) || 0), 0);
    const currentOutstandingAdvanceAllWorkers = workers.reduce(
      (sum, w) => sum + (Number(w.outstandingAdvance) || 0),
      0
    );

    return {
      period: { startDate, endDate },
      totalGross,
      totalDeductions,
      totalNet,
      totalPaid,
      totalPending,
      totalNewAdvancesGiven,
      currentOutstandingAdvanceAllWorkers,
      salaries,
      advances,
    };
  }

  async getPurchaseReport(filter: ReportFilter) {
    const { startDate, endDate } = this.getDateBounds(filter.datePreset, filter.startDate, filter.endDate);
    const cleanBatchId = filter.batchId?.trim() || undefined;
    const purchases = await purchaseService.getAll({
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      ...(cleanBatchId ? { batchId: cleanBatchId } : {}),
    });

    const totalQuantity = purchases.reduce((sum, p) => sum + (Number(p.tobaccoQuantity) || 0), 0);
    const totalCost = purchases.reduce(
      (sum, p) => sum + (Number(p.totalPurchaseCost) || Number(p.purchaseAmount) || 0),
      0
    );
    const totalPaid = purchases.reduce((sum, p) => sum + (Number(p.amountPaid) || 0), 0);
    const totalPending = Math.max(0, totalCost - totalPaid);

    return {
      period: { startDate, endDate },
      totalPurchases: purchases.length,
      totalQuantity,
      totalCost,
      totalPaid,
      totalPending,
      purchases,
    };
  }

  async getSalesReport(filter: ReportFilter) {
    const { startDate, endDate } = this.getDateBounds(filter.datePreset, filter.startDate, filter.endDate);
    const cleanBatchId = filter.batchId?.trim() || undefined;
    const sales = await saleService.getAll({
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      ...(cleanBatchId ? { batchId: cleanBatchId } : {}),
    });

    const totalQuantity = sales.reduce((sum, s) => sum + (Number(s.quantitySold) || 0), 0);
    const totalRevenue = sales.reduce((sum, s) => sum + (Number(s.totalSaleAmount) || 0), 0);
    const totalReceived = sales.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0);
    const totalBalanceDue = Math.max(0, totalRevenue - totalReceived);

    return {
      period: { startDate, endDate },
      totalSalesCount: sales.length,
      totalQuantity,
      totalRevenue,
      totalReceived,
      totalBalanceDue,
      sales,
    };
  }

  async getBatchReport(batchId?: string) {
    const cleanBatchId = batchId?.trim() || undefined;
    const [batches, purchases, directExpenses, sales, processingOverview] = await Promise.all([
      inventoryService.getAll({ includeArchived: false, ...(cleanBatchId ? { batchId: cleanBatchId } : {}) }),
      purchaseService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined),
      expenseService.getAll({ includeAuto: false, ...(cleanBatchId ? { batchId: cleanBatchId } : {}) }),
      saleService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined),
      processingService.getStageWorkersOverview(cleanBatchId ? { batchId: cleanBatchId } : undefined),
    ]);

    const workEntries = processingOverview.entries || [];

    const rows = batches.map((b: any) => {
      const linkedPurchases = purchases.filter(
        (p: any) => p.batchId === b.id || b.purchaseId === p.id
      );
      const totalPurchasedQty = linkedPurchases.reduce(
        (s: number, p: any) => s + (Number(p.tobaccoQuantity) || 0),
        0
      );
      const totalPurchaseCost = linkedPurchases.reduce(
        (s: number, p: any) => s + (Number(p.totalPurchaseCost) || Number(p.purchaseAmount) || 0),
        0
      );
      const batchWorkLogs = workEntries.filter((w: any) => w.batchId === b.id);
      const workLogsCost = batchWorkLogs.reduce(
        (s: number, w: any) => s + (Number(w.totalEarnings) || 0),
        0
      );
      const processingCost =
        Math.max(workLogsCost, Number(b.processingCostTotal) || 0);

      const batchSales = sales.filter((sl: any) => sl.batchId === b.id);
      const totalSoldQty = batchSales.reduce(
        (s: number, sl: any) => s + (Number(sl.quantitySold) || 0),
        0
      );
      const totalSalesRevenue = batchSales.reduce(
        (s: number, sl: any) => s + (Number(sl.totalSaleAmount) || 0),
        0
      );
      const totalAmountReceived = batchSales.reduce(
        (s: number, sl: any) => s + (Number(sl.amountPaid) || 0),
        0
      );

      const batchDirectExpenses = directExpenses.filter(
        (e: any) =>
          e.batchId === b.id ||
          (e.relatedBatchNumber && e.relatedBatchNumber === b.batchNumber)
      );
      const directExpensesCost = batchDirectExpenses.reduce(
        (s: number, e: any) => s + (Number(e.amount) || 0),
        0
      );

      const totalBatchCost = totalPurchaseCost + processingCost + directExpensesCost;
      const estimatedProfit = totalSalesRevenue - totalBatchCost;

      return {
        id: b.id,
        batchNumber: b.batchNumber,
        farmerName: b.farmerName,
        warehouseLocation: b.warehouseLocation,
        processingStatus: b.processingStatus,
        isCompleted: Boolean(b.isCompleted),
        completedAt: b.completedAt || null,
        completedBy: b.completedBy || null,
        purchaseCount: linkedPurchases.length,
        totalPurchasedQty,
        totalPurchaseCost,
        processingLogsCount: batchWorkLogs.length,
        processingCost,
        directExpensesCost,
        currentQuantity: Number(b.currentQuantity) || 0,
        quantityUnit: b.quantityUnit || 'Kg',
        salesCount: batchSales.length,
        totalSoldQty,
        totalSalesRevenue,
        totalAmountReceived,
        totalBatchCost,
        estimatedProfit,
      };
    });

    return {
      totalBatches: rows.length,
      openBatches: rows.filter((r) => !r.isCompleted).length,
      completedBatches: rows.filter((r) => r.isCompleted).length,
      totalPurchaseCost: rows.reduce((s, r) => s + r.totalPurchaseCost, 0),
      totalProcessingCost: rows.reduce((s, r) => s + r.processingCost, 0),
      totalDirectExpenses: rows.reduce((s, r) => s + r.directExpensesCost, 0),
      totalSalesRevenue: rows.reduce((s, r) => s + r.totalSalesRevenue, 0),
      totalEstimatedProfit: rows.reduce((s, r) => s + r.estimatedProfit, 0),
      batches: rows,
    };
  }
}

export const reportService = new ReportService();
