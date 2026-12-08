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

    const [purchases, sales, directExpenses, processingRecords, salaries, karuppatti] =
      await Promise.all([
        purchaseService.getAll({ startDate: startStr, endDate: endStr }),
        saleService.getAll({ startDate: startStr, endDate: endStr }),
        expenseService.getAll({ startDate: startStr, endDate: endStr, includeAuto: false }),
        processingService.getAll({ startDate: startStr, endDate: endStr }),
        salaryService.getAll({ startDate: startStr, endDate: endStr }),
        karuppattiService.getAll({ startDate: startStr, endDate: endStr }),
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

  async getInventoryReport() {
    const batches = await inventoryService.getAll();
    const purchases = await purchaseService.getAll();

    // Map purchase rate per unit for stock valuation
    const purchaseRateMap: Record<string, number> = {};
    purchases.forEach((p) => {
      purchaseRateMap[p.id] = Number(p.ratePerUnit) || 0;
    });

    let totalValuation = 0;
    const detailedBatches = batches.map((b) => {
      const rate = (b.purchaseId && purchaseRateMap[b.purchaseId]) || 120.0;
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
    const purchases = await purchaseService.getAll({
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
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
    const sales = await saleService.getAll({
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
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
}

export const reportService = new ReportService();
