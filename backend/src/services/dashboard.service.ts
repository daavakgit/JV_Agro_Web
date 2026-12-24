import { farmerService } from './farmer.service.js';
import { purchaseService } from './purchase.service.js';
import { inventoryService } from './inventory.service.js';
import { processingService } from './processing.service.js';
import { salaryService } from './salary.service.js';
import { advanceService } from './advance.service.js';
import { karuppattiService } from './karuppatti.service.js';
import { saleService } from './sale.service.js';
import { expenseService } from './expense.service.js';
import { workerService } from './worker.service.js';

export class DashboardService {
  async getMetrics(batchId?: string) {
    const cleanBatchId = batchId?.trim() || undefined;
    const [
      farmers,
      purchases,
      inventorySummary,
      processingRecords,
      stageOverview,
      salaries,
      karuppattiPurchases,
      sales,
      expenses,
      workers,
    ] = await Promise.all([
      farmerService.getAll(),
      purchaseService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined),
      inventoryService.getInventorySummary(cleanBatchId),
      processingService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined),
      cleanBatchId
        ? processingService.getStageWorkersOverview({ batchId: cleanBatchId })
        : Promise.resolve(null),
      cleanBatchId ? Promise.resolve([]) : salaryService.getAll(),
      cleanBatchId ? Promise.resolve([]) : karuppattiService.getAll(),
      saleService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined),
      expenseService.getAll({ includeAuto: false, ...(cleanBatchId ? { batchId: cleanBatchId } : {}) }),
      cleanBatchId ? Promise.resolve([]) : workerService.getAll(),
    ]);

    // 1. Total Farmers
    const totalFarmers = cleanBatchId
      ? new Set(purchases.map((p) => p.farmerId).filter(Boolean)).size
      : farmers.length;

    // 2. Tobacco Purchases
    const totalTobaccoPurchases = purchases.length;
    const totalPurchasedQuantity = purchases.reduce(
      (sum, p) => sum + (Number(p.tobaccoQuantity) || 0),
      0
    );
    const totalPurchaseCost = purchases.reduce(
      (sum, p) => sum + (Number(p.totalPurchaseCost) || Number(p.purchaseAmount) || 0),
      0
    );

    // 3. Current Inventory
    const currentInventory = inventorySummary.totalCurrentStock;

    // 4. Processing Expenses (stage records + batch-linked worker work logs when filtered)
    const stageRecordExpense = processingRecords.reduce(
      (sum, pr) =>
        sum + (Number(pr.totalLabourCost) || 0) + (Number(pr.otherExpenses) || 0),
      0
    );
    const batchWorkLogExpense = stageOverview?.totals?.totalWorkerSalary || 0;
    const totalProcessingExpenses = cleanBatchId
      ? Math.max(stageRecordExpense, batchWorkLogExpense)
      : stageRecordExpense;

    // 5. Worker Salaries
    const totalWorkerSalaries = salaries.reduce(
      (sum, s) => sum + (Number(s.amountPaid) || 0),
      0
    );

    // 6. Karuppatti Expenses
    const totalKaruppattiExpenses = karuppattiPurchases.reduce(
      (sum, k) => sum + (Number(k.totalAmount) || 0),
      0
    );

    // 7. Sales & Revenue
    const totalSalesCount = sales.length;
    const totalRevenue = sales.reduce(
      (sum, s) => sum + (Number(s.totalSaleAmount) || 0),
      0
    );
    const totalQuantitySold = sales.reduce(
      (sum, s) => sum + (Number(s.quantitySold) || 0),
      0
    );

    // 8. Direct Other Operating Expenses (rent, electricity, transport, packaging, etc.)
    const totalDirectExpenses = expenses.reduce(
      (sum, e) => sum + (Number(e.amount) || 0),
      0
    );

    // Total Business Expenses (Purchase + Processing + Worker Salaries + Karuppatti + Direct Expenses)
    const totalBusinessExpenses =
      totalPurchaseCost +
      totalProcessingExpenses +
      totalWorkerSalaries +
      totalKaruppattiExpenses +
      totalDirectExpenses;

    // Accurate Net Profit accounting:
    // Net Profit = Total Revenue - (Cost of Goods Sold + Direct Expenses)
    // Here simplified as Revenue - Total Operating & Procurement Outflows for clear operational reporting
    const netProfit = totalRevenue - totalBusinessExpenses;

    // Outstanding Advances
    const totalOutstandingAdvance = workers.reduce(
      (sum, w) => sum + (Number(w.outstandingAdvance) || 0),
      0
    );

    // Pending Worker Salaries
    const pendingWorkerSalaries = salaries.reduce(
      (sum, s) => sum + (Number(s.remainingSalary) || 0),
      0
    );

    return {
      totalFarmers,
      totalTobaccoPurchases,
      totalPurchasedQuantity,
      currentInventory,
      totalProcessingExpenses,
      totalWorkerSalaries,
      totalKaruppattiExpenses,
      totalSalesCount,
      totalRevenue,
      totalQuantitySold,
      totalPurchaseCost,
      totalDirectExpenses,
      totalBusinessExpenses,
      netProfit,
      totalOutstandingAdvance,
      pendingWorkerSalaries,
    };
  }

  async getCharts(batchId?: string) {
    const cleanBatchId = batchId?.trim() || undefined;
    const [purchases, sales, expenses, inventorySummary, processingRecords, salaries, karuppatti] =
      await Promise.all([
        purchaseService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined),
        saleService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined),
        expenseService.getAll({ includeAuto: false, ...(cleanBatchId ? { batchId: cleanBatchId } : {}) }),
        inventoryService.getInventorySummary(cleanBatchId),
        processingService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined),
        cleanBatchId ? Promise.resolve([]) : salaryService.getAll(),
        cleanBatchId ? Promise.resolve([]) : karuppattiService.getAll(),
      ]);

    // 1. Daily Purchase Chart (last 14 days)
    const dailyPurchasesMap: Record<string, { date: string; quantity: number; amount: number }> = {};
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0];
      dailyPurchasesMap[key] = { date: key, quantity: 0, amount: 0 };
    }

    purchases.forEach((p) => {
      const key = new Date(p.purchaseDate).toISOString().split('T')[0];
      if (dailyPurchasesMap[key]) {
        dailyPurchasesMap[key].quantity += Number(p.tobaccoQuantity) || 0;
        dailyPurchasesMap[key].amount +=
          Number(p.totalPurchaseCost) || Number(p.purchaseAmount) || 0;
      }
    });

    const dailyPurchases = Object.values(dailyPurchasesMap);

    // 2. Monthly Charts (last 12 months)
    const monthlyMap: Record<
      string,
      {
        month: string;
        purchases: number;
        sales: number;
        expenses: number;
        netProfit: number;
      }
    > = {};

    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      monthlyMap[key] = {
        month: key,
        purchases: 0,
        sales: 0,
        expenses: 0,
        netProfit: 0,
      };
    }

    purchases.forEach((p) => {
      const d = new Date(p.purchaseDate);
      const key = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      if (monthlyMap[key]) {
        monthlyMap[key].purchases +=
          Number(p.totalPurchaseCost) || Number(p.purchaseAmount) || 0;
      }
    });

    sales.forEach((s) => {
      const d = new Date(s.saleDate);
      const key = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      if (monthlyMap[key]) {
        monthlyMap[key].sales += Number(s.totalSaleAmount) || 0;
      }
    });

    expenses.forEach((e) => {
      const d = new Date(e.expenseDate);
      const key = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      if (monthlyMap[key]) {
        monthlyMap[key].expenses += Number(e.amount) || 0;
      }
    });

    // Add processing & salaries to monthly expense
    processingRecords.forEach((pr) => {
      const d = new Date(pr.processingDate);
      const key = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      if (monthlyMap[key]) {
        monthlyMap[key].expenses +=
          (Number(pr.totalLabourCost) || 0) + (Number(pr.otherExpenses) || 0);
      }
    });

    salaries.forEach((s) => {
      const d = new Date(s.weekEndDate);
      const key = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      if (monthlyMap[key]) {
        monthlyMap[key].expenses += Number(s.amountPaid) || 0;
      }
    });

    karuppatti.forEach((k) => {
      const d = new Date(k.purchaseDate);
      const key = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      if (monthlyMap[key]) {
        monthlyMap[key].expenses += Number(k.totalAmount) || 0;
      }
    });

    // Calculate monthly P&L
    Object.values(monthlyMap).forEach((m) => {
      m.netProfit = m.sales - (m.purchases + m.expenses);
    });

    const monthlyTrends = Object.values(monthlyMap);

    // 3. Category Expense Breakdown
    const expenseCategoryMap: Record<string, number> = {};
    expenses.forEach((e) => {
      expenseCategoryMap[e.category] = (expenseCategoryMap[e.category] || 0) + Number(e.amount);
    });
    const totalProcessing = processingRecords.reduce(
      (sum, pr) => sum + (Number(pr.totalLabourCost) || 0) + (Number(pr.otherExpenses) || 0),
      0
    );
    if (totalProcessing > 0) expenseCategoryMap['Processing Labour'] = totalProcessing;

    const totalSalaries = salaries.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0);
    if (totalSalaries > 0) expenseCategoryMap['Worker Salaries'] = totalSalaries;

    const totalKaruppatti = karuppatti.reduce((sum, k) => sum + (Number(k.totalAmount) || 0), 0);
    if (totalKaruppatti > 0) expenseCategoryMap['Karuppatti Purchases'] = totalKaruppatti;

    const expenseCategoryBreakdown = Object.entries(expenseCategoryMap).map(
      ([category, amount]) => ({
        category,
        amount,
      })
    );

    // 4. Inventory Status Chart
    const inventoryStatusBreakdown = Object.entries(inventorySummary.statusCounts).map(
      ([status, data]) => ({
        status,
        count: data.count,
        totalQuantity: data.totalQuantity,
      })
    );

    return {
      dailyPurchases,
      monthlyTrends,
      expenseCategoryBreakdown,
      inventoryStatusBreakdown,
    };
  }

  async getRecentActivity(batchId?: string) {
    const cleanBatchId = batchId?.trim() || undefined;
    const [purchases, sales, salaries, batches, workers] = await Promise.all([
      purchaseService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined),
      saleService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined),
      cleanBatchId ? Promise.resolve([]) : salaryService.getAll(),
      inventoryService.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined),
      cleanBatchId ? Promise.resolve([]) : workerService.getAll(),
    ]);

    const recentPurchases = purchases.slice(0, 5);
    const recentSales = sales.slice(0, 5);
    const recentBatches = batches.slice(0, 6);
    const pendingSalaries = salaries.filter((s) => s.paymentStatus !== 'PAID').slice(0, 5);
    const topOutstandingAdvances = workers
      .filter((w) => Number(w.outstandingAdvance) > 0)
      .sort((a, b) => Number(b.outstandingAdvance) - Number(a.outstandingAdvance))
      .slice(0, 5);

    return {
      recentPurchases,
      recentSales,
      recentBatches,
      pendingSalaries,
      topOutstandingAdvances,
    };
  }
}

export const dashboardService = new DashboardService();
