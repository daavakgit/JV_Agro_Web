import assert from 'assert';
import { farmerService } from '../services/farmer.service.js';
import { purchaseService } from '../services/purchase.service.js';
import { inventoryService } from '../services/inventory.service.js';
import { workerService } from '../services/worker.service.js';
import { advanceService } from '../services/advance.service.js';
import { salaryService } from '../services/salary.service.js';
import { karuppattiService } from '../services/karuppatti.service.js';
import { saleService } from '../services/sale.service.js';
import { dashboardService } from '../services/dashboard.service.js';
import { reportService } from '../services/report.service.js';
import { workTypeService } from '../services/workType.service.js';
import { processingService } from '../services/processing.service.js';
import { settingService } from '../services/setting.service.js';
import { workerPortalService } from '../services/workerPortal.service.js';
import { userService } from '../services/user.service.js';
import {
  getPayrollWeekForDate,
  addDaysYmd,
  normalizeWeekStartDay,
} from '../utils/payrollPeriod.js';

async function runTests() {
  console.log('🧪 Running J&V AGRO INDUSTRIES Business Logic & Financial Verification Suite...\n');

  // TEST 1: Farmer + Tobacco Purchase Calculation + Auto Inventory Batch
  const testFarmer = await farmerService.create({
    name: 'QA Test Farmer',
    phone: '+91 90000 00001',
    village: 'TestVillage',
  });

  const testPurchase = await purchaseService.create({
    farmerId: testFarmer.id,
    purchaseDate: '2026-11-10',
    tobaccoQuantity: 200,
    quantityUnit: 'Kg',
    ratePerUnit: 150,
    truckRent: 500,
    labourCost: 1000,
    otherExpenses: 250,
    amountPaid: 20000,
  });

  assert.strictEqual(testPurchase.purchaseAmount, 30000, 'Purchase Amount (Farmer Cost) must equal 200 * 150 = 30000');
  assert.strictEqual(testPurchase.labourCost, 1000, 'Labour Cost must equal 1000');
  assert.strictEqual(testPurchase.totalPurchaseCost, 31750, 'Total Cost must equal 30000 + 500 + 1000 + 250 = 31750');
  assert.strictEqual(testPurchase.remainingPayment, 10000, 'Remaining farmer due must be 30000 - 20000 = 10000 (excluding truck/labour/other)');
  assert.strictEqual(testPurchase.paymentStatus, 'PARTIAL', 'Payment status must auto-set to PARTIAL');

  // Verify Edit Purchase updates costs, farmer balance, and linked batch
  const editedPurchase = await purchaseService.update(testPurchase.id, {
    truckRent: 700,
    labourCost: 1200,
    otherExpenses: 300,
    amountPaid: 30000,
  });
  assert.strictEqual(editedPurchase.totalPurchaseCost, 32200, 'Updated Total Cost must equal 30000 + 700 + 1200 + 300 = 32200');
  assert.strictEqual(editedPurchase.remainingPayment, 0, 'Farmer balance must be 0 once Farmer Cost (30000) is paid');
  assert.strictEqual(editedPurchase.paymentStatus, 'PAID', 'Payment status must auto-update to PAID');
  console.log('✅ Test 1 Passed: Tobacco purchase formulas, farmer cost separation, edit & payment status verified.');

  // Verify auto-created batch
  const allBatches = await inventoryService.getAll();
  const testBatch = allBatches.find((b) => b.id === testPurchase.batchId || b.purchaseId === testPurchase.id);
  assert(testBatch, 'Inventory batch must be created automatically for purchase');
  assert.strictEqual(testBatch.currentQuantity, 200, 'Batch initial current stock must be 200 Kg');

  // TEST 2: Inventory Stage Skipping & Negative Stock Rejection
  const skipped = await inventoryService.updateStatus(testBatch.id, {
    newStatus: 'Ready for Sale',
    notes: 'Skipping intermediate curing stages for direct wholesale',
    recordedBy: 'QA Suite',
  });
  assert.strictEqual(skipped.processingStatus, 'Ready for Sale', 'Batch must allow skipping stages');

  let negativeBlocked = false;
  try {
    await inventoryService.adjustQuantity(testBatch.id, { newQuantity: -10, reason: 'Invalid test' });
  } catch {
    negativeBlocked = true;
  }
  assert.strictEqual(negativeBlocked, true, 'Negative inventory adjustment must be blocked');
  console.log('✅ Test 2 Passed: Flexible batch stage skipping & negative stock prevention verified.');

  // TEST 3: Sales Oversell Protection + Atomic Stock Deduction + Restoration on Delete
  let oversellBlocked = false;
  try {
    await saleService.create({
      batchId: testBatch.id,
      saleDate: '2026-11-12',
      customerName: 'Oversell Buyer',
      quantitySold: 250, // > 200 available!
      ratePerUnit: 300,
    });
  } catch {
    oversellBlocked = true;
  }
  assert.strictEqual(oversellBlocked, true, 'Selling more than available stock must be rejected');

  const validSale = await saleService.create({
    batchId: testBatch.id,
    saleDate: '2026-11-12',
    customerName: 'QA Wholesale Buyer',
    quantitySold: 200, // Exact depletion!
    ratePerUnit: 300,
    amountPaid: 60000,
  });
  assert.strictEqual(validSale.totalSaleAmount, 60000, 'Sale total must equal 200 * 300 = 60000');

  const depletedBatch = await inventoryService.getById(testBatch.id);
  assert.strictEqual(depletedBatch?.currentQuantity, 0, 'Batch stock must drop to 0');
  assert.strictEqual(depletedBatch?.processingStatus, 'Sold', 'Depleted batch must transition to Sold');

  // Cancel sale and verify stock restoration
  await saleService.delete(validSale.id);
  const restoredBatch = await inventoryService.getById(testBatch.id);
  assert.strictEqual(restoredBatch?.currentQuantity, 200, 'Deleted sale must restore 200 Kg stock');
  console.log('✅ Test 3 Passed: Sales oversell block, atomic deduction, Sold transition & stock restoration verified.');

  // TEST 4: Worker Weekly Salary & Advance Exceeding Earnings Carry-Forward + Duplicate Block
  const testWorker = await workerService.create({
    name: 'QA Male Worker',
    phone: '+91 90000 00002',
    workerType: 'MALE',
    wageCalculationType: 'PUDI_COUNT',
    defaultRate: 5,
    initialAdvance: 0,
  });

  // Give ₹2,500 advance
  const settings = await settingService.get();
  const weekDay = normalizeWeekStartDay(settings.payrollWeekStartDay);
  const test4Week = getPayrollWeekForDate('2026-11-04', weekDay);

  await advanceService.create({
    workerId: testWorker.id,
    amount: 2500,
    date: test4Week.weekStartDate,
    reason: 'QA Advance Test',
  });

  // Log 100 pudi * ₹5 = ₹500 gross inside the configured payroll week
  await workerService.logWork({
    workerId: testWorker.id,
    date: test4Week.weekStartDate,
    workType: 'Urikkaradhu',
    unitsCount: 100,
    rateApplied: 5,
    notes: 'QA Test 4 pudi log',
  });

  // Preview must NOT auto-deduct entire advance; defaults to 0 until MD chooses recovery
  const test4PreviewDefault = await salaryService.previewCalculation(
    testWorker.id,
    test4Week.weekStartDate,
    test4Week.weekEndDate,
    undefined,
    500
  );
  assert.strictEqual(
    test4PreviewDefault.workLogsReferenceAmount,
    500,
    'Logged work reference must reflect 500'
  );
  assert.strictEqual(
    test4PreviewDefault.advanceRecovery,
    0,
    'Advance recovery must default to 0 (must NOT automatically deduct full advance)'
  );
  assert.strictEqual(
    test4PreviewDefault.netSalary,
    500,
    'Default preview Net Salary must remain 500 when recovery is 0'
  );

  // Attempting recovery > gross salary (600 > 500) must be blocked
  let overGrossBlocked = false;
  try {
    await salaryService.generateWeeklySalary({
      workerId: testWorker.id,
      weekStartDate: test4Week.weekStartDate,
      weekEndDate: test4Week.weekEndDate,
      advanceRecovery: 600,
    });
  } catch {
    overGrossBlocked = true;
  }
  assert.strictEqual(overGrossBlocked, true, 'Advance recovery exceeding gross salary must be rejected');

  // Worker earns 100 pudi * ₹5 = ₹500 gross (< ₹2,500 advance!); MD chooses to recover ₹500
  const salary1 = await salaryService.generateWeeklySalary({
    workerId: testWorker.id,
    weekStartDate: test4Week.weekStartDate,
    weekEndDate: test4Week.weekEndDate,
    newAdvance: 0,
    advanceRecovery: 500,
    amountPaid: 0,
  });

  assert(salary1, 'Salary1 must be created');
  assert.strictEqual(salary1.advanceDeduction, 500, 'Advance recovery must equal MD selected ₹500');
  assert.strictEqual(salary1.netSalary, 0, 'Net payable salary must NOT be negative (must be 0)');
  assert.strictEqual(salary1.outstandingAdvance, 2000, 'Remaining ₹2,000 advance must carry forward');

  const updatedWorker = await workerService.getById(testWorker.id);
  assert.strictEqual(updatedWorker?.outstandingAdvance, 2000, 'Worker record must reflect carried-forward ₹2,000 advance');

  // Duplicate check for same worker and week
  let duplicateBlocked = false;
  try {
    await salaryService.generateWeeklySalary({
      workerId: testWorker.id,
      weekStartDate: test4Week.weekStartDate,
      weekEndDate: test4Week.weekEndDate,
    });
  } catch {
    duplicateBlocked = true;
  }
  assert.strictEqual(duplicateBlocked, true, 'Duplicate weekly salary for same worker & week must be blocked');
  console.log('✅ Test 4 Passed: Non-auto advance recovery, over-gross block, carry-forward & duplicate check verified.');

  // TEST 5: Karuppatti Calculation
  const testKar = await karuppattiService.create({
    purchaseDate: '2026-11-11',
    supplierName: 'QA Karuppatti Supplier',
    numberOfMuttai: 10,
    ratePerMuttai: 2250,
    amountPaid: 22500,
  });
  assert.strictEqual(testKar.totalAmount, 22500, 'Karuppatti Total Amount must equal 10 * 2250 = 22500');
  console.log('✅ Test 5 Passed: Karuppatti procurement calculation verified.');

  // TEST 6: Live Dashboard & Profit/Loss Calculations
  const metrics = await dashboardService.getMetrics();
  assert(typeof metrics.totalRevenue === 'number' && metrics.totalFarmers >= 1, 'Dashboard must compute live DB metrics');
  const pnl = await reportService.getProfitAndLoss({ datePreset: 'THIS_MONTH' });
  assert.strictEqual(
    pnl.netProfit,
    pnl.totalRevenue - pnl.totalExpenses,
    'P&L Net Profit must strictly equal Revenue - Total Expenses without double counting'
  );
  console.log('✅ Test 6 Passed: Dynamic Dashboard & P&L accounting verified.');

  // TEST 7: Dynamic Processing Work Types
  const defaults = await workTypeService.getAll();
  assert(defaults.length >= 6, 'At least 6 default Processing Work Types must exist');
  const defaultUrik = defaults.find((w) => w.name === 'Urikkaradhu');
  assert(defaultUrik && defaultUrik.isDefault === true, 'Urikkaradhu must remain a protected default work type');

  let defaultEditBlocked = false;
  try {
    await workTypeService.update(defaultUrik!.id, { name: 'Modified Default' });
  } catch {
    defaultEditBlocked = true;
  }
  assert.strictEqual(defaultEditBlocked, true, 'Default Work Type modification must be blocked');

  const customWt = await workTypeService.create({
    name: 'Mani Sorting QA',
    description: 'Custom test work type',
    defaultRate: 12,
    rateCalculationType: 'PER_MANI',
  });
  assert.strictEqual(customWt.isDefault, false, 'Custom work type must have isDefault=false');
  assert.strictEqual(customWt.isActive, true, 'Custom work type must default to isActive=true');

  let dupWtBlocked = false;
  try {
    await workTypeService.create({
      name: 'mani sorting qa',
      rateCalculationType: 'PER_MANI',
    });
  } catch {
    dupWtBlocked = true;
  }
  assert.strictEqual(dupWtBlocked, true, 'Duplicate work type name (case-insensitive) must be blocked');

  const wtWorker = await workerService.create({
    name: 'Mani QA Worker',
    phone: '+91 90000 00099',
    workerType: 'MALE',
    defaultRate: 5,
  });

  const workLog = await workerService.logWork({
    workerId: wtWorker.id,
    date: '2026-12-07',
    workTypeId: customWt.id,
    workType: customWt.name,
    unitsCount: 10,
    rateApplied: 12,
  });
  assert.strictEqual(workLog.workType, 'Mani Sorting QA', 'Work log must record original Work Type');
  assert.strictEqual(workLog.totalEarnings, 120, 'Work log earnings must equal 10 * 12 = 120');

  // Edit custom work type and verify existing work log retains original Work Type
  const editedWt = await workTypeService.update(customWt.id, {
    name: 'Mani Sorting QA v2',
    defaultRate: 15,
  });
  assert.strictEqual(editedWt.name, 'Mani Sorting QA v2', 'Custom work type name must update');

  const reloadedWorker = await workerService.getById(wtWorker.id);
  const savedLog = reloadedWorker?.workLogs?.find((l: any) => l.id === workLog.id);
  assert.strictEqual(
    savedLog?.workType,
    'Mani Sorting QA',
    'Existing work record must retain its original Work Type name'
  );

  // Deleting used work type must be blocked
  let usedDeleteBlocked = false;
  try {
    await workTypeService.delete(customWt.id);
  } catch {
    usedDeleteBlocked = true;
  }
  assert.strictEqual(usedDeleteBlocked, true, 'Deleting a work type used in work records must be blocked');

  // Deactivating used work type must succeed and hide from activeOnly list
  const deactivatedWt = await workTypeService.setActiveStatus(customWt.id, false);
  assert.strictEqual(deactivatedWt.isActive, false, 'Custom work type must be deactivated');
  const activeOnlyList = await workTypeService.getAll({ activeOnly: true });
  assert(!activeOnlyList.some((w) => w.id === customWt.id), 'Deactivated work type must not appear in activeOnly dropdown');

  // Unused work type can be deleted cleanly
  const unusedWt = await workTypeService.create({
    name: 'Unused Temp Type',
    rateCalculationType: 'PER_DAY',
  });
  await workTypeService.delete(unusedWt.id);
  const afterDelete = await workTypeService.getById(unusedWt.id);
  assert.strictEqual(afterDelete, null, 'Unused custom work type must be deletable');

  // Clean up test worker & work type from test run
  await workerService.delete(wtWorker.id);
  await workTypeService.delete(customWt.id);
  console.log('✅ Test 7 Passed: Dynamic Processing Work Types CRUD, protection, retention & deactivation verified.');

  // TEST 8: Combined Multi-Farmer Processing Batch Workflow
  const pf1 = await farmerService.create({ name: 'PB Farmer Alpha', phone: '+91 90000 11111', village: 'Alpha' });
  const pf2 = await farmerService.create({ name: 'PB Farmer Beta', phone: '+91 90000 22222', village: 'Beta' });
  const pp1 = await purchaseService.create({
    farmerId: pf1.id,
    purchaseDate: '2026-12-08',
    tobaccoQuantity: 600,
    ratePerUnit: 140,
    amountPaid: 84000,
  });
  const pp2 = await purchaseService.create({
    farmerId: pf2.id,
    purchaseDate: '2026-12-08',
    tobaccoQuantity: 400,
    ratePerUnit: 150,
    amountPaid: 60000,
  });

  const avail = await processingService.getAvailableSourceBatches();
  const srcB1 = avail.find((b) => b.id === pp1.batchId || b.purchaseId === pp1.id)!;
  const srcB2 = avail.find((b) => b.id === pp2.batchId || b.purchaseId === pp2.id)!;
  assert(srcB1 && srcB2, 'Both farmer purchase batches must appear in available sources');

  // Partial allocation (350/600 from B1) + full allocation (400/400 from B2)
  const pb = await processingService.createProcessingBatch({
    items: [
      { sourceBatchId: srcB1.id, allocatedQuantity: 350 },
      { sourceBatchId: srcB2.id, allocatedQuantity: 400 },
    ],
    warehouseLocation: 'Processing Floor 1',
    notes: 'Combined Grade-A blend',
  });
  assert(pb && /^PB-\d{3,}$/.test(pb.batchCode), 'Processing batch code must follow PB-001 format');
  assert.strictEqual(pb!.totalQuantity, 750, 'Total combined quantity must equal 350 + 400 = 750');
  assert.strictEqual(pb!.items.length, 2, 'Source traceability items must preserve both farmer batches');

  const updatedB1 = await inventoryService.getById(srcB1.id);
  const updatedB2 = await inventoryService.getById(srcB2.id);
  assert.strictEqual(updatedB1?.currentQuantity, 250, 'Partial allocation must leave 250 Kg in source batch B1');
  assert.strictEqual(updatedB2?.currentQuantity, 0, 'Full allocation must leave 0 Kg in source batch B2');

  // Prevent over-allocation / duplicate allocation of already-allocated stock
  let overAllocBlocked = false;
  try {
    await processingService.createProcessingBatch({
      items: [{ sourceBatchId: srcB1.id, allocatedQuantity: 300 }], // only 250 left!
    });
  } catch {
    overAllocBlocked = true;
  }
  assert.strictEqual(overAllocBlocked, true, 'Over-allocation beyond remaining stock must be blocked');

  // Record stages against Processing Batch
  const s1 = await processingService.recordBatchStage(pb!.id, {
    processingStage: 'Urikkaradhu',
    processingDate: '2026-12-08',
    quantity: 750,
    maleWorkers: 3,
    femaleWorkers: 5,
    labourRate: 4.5,
    otherExpenses: 200,
    notes: 'Stripping completed',
  });
  assert.strictEqual(s1.record.totalLabourCost, 3375, 'Labour cost must equal 750 * 4.5 = 3375');

  const s2 = await processingService.recordBatchStage(pb!.id, {
    processingStage: 'Muttai Kattudhal',
    processingDate: '2026-12-08',
    quantity: 720,
    maleWorkers: 4,
    femaleWorkers: 2,
    labourRate: 7,
    otherExpenses: 300,
    notes: 'Final muttai packing',
  });
  assert.strictEqual(
    s2.processingBatch?.totalProcessingExpense,
    3375 + 200 + 5040 + 300,
    'Total processing expense must sum all stage labour + other expenses (8915)'
  );

  // Complete Processing Batch -> creates Ready for Sale output inventory
  const completed = await processingService.completeProcessingBatch(pb!.id, {
    finalProcessedQuantity: 720,
    warehouseLocation: 'Dispatch Bay 1',
  });
  assert.strictEqual(completed.processingBatch?.status, 'COMPLETED', 'Batch status must be COMPLETED');
  assert.strictEqual(completed.outputBatch.currentQuantity, 720, 'Output batch must hold 720 Kg');
  assert.strictEqual(completed.outputBatch.processingStatus, 'Ready for Sale', 'Output batch must be Ready for Sale');

  // Sell from completed output batch
  const pbSale = await saleService.create({
    batchId: completed.outputBatch.id,
    saleDate: '2026-12-08',
    customerName: 'Combined Batch Buyer',
    quantitySold: 200,
    ratePerUnit: 310,
  });
  const afterSaleOut = await inventoryService.getById(completed.outputBatch.id);
  assert.strictEqual(afterSaleOut?.currentQuantity, 520, 'Sale must deduct 200 Kg from completed output batch');

  // Clean up Test 8 records from local store
  await saleService.delete(pbSale.id);
  const dbStore = (await import('../lib/db.js')).default;
  const raw = dbStore.getRawStore();
  raw.batches = raw.batches.filter((b) => b.id !== completed.outputBatch.id);
  raw.processingRecords = raw.processingRecords.filter((r) => r.processingBatchId !== pb!.id);
  raw.processingBatchItems = raw.processingBatchItems.filter((i) => i.processingBatchId !== pb!.id);
  raw.processingBatches = raw.processingBatches.filter((b) => b.id !== pb!.id);
  raw.expenses = raw.expenses.filter((e) => e.relatedBatchNumber !== pb!.batchCode);
  dbStore.persist();
  await purchaseService.delete(pp1.id);
  await purchaseService.delete(pp2.id);
  await farmerService.delete(pf1.id);
  await farmerService.delete(pf2.id);
  console.log('✅ Test 8 Passed: Combined Multi-Farmer Processing Batch workflow, partial allocation & completion verified.');

  // Clean up test records so demo seed remains clean
  await karuppattiService.delete(testKar.id);
  await workerService.delete(testWorker.id);
  await purchaseService.delete(testPurchase.id);
  await farmerService.delete(testFarmer.id);

  // Clean up any leftover Test 9 workers from interrupted runs
  const existingWorkers = await workerService.getAll();
  const dbMgrPre = (await import('../lib/db.js')).default;
  const prismaPre = (await import('../lib/prisma.js')).default;
  for (const w of existingWorkers) {
    if (w.name === 'QA Summary Male' || w.name === 'QA Summary Female') {
      if (dbMgrPre.isUsingPrisma()) {
        const sIds = (await prismaPre.weeklySalary.findMany({ where: { workerId: w.id }, select: { id: true } })).map((x) => x.id);
        if (sIds.length > 0) {
          await prismaPre.expense.deleteMany({ where: { sourceReferenceId: { in: sIds } } });
        }
      }
      await workerService.delete(w.id);
    }
  }

  // TEST 9: Workforce Salary Summary (Male Piece-Rate vs Female Daily-Wage) & Worker Modal Date Filters
  const todayStr = new Date().toISOString().split('T')[0];
  const oldDateStr = '2025-01-15';
  const currentPayrollWeek = getPayrollWeekForDate(todayStr, weekDay);

  const baselineToday = await workerService.getSalarySummary({ datePreset: 'TODAY' });
  const baselineWeek = await workerService.getSalarySummary({
    datePreset: 'CUSTOM',
    startDate: currentPayrollWeek.weekStartDate,
    endDate: currentPayrollWeek.weekEndDate,
  });
  const baselineAll = await workerService.getSalarySummary({ datePreset: 'ALL' });

  const qMale = await workerService.create({
    name: 'QA Summary Male',
    phone: '+91 98888 00001',
    workerType: 'MALE',
    wageCalculationType: 'PUDI_COUNT',
    defaultRate: 6,
    initialAdvance: 100,
  });
  const qFemale = await workerService.create({
    name: 'QA Summary Female',
    phone: '+91 98888 00002',
    workerType: 'FEMALE',
    wageCalculationType: 'DAILY_WAGE',
    defaultRate: 400,
    initialAdvance: 0,
  });

  // Male logs: 100 pudi today (600) + 50 pudi old date (300)
  await workerService.logWork({
    workerId: qMale.id,
    date: todayStr,
    workType: 'Urikkaradhu',
    unitsCount: 100,
    rateApplied: 6,
    notes: 'Today pudi work',
  });
  await workerService.logWork({
    workerId: qMale.id,
    date: oldDateStr,
    workType: 'Urikkaradhu',
    unitsCount: 50,
    rateApplied: 6,
    notes: 'Historical pudi work',
  });

  // Female logs: 1 day today (400), pay ₹250 via weekly salary statement
  await workerService.logWork({
    workerId: qFemale.id,
    date: todayStr,
    workType: 'Perikkaradhu',
    unitsCount: 1,
    rateApplied: 400,
    notes: 'Today daily wage',
  });
  const femaleSal = await salaryService.generateWeeklySalary({
    workerId: qFemale.id,
    weekStartDate: currentPayrollWeek.weekStartDate,
    weekEndDate: currentPayrollWeek.weekEndDate,
    newAdvance: 0,
    amountPaid: 250,
    notes: 'Partial wage payout',
  });

  // 1) Verify TODAY salary summary deltas (earned from today's logs)
  const afterToday = await workerService.getSalarySummary({ datePreset: 'TODAY' });
  assert.strictEqual(
    afterToday.totalWorkforce - baselineToday.totalWorkforce,
    2,
    'Workforce count must increase by 2'
  );
  assert.strictEqual(
    afterToday.maleSalary.earned - baselineToday.maleSalary.earned,
    600,
    'TODAY male earned salary must only count today work log (600)'
  );
  assert.strictEqual(
    afterToday.femaleSalary.earned - baselineToday.femaleSalary.earned,
    400,
    'TODAY female earned salary must equal 400'
  );

  // Verify payroll-week CUSTOM summary captures the current weekly salary slip payment (250 paid, 150 pending)
  const afterWeek = await workerService.getSalarySummary({
    datePreset: 'CUSTOM',
    startDate: currentPayrollWeek.weekStartDate,
    endDate: currentPayrollWeek.weekEndDate,
  });
  assert.strictEqual(
    afterWeek.femaleSalary.paid - baselineWeek.femaleSalary.paid,
    250,
    'Payroll week female paid salary must equal 250'
  );
  assert.strictEqual(
    afterWeek.femaleSalary.pending - baselineWeek.femaleSalary.pending,
    150,
    'Payroll week female pending salary must equal 150'
  );

  // 2) Verify ALL TIME salary summary includes historical male log (600 + 300 = 900)
  const afterAll = await workerService.getSalarySummary({ datePreset: 'ALL' });
  assert.strictEqual(
    afterAll.maleSalary.earned - baselineAll.maleSalary.earned,
    900,
    'ALL male earned salary must sum today + historical work logs (900)'
  );

  // 3) Verify isolated worker details modal API & date filter
  const maleTodayDetail = await workerService.getById(qMale.id, { datePreset: 'TODAY' });
  assert.strictEqual(maleTodayDetail?.workLogs.length, 1, 'Worker detail TODAY filter must return only 1 log');
  assert.strictEqual(maleTodayDetail?.summary.earned, 600, 'Worker detail TODAY earned must be 600');
  assert(
    maleTodayDetail?.workLogs.every((l: any) => l.workerId === qMale.id),
    'Worker detail logs must belong strictly to selected worker'
  );

  const maleCustomDetail = await workerService.getById(qMale.id, {
    datePreset: 'CUSTOM',
    startDate: '2025-01-01',
    endDate: '2025-01-31',
  });
  assert.strictEqual(maleCustomDetail?.workLogs.length, 1, 'Custom Jan 2025 filter must isolate historical log');
  assert.strictEqual(maleCustomDetail?.summary.earned, 300, 'Custom Jan 2025 earned must be 300');

  const femaleWeekDetail = await workerService.getById(qFemale.id, {
    datePreset: 'CUSTOM',
    startDate: currentPayrollWeek.weekStartDate,
    endDate: currentPayrollWeek.weekEndDate,
  });
  assert.strictEqual(femaleWeekDetail?.summary.paid, 250, 'Female detail paid must be 250');
  assert.strictEqual(femaleWeekDetail?.summary.pending, 150, 'Female detail pending must be 150');

  // Cleanup Test 9 temporary records & generated expense
  const dbMgr = (await import('../lib/db.js')).default;
  const prismaClient = (await import('../lib/prisma.js')).default;
  if (dbMgr.isUsingPrisma() && femaleSal) {
    await prismaClient.expense.deleteMany({ where: { sourceReferenceId: femaleSal.id } });
  } else if (femaleSal) {
    const rawS = dbMgr.getRawStore();
    rawS.expenses = rawS.expenses.filter((e) => e.sourceReferenceId !== femaleSal.id);
    dbMgr.persist();
  }
  await workerService.delete(qMale.id);
  await workerService.delete(qFemale.id);
  console.log('✅ Test 9 Passed: Male/Female Salary Summary & Worker Details Modal Date Filtering verified.');

  // TEST 10: Payroll Period Alignment, Overlap Prevention, Work-Log Locking & Historical Overlap Audit
  for (const w of await workerService.getAll()) {
    if (w.name === 'QA Payroll Lock Worker') {
      await workerService.delete(w.id);
    }
  }
  const pWorker = await workerService.create({
    name: 'QA Payroll Lock Worker',
    phone: '+91 96666 00001',
    workerType: 'FEMALE',
    wageCalculationType: 'DAILY_WAGE',
    defaultRate: 400,
    initialAdvance: 0,
  });

  const week1 = getPayrollWeekForDate('2026-10-07', weekDay);
  const week2Start = addDaysYmd(week1.weekEndDate, 1);
  const week2 = getPayrollWeekForDate(week2Start, weekDay);

  const wLog1 = await workerService.logWork({
    workerId: pWorker.id,
    date: addDaysYmd(week1.weekStartDate, 1),
    workType: 'Urikkaradhu',
    unitsCount: 1,
    rateApplied: 400,
  });
  const wLog2 = await workerService.logWork({
    workerId: pWorker.id,
    date: addDaysYmd(week1.weekStartDate, 2),
    workType: 'Perikkaradhu',
    unitsCount: 1,
    rateApplied: 400,
  });
  await workerService.logWork({
    workerId: pWorker.id,
    date: addDaysYmd(week2.weekStartDate, 1),
    workType: 'Urikkaradhu',
    unitsCount: 1,
    rateApplied: 400,
  });

  // A) Reject non-aligned / wrong-span period (e.g. Wed-Tue 03/12-09/12 style)
  let nonAlignedBlocked = false;
  try {
    await salaryService.generateWeeklySalary({
      workerId: pWorker.id,
      weekStartDate: addDaysYmd(week1.weekStartDate, 1),
      weekEndDate: addDaysYmd(week1.weekEndDate, 1),
    });
  } catch {
    nonAlignedBlocked = true;
  }
  assert.strictEqual(nonAlignedBlocked, true, 'Non-aligned payroll week dates must be rejected by backend');

  // B) Generate Week 1 salary -> calculates 2 logs = ₹800 and locks both work logs
  const pSal1 = await salaryService.generateWeeklySalary({
    workerId: pWorker.id,
    weekStartDate: week1.weekStartDate,
    weekEndDate: week1.weekEndDate,
    amountPaid: 800,
  });
  assert.strictEqual(pSal1.grossSalary, 800, 'Week 1 gross must equal 2 * 400 = 800');
  assert.strictEqual(pSal1.workLogs.length, 2, 'Week 1 slip must lock both work logs');
  assert(
    pSal1.workLogs.every((l: any) => l.isLocked === true && l.salaryId === pSal1.id),
    'Included work logs must be locked with salaryId'
  );

  // C) Preview for Week 1 now shows conflict & 0 eligible logs, 2 settled logs
  const pPreview = await salaryService.previewCalculation(
    pWorker.id,
    week1.weekStartDate,
    week1.weekEndDate
  );
  assert.strictEqual(pPreview.hasConflict, true, 'Re-previewing settled week must flag conflict');
  assert.strictEqual(pPreview.eligibleLogs.length, 0, 'Settled week must have 0 eligible logs');
  assert.strictEqual(pPreview.alreadySettledLogs.length, 2, 'Settled week must show 2 locked logs');

  // D) Reject direct duplicate workLogIds submission across consecutive Week 2
  let duplicateLogBlocked = false;
  try {
    await salaryService.generateWeeklySalary({
      workerId: pWorker.id,
      weekStartDate: week2.weekStartDate,
      weekEndDate: week2.weekEndDate,
      workLogIds: [wLog1.id, wLog2.id],
    });
  } catch {
    duplicateLogBlocked = true;
  }
  assert.strictEqual(duplicateLogBlocked, true, 'Re-using already locked work logs must be blocked');

  // E) Consecutive non-overlapping Week 2 succeeds cleanly with its own ₹400 log
  const pSal2 = await salaryService.generateWeeklySalary({
    workerId: pWorker.id,
    weekStartDate: week2.weekStartDate,
    weekEndDate: week2.weekEndDate,
    amountPaid: 400,
  });
  assert.strictEqual(pSal2.grossSalary, 400, 'Consecutive Week 2 gross must equal ₹400');

  // F) Historical Overlap Audit checks without failing
  const auditReport = await salaryService.getOverlapAudit();
  assert(Array.isArray(auditReport.cases), 'Overlap audit report must return cases array');

  // Cleanup Test 10 temporary records
  if (dbMgr.isUsingPrisma()) {
    await prismaClient.expense.deleteMany({
      where: { sourceReferenceId: { in: [pSal1.id, pSal2.id] } },
    });
  } else {
    const rawS = dbMgr.getRawStore();
    rawS.expenses = rawS.expenses.filter(
      (e) => e.sourceReferenceId !== pSal1.id && e.sourceReferenceId !== pSal2.id
    );
    dbMgr.persist();
  }
  await workerService.delete(pWorker.id);
  console.log('✅ Test 10 Passed: Non-overlapping payroll cycle, work-log locking, duplicate block & overlap audit verified.');

  // TEST 11: Managing Director Manual Advance Recovery, Multiple Mid-Week Advances & FIFO Ledger
  for (const w of await workerService.getAll()) {
    if (w.name === 'QA Recovery Worker' || w.name === 'QA ZeroAdv Worker') {
      if (dbMgr.isUsingPrisma()) {
        const sIds = (await prismaClient.weeklySalary.findMany({ where: { workerId: w.id }, select: { id: true } })).map((x) => x.id);
        if (sIds.length > 0) await prismaClient.expense.deleteMany({ where: { sourceReferenceId: { in: sIds } } });
      }
      await workerService.delete(w.id);
    }
  }

  const rWorker = await workerService.create({
    name: 'QA Recovery Worker',
    phone: '+91 94444 00001',
    workerType: 'FEMALE',
    wageCalculationType: 'DAILY_WAGE',
    defaultRate: 400,
    initialAdvance: 0,
  });
  const zeroAdvWorker = await workerService.create({
    name: 'QA ZeroAdv Worker',
    phone: '+91 94444 00002',
    workerType: 'MALE',
    wageCalculationType: 'PUDI_COUNT',
    defaultRate: 5,
    initialAdvance: 0,
  });

  const rwWeek1 = getPayrollWeekForDate('2026-08-12', weekDay);
  const rwWeek2 = getPayrollWeekForDate(addDaysYmd(rwWeek1.weekEndDate, 1), weekDay);

  // Worker earns ₹2,800 (7 * 400) in Week 1, receives TWO advances (₹1,000 + ₹1,200 = ₹2,200) on different days
  await workerService.logWork({
    workerId: rWorker.id,
    date: addDaysYmd(rwWeek1.weekStartDate, 1),
    workType: 'Urikkaradhu',
    unitsCount: 7,
    rateApplied: 400,
  });
  await advanceService.create({
    workerId: rWorker.id,
    amount: 1000,
    date: addDaysYmd(rwWeek1.weekStartDate, 2),
    paymentMethod: 'CASH',
    notes: 'Tuesday advance',
  });
  await advanceService.create({
    workerId: rWorker.id,
    amount: 1200,
    date: addDaysYmd(rwWeek1.weekStartDate, 4),
    paymentMethod: 'UPI',
    notes: 'Thursday advance',
  });

  // Preview Week 1 with manual Weekly Salary Amount 2800: Previous = 0, Advances = 2200, Recovery = 1000
  const rwPreview1 = await salaryService.previewCalculation(
    rWorker.id,
    rwWeek1.weekStartDate,
    rwWeek1.weekEndDate,
    undefined,
    2800,
    0,
    1000
  );
  assert.strictEqual(rwPreview1.grossSalary, 2800);
  assert.strictEqual(rwPreview1.previousAdvanceBalance, 0, 'Previous advance must be 0 (no double counting)');
  assert.strictEqual(rwPreview1.advancesGivenDuringWeek, 2200, 'Week advances must sum 1000 + 1200 = 2200');
  assert.strictEqual(rwPreview1.totalAdvance, 2200);
  assert.strictEqual(rwPreview1.advanceRecovery, 1000);
  assert.strictEqual(rwPreview1.netSalary, 1800, 'Net Payable = 2800 - 1000 = 1800');
  assert.strictEqual(rwPreview1.remainingAdvanceBalance, 1200, 'Remaining Advance = 2200 - 1000 = 1200');

  // Cannot recover more than Total Outstanding Advance (e.g. 2500 > 2200)
  let overAdvBlocked = false;
  try {
    await salaryService.generateWeeklySalary({
      workerId: rWorker.id,
      weekStartDate: rwWeek1.weekStartDate,
      weekEndDate: rwWeek1.weekEndDate,
      grossSalary: 2800,
      advanceRecovery: 2500,
    });
  } catch {
    overAdvBlocked = true;
  }
  assert.strictEqual(overAdvBlocked, true, 'Recovery exceeding Total Outstanding Advance must fail');

  // Finalize Week 1 with manual ₹2,800 salary & ₹1,000 advance deduction
  const rwSal1 = await salaryService.generateWeeklySalary({
    workerId: rWorker.id,
    weekStartDate: rwWeek1.weekStartDate,
    weekEndDate: rwWeek1.weekEndDate,
    grossSalary: 2800,
    advanceRecovery: 1000,
    amountPaid: 1800,
  });
  assert.strictEqual(rwSal1.netSalary, 1800);
  assert.strictEqual(rwSal1.advanceDeduction, 1000);
  assert.strictEqual(rwSal1.outstandingAdvance, 1200);

  // Week 2 WITHOUT any work logs: manual Weekly Salary = ₹3,500, Previous Advance = ₹1,200, Recovery = ₹500
  const rwPreview2 = await salaryService.previewCalculation(
    rWorker.id,
    rwWeek2.weekStartDate,
    rwWeek2.weekEndDate,
    undefined,
    3500,
    0,
    500
  );
  assert.strictEqual(rwPreview2.hasConflict, false, 'Manual salary without work logs must be allowed');
  assert.strictEqual(rwPreview2.grossSalary, 3500);
  assert.strictEqual(rwPreview2.previousAdvanceBalance, 1200, 'Carried-forward ₹1,200 must become Week 2 Previous Balance');
  assert.strictEqual(rwPreview2.advancesGivenDuringWeek, 0);
  assert.strictEqual(rwPreview2.netSalary, 3000, 'Week 2 Net Payable = 3500 - 500 = 3000');
  assert.strictEqual(rwPreview2.remainingAdvanceBalance, 700, 'Week 2 Remaining Advance = 1200 - 500 = 700');

  const rwSal2 = await salaryService.generateWeeklySalary({
    workerId: rWorker.id,
    weekStartDate: rwWeek2.weekStartDate,
    weekEndDate: rwWeek2.weekEndDate,
    grossSalary: 3500,
    advanceRecovery: 500,
    amountPaid: 3000,
  });
  assert.strictEqual(rwSal2.netSalary, 3000);
  assert.strictEqual(rwSal2.outstandingAdvance, 700);

  // Check worker advance ledger accuracy
  const ledger = await advanceService.getWorkerLedger(rWorker.id);
  assert.strictEqual(ledger.summary.totalAdvancesIssued, 2200);
  assert.strictEqual(ledger.summary.totalRecoveredFromSalary, 1500);
  assert.strictEqual(ledger.summary.currentOutstandingAdvance, 700);

  // Zero-advance male worker without work logs can still have manual salary, but fails if advanceRecovery > 0
  let zeroAdvRecoveryBlocked = false;
  try {
    await salaryService.generateWeeklySalary({
      workerId: zeroAdvWorker.id,
      weekStartDate: rwWeek1.weekStartDate,
      weekEndDate: rwWeek1.weekEndDate,
      grossSalary: 1500,
      advanceRecovery: 100,
    });
  } catch {
    zeroAdvRecoveryBlocked = true;
  }
  assert.strictEqual(zeroAdvRecoveryBlocked, true, 'Worker with ₹0 advance cannot have > 0 recovery');

  // Verify weekly sheet lists ALL active workers as READY even with 0 work logs
  const sheetCheck = await salaryService.getWeeklyPayrollSheet(
    rwWeek2.weekStartDate,
    rwWeek2.weekEndDate
  );
  const zeroWorkerRow = sheetCheck.rows.find((r: any) => r.workerId === zeroAdvWorker.id);
  assert.strictEqual(zeroWorkerRow?.rowState, 'READY', 'Worker with 0 logs must still be READY for manual Enter Salary');

  // Verify worker-wise salary details API returns daily breakdown, advance breakdown & actual stored history rows
  const detailCheck = await salaryService.getWorkerSalaryDetails(
    rWorker.id,
    rwWeek1.weekStartDate,
    rwWeek1.weekEndDate
  );
  assert.strictEqual(detailCheck.dailyWorkRecords.length, 1, 'Week 1 detail must include daily work log');
  assert.strictEqual(detailCheck.dailyWorkRecords[0].isSettled, true, 'Settled work log must be flagged isSettled');
  assert.strictEqual(detailCheck.settlementState.rowState, 'SETTLED', 'Exact week with 0 unsettled logs must be SETTLED');
  assert(detailCheck.historyRows.length >= 4, 'History must include both weekly salary slips and both advance entries');

  // Adding a brand-new unsettled work log in Week 1 makes that new log READY without unblocking settled log #1
  await workerService.logWork({
    workerId: rWorker.id,
    date: addDaysYmd(rwWeek1.weekStartDate, 5),
    workType: 'Urikkaradhu',
    unitsCount: 1,
    rateApplied: 450,
  });
  const detailWithNewWork = await salaryService.getWorkerSalaryDetails(
    rWorker.id,
    rwWeek1.weekStartDate,
    rwWeek1.weekEndDate
  );
  assert.strictEqual(detailWithNewWork.settlementState.canPayNewSalary, true, 'New unsettled work log must allow new settlement');
  assert.strictEqual(detailWithNewWork.earningsSummary.unsettledEarnings, 450, 'Only new unsettled log (₹450) should be counted');
  assert.strictEqual(detailWithNewWork.earningsSummary.settledEarnings, 2800, 'Previously settled log (₹2,800) must remain settled');

  // Cleanup Test 11 temporary records
  if (dbMgr.isUsingPrisma()) {
    await prismaClient.expense.deleteMany({
      where: { sourceReferenceId: { in: [rwSal1.id, rwSal2.id] } },
    });
  } else {
    const rawS = dbMgr.getRawStore();
    rawS.expenses = rawS.expenses.filter(
      (e) => e.sourceReferenceId !== rwSal1.id && e.sourceReferenceId !== rwSal2.id
    );
    dbMgr.persist();
  }
  await workerService.delete(rWorker.id);
  await workerService.delete(zeroAdvWorker.id);
  console.log('✅ Test 11 Passed: Editable MD advance recovery, multi-day advances & FIFO advance ledger verified.');

  // TEST 12: Safe Batch/Purchase Deletion vs Archiving with Processing History
  const archFarmer = await farmerService.create({
    name: 'QA Archive Farmer',
    phone: '+91 90000 55555',
    village: 'ArchiveVille',
  });
  const unusedPur = await purchaseService.create({
    farmerId: archFarmer.id,
    purchaseDate: '2026-12-11',
    tobaccoQuantity: 100,
    ratePerUnit: 120,
    amountPaid: 12000,
  });
  const linkedPur = await purchaseService.create({
    farmerId: archFarmer.id,
    purchaseDate: '2026-12-11',
    tobaccoQuantity: 500,
    ratePerUnit: 130,
    amountPaid: 65000,
  });

  // A) Deleting unused purchase & batch must succeed cleanly
  await purchaseService.delete(unusedPur.id);
  const checkDeletedPur = await purchaseService.getById(unusedPur.id);
  assert.strictEqual(checkDeletedPur, null, 'Unused purchase must be permanently deleted');

  // B) Allocate linked batch to a Processing Batch -> creates BatchToProcessingBatchItem relation
  const linkedAvail = await processingService.getAvailableSourceBatches();
  const linkedSrcBatch = linkedAvail.find((b) => b.id === linkedPur.batchId || b.purchaseId === linkedPur.id)!;
  assert(linkedSrcBatch, 'Linked batch must be available before archiving');

  const testPb = await processingService.createProcessingBatch({
    items: [{ sourceBatchId: linkedSrcBatch.id, allocatedQuantity: 200 }],
    notes: 'QA Test 12 relation check',
  });
  await processingService.recordBatchStage(testPb!.id, {
    processingStage: 'Urikkaradhu',
    processingDate: '2026-12-11',
    quantity: 200,
    maleWorkers: 2,
    femaleWorkers: 2,
    labourRate: 5,
  });

  // C) Attempting to delete linked Purchase or Inventory Batch must throw friendly conflict message
  let purDeleteErr = '';
  try {
    await purchaseService.delete(linkedPur.id);
  } catch (err: any) {
    purDeleteErr = err.message;
  }
  assert.strictEqual(
    purDeleteErr,
    'This batch has processing records and cannot be deleted. You can archive this batch instead.'
  );

  let batchDeleteErr = '';
  try {
    await inventoryService.delete(linkedSrcBatch.id);
  } catch (err: any) {
    batchDeleteErr = err.message;
  }
  assert.strictEqual(
    batchDeleteErr,
    'This batch has processing records and cannot be deleted. You can archive this batch instead.'
  );

  // D) Archive the purchase & batch -> hidden from active lists & available sources, while processing history stays intact
  await purchaseService.archive(linkedPur.id, {
    reason: 'QA archive test',
    recordedBy: 'QA Admin',
  });

  const activeBatches = await inventoryService.getAll();
  assert(!activeBatches.some((b) => b.id === linkedSrcBatch.id), 'Archived batch must not appear in default active inventory');
  const archivedIncluded = await inventoryService.getAll({ includeArchived: true });
  const archivedRow = archivedIncluded.find((b) => b.id === linkedSrcBatch.id);
  assert.strictEqual(archivedRow?.isArchived, true, 'Archived batch must appear when includeArchived=true');

  const availAfterArchive = await processingService.getAvailableSourceBatches();
  assert(!availAfterArchive.some((b) => b.id === linkedSrcBatch.id), 'Archived batch cannot be allocated to new processing batches');

  // Verify Processing History & Batch Audit Timeline remain 100% accessible after archiving
  const pbAfterArchive = await processingService.getBatchById(testPb!.id);
  assert.strictEqual(pbAfterArchive?.items.length, 1, 'ProcessingBatchItem must remain intact after batch archive');
  assert.strictEqual(pbAfterArchive?.processingRecords.length, 1, 'ProcessingRecord history must remain intact after batch archive');
  const batchDetailAfterArchive = await inventoryService.getById(linkedSrcBatch.id);
  assert(
    batchDetailAfterArchive?.batchEvents.some((e: any) => e.eventType === 'ARCHIVED'),
    'Batch audit timeline must record ARCHIVED event'
  );

  // Cleanup Test 12 records cleanly
  if (dbMgr.isUsingPrisma()) {
    await prismaClient.expense.deleteMany({
      where: {
        OR: [
          { sourceReferenceId: testPb!.id },
          { relatedBatchNumber: testPb!.batchCode },
          { sourceReferenceId: linkedPur.id },
        ],
      },
    });
    await prismaClient.processingBatch.delete({ where: { id: testPb!.id } });
    await prismaClient.batchEvent.deleteMany({ where: { batchId: linkedSrcBatch.id } });
    await prismaClient.batch.delete({ where: { id: linkedSrcBatch.id } });
    await prismaClient.purchase.delete({ where: { id: linkedPur.id } });
  } else {
    const rawS = dbMgr.getRawStore();
    rawS.processingRecords = rawS.processingRecords.filter((r) => r.processingBatchId !== testPb!.id);
    rawS.processingBatchItems = rawS.processingBatchItems.filter((i) => i.processingBatchId !== testPb!.id);
    rawS.processingBatches = rawS.processingBatches.filter((b) => b.id !== testPb!.id);
    rawS.expenses = rawS.expenses.filter(
      (e) =>
        e.sourceReferenceId !== testPb!.id &&
        e.relatedBatchNumber !== testPb!.batchCode &&
        e.sourceReferenceId !== linkedPur.id
    );
    rawS.batchEvents = rawS.batchEvents.filter((e) => e.batchId !== linkedSrcBatch.id);
    rawS.batches = rawS.batches.filter((b) => b.id !== linkedSrcBatch.id);
    rawS.purchases = rawS.purchases.filter((p) => p.id !== linkedPur.id);
    dbMgr.persist();
  }
  await farmerService.delete(archFarmer.id);
  console.log('✅ Test 12 Passed: Batch deletion conflict block, safe archiving & processing history preservation verified.');

  // =========================================================================
  // TEST 13: Orphaned EXP-SAL-* Expense Collision Safety on Confirm & Pay Salary
  // =========================================================================
  const w13 = await workerService.create({
    name: 'Test Expense Collision Worker',
    phone: '9888877713',
    workerType: 'FEMALE',
    wageCalculationType: 'DAILY_WAGE',
    defaultRate: 400,
  });

  await workerService.logWork({
    workerId: w13.id,
    date: '2026-12-07',
    workType: 'Urikkaradhu',
    unitsCount: 1,
    rateApplied: 400,
  });

  // Pre-seed a conflicting expense matching the next EXP-SAL-SAL-YYYY-NNNN
  const nextSalNumPreview = await (salaryService as any).generateNextSalaryNumber();
  const conflictingExpNum = `EXP-SAL-${nextSalNumPreview}`;
  let seededConflictExpId = '';
  if (dbMgr.isUsingPrisma()) {
    const existingExp = await prismaClient.expense.findUnique({
      where: { expenseNumber: conflictingExpNum },
    });
    if (!existingExp) {
      const seeded = await prismaClient.expense.create({
        data: {
          expenseNumber: conflictingExpNum,
          expenseDate: new Date(),
          category: 'Worker Salaries',
          amount: 100,
          description: 'QA Test 13 simulated orphan expense',
          paymentMethod: 'CASH',
          isAutoGenerated: true,
          sourceModule: 'SALARIES',
          sourceReferenceId: '000000000000000000000013',
        },
      });
      seededConflictExpId = seeded.id;
    }
  } else {
    const rawS = dbMgr.getRawStore();
    if (!rawS.expenses.some((e) => e.expenseNumber === conflictingExpNum)) {
      seededConflictExpId = dbMgr.generateId();
      rawS.expenses.push({
        id: seededConflictExpId,
        expenseNumber: conflictingExpNum,
        expenseDate: new Date().toISOString(),
        category: 'Worker Salaries',
        amount: 100,
        description: 'QA Test 13 simulated orphan expense',
        paymentMethod: 'CASH',
        isAutoGenerated: true,
        sourceModule: 'SALARIES',
        sourceReferenceId: 'orphan-13',
        notes: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      dbMgr.persist();
    }
  }

  // Confirm & Pay partial amount first (250 out of 400), then balance payout (150)
  const sal13 = await salaryService.generateWeeklySalary({
    workerId: w13.id,
    weekStartDate: '2026-12-07',
    weekEndDate: '2026-12-13',
    grossSalary: 400,
    advanceRecovery: 0,
    amountPaid: 250,
    paymentMethod: 'CASH',
  });
  assert(sal13, 'Salary generation must succeed even when EXP-SAL-* base number already exists');
  assert.strictEqual(sal13!.amountPaid, 250);

  const sal13Paid = await salaryService.markPaid(sal13!.id, 150, 'Balance payout', 'UPI');
  assert.strictEqual(sal13Paid?.paymentStatus, 'PAID', 'Partial salary must transition to PAID after balance payout');

  // Cleanup Test 13 rows
  if (dbMgr.isUsingPrisma()) {
    await prismaClient.expense.deleteMany({
      where: {
        OR: [
          { sourceReferenceId: sal13!.id },
          ...(seededConflictExpId ? [{ id: seededConflictExpId }] : []),
        ],
      },
    });
    await prismaClient.workerWorkLog.deleteMany({ where: { workerId: w13.id } });
    await prismaClient.weeklySalary.deleteMany({ where: { id: sal13!.id } });
    await prismaClient.worker.delete({ where: { id: w13.id } });
  } else {
    const rawS = dbMgr.getRawStore();
    rawS.expenses = rawS.expenses.filter(
      (e) => e.sourceReferenceId !== sal13!.id && e.id !== seededConflictExpId
    );
    rawS.workerWorkLogs = rawS.workerWorkLogs.filter((l) => l.workerId !== w13.id);
    rawS.weeklySalaries = rawS.weeklySalaries.filter((s) => s.id !== sal13!.id);
    rawS.workers = rawS.workers.filter((w) => w.id !== w13.id);
    dbMgr.persist();
  }
  console.log('✅ Test 13 Passed: Expense_expenseNumber_key collision protection on Confirm & Pay Salary verified.');

  // =========================================================================
  // TEST 14: Stage-wise Worker Salary Processing (Batch-Free 1..6 Stages)
  // =========================================================================
  const w14 = await workerService.create({
    name: 'Test Processing Stage Worker',
    phone: '9888877714',
    workerType: 'MALE',
    wageCalculationType: 'PUDI_COUNT',
    defaultRate: 5,
  });

  // Log directly from Processing stage endpoint without any batch
  const stLog1 = await processingService.createStageWorkerLog({
    processingStage: 'Pudi Katra',
    processingDate: '2026-12-07',
    workerId: w14.id,
    unitsCount: 100,
    rateApplied: 5,
    notes: 'Stage 3 batch-free entry',
  });
  const stLog2 = await processingService.createStageWorkerLog({
    processingStage: 'Karupatti',
    processingDate: '2026-12-08',
    workerId: w14.id,
    unitsCount: 50,
    rateApplied: 6,
    totalSalary: 320, // manual salary override
  });

  const ov1 = await processingService.getStageWorkersOverview({ workerId: w14.id });
  assert.strictEqual(ov1.stageCards.length, 6, 'Processing overview must return all 6 numbered stages');
  const stage3Card = ov1.stageCards.find((c) => c.stage === 'Pudi Katra');
  const stage4Card = ov1.stageCards.find((c) => c.stage === 'Karupatti');
  assert.strictEqual(stage3Card?.order, 3);
  assert.strictEqual(stage3Card?.totalSalary, 500);
  assert.strictEqual(stage4Card?.order, 4);
  assert.strictEqual(stage4Card?.totalSalary, 320);

  // Edit unsettled entry
  await processingService.updateStageWorkerLog(stLog1.id, {
    processingStage: 'Ambram',
    unitsCount: 110,
    rateApplied: 5,
  });
  const ov2 = await processingService.getStageWorkersOverview({ workerId: w14.id, stage: 'Ambram' });
  assert.strictEqual(ov2.totals.totalWorkerSalary, 550);

  // Delete second unsettled entry
  await processingService.deleteStageWorkerLog(stLog2.id);
  const ovAfterDel = await processingService.getStageWorkersOverview({ workerId: w14.id });
  assert.strictEqual(ovAfterDel.totals.totalEntries, 1);

  // Settle remaining entry via Weekly Salary -> blocks edit/delete afterward
  const sal14 = await salaryService.generateWeeklySalary({
    workerId: w14.id,
    weekStartDate: '2026-12-07',
    weekEndDate: '2026-12-13',
    grossSalary: 550,
    advanceRecovery: 0,
    amountPaid: 550,
    paymentMethod: 'CASH',
  });

  let blockedEdit = false;
  try {
    await processingService.updateStageWorkerLog(stLog1.id, { unitsCount: 999 });
  } catch {
    blockedEdit = true;
  }
  assert.strictEqual(blockedEdit, true, 'Settled processing worker log must not be editable');

  // Cleanup Test 14
  if (dbMgr.isUsingPrisma()) {
    await prismaClient.expense.deleteMany({ where: { sourceReferenceId: sal14!.id } });
    await prismaClient.workerWorkLog.deleteMany({ where: { workerId: w14.id } });
    await prismaClient.weeklySalary.deleteMany({ where: { id: sal14!.id } });
    await prismaClient.worker.delete({ where: { id: w14.id } });
  } else {
    const rawS = dbMgr.getRawStore();
    rawS.expenses = rawS.expenses.filter((e) => e.sourceReferenceId !== sal14!.id);
    rawS.workerWorkLogs = rawS.workerWorkLogs.filter((l) => l.workerId !== w14.id);
    rawS.weeklySalaries = rawS.weeklySalaries.filter((s) => s.id !== sal14!.id);
    rawS.workers = rawS.workers.filter((w) => w.id !== w14.id);
    dbMgr.persist();
  }
  console.log('✅ Test 14 Passed: Batch-free 6-stage worker salary calculation, sync, and lock protection verified.');

  // =========================================================================
  // TEST 15: Muttai-wise Tobacco Sales, Partial Payment & Atomic Stock Deduction
  // =========================================================================
  const f15 = await farmerService.create({
    name: 'Test Muttai Sale Farmer',
    phone: '9888877715',
    village: 'MuttaiVillage',
  });
  const p15 = await purchaseService.create({
    farmerId: f15.id,
    purchaseDate: '2026-12-11',
    tobaccoQuantity: 500,
    ratePerUnit: 100,
  });
  const inv15All = await inventoryService.getAll();
  const batch15 = inv15All.find((b) => b.id === p15.batchId || b.purchaseId === p15.id)!;
  assert(batch15, 'Batch must exist for muttai sale test');

  // Record Muttai sale: 4 muttai (75 + 80 + 72.5 + 77.5 = 305 Kg @ ₹120 = ₹36,600), partial ₹20,000 paid
  const muttaiSale = await saleService.create({
    batchId: batch15.id,
    saleDate: '2026-12-11',
    customerName: 'Ravi Traders',
    customerPhone: '9876543210',
    muttaiWeights: [75, 80, 72.5, 77.5],
    ratePerUnit: 120,
    amountReceived: 20000,
    paymentMethod: 'UPI',
  });
  assert.strictEqual(muttaiSale.muttaiCount, 4, 'Muttai count must be 4');
  assert.strictEqual(muttaiSale.quantitySold, 305, 'Total weight must equal 305 Kg');
  assert.strictEqual(muttaiSale.totalSaleAmount, 36600, 'Total sale amount must equal 36,600');
  assert.strictEqual(muttaiSale.amountPaid, 20000);
  assert.strictEqual(muttaiSale.balanceDue, 16600, 'Balance receivable must equal 16,600');
  assert.strictEqual(muttaiSale.paymentStatus, 'PARTIAL');
  assert.strictEqual(muttaiSale.muttaiItems?.length, 4, 'All 4 muttai items must be persisted');
  assert.strictEqual(muttaiSale.muttaiItems?.[2].weightKg, 72.5);
  assert.strictEqual(muttaiSale.muttaiItems?.[2].amount, 8700);

  // Stock must be reduced atomically: 500 - 305 = 195 Kg
  const batch15After = await inventoryService.getById(batch15.id);
  assert.strictEqual(batch15After?.currentQuantity, 195);

  // Attempting to sell muttais totaling > 195 Kg must fail
  let muttaiOversellBlocked = false;
  try {
    await saleService.create({
      batchId: batch15.id,
      saleDate: '2026-12-11',
      customerName: 'Ravi Traders',
      muttaiWeights: [100, 100],
      ratePerUnit: 120,
    });
  } catch {
    muttaiOversellBlocked = true;
  }
  assert.strictEqual(muttaiOversellBlocked, true, 'Muttai oversell exceeding remaining stock must be blocked');

  // Collect remaining balance ₹16,600 -> PAID
  const settledSale = await saleService.recordPayment(muttaiSale.id, {
    amount: 16600,
    paymentMethod: 'CASH',
    notes: 'Final settlement',
  });
  assert.strictEqual(settledSale?.paymentStatus, 'PAID');
  assert.strictEqual(settledSale?.balanceDue, 0);
  assert.strictEqual(settledSale?.amountPaid, 36600);

  // Cancel sale -> restores full 305 Kg back to 500 Kg
  await saleService.delete(muttaiSale.id);
  const batch15Restored = await inventoryService.getById(batch15.id);
  assert.strictEqual(batch15Restored?.currentQuantity, 500);

  // Batch-free Muttai Sale (no batchId selected, matching UI workflow)
  const directMuttaiSale = await saleService.create({
    saleDate: '2026-12-12',
    customerName: 'Deva',
    muttaiWeights: [75, 80],
    ratePerUnit: 120,
    amountReceived: 18600,
    paymentMethod: 'CASH',
  });
  assert.strictEqual(directMuttaiSale.batchId, null, 'Batch-free sale must have null batchId');
  assert.strictEqual(directMuttaiSale.muttaiCount, 2);
  assert.strictEqual(directMuttaiSale.quantitySold, 155);
  assert.strictEqual(directMuttaiSale.totalSaleAmount, 18600);
  await saleService.delete(directMuttaiSale.id);

  // Cleanup Test 15
  await purchaseService.delete(p15.id);
  await farmerService.delete(f15.id);
  console.log('✅ Test 15 Passed: Muttai-wise tobacco sales, partial payment, oversell block & stock deduction verified.');

  // =========================================================================
  // TEST 16: Worker Authentication, Login Credentials & Ownership Isolation
  // =========================================================================
  const tsSuffix = Date.now().toString().slice(-5);
  const unameA = `qa_wrk_a_${tsSuffix}`;
  const unameB = `qa_wrk_b_${tsSuffix}`;

  const w16A = await workerService.create({
    name: 'QA Portal Worker A',
    phone: '9777766611',
    workerType: 'MALE',
    wageCalculationType: 'PUDI_COUNT',
    defaultRate: 5,
    enableLogin: true,
    username: unameA,
    temporaryPassword: 'tempPass123',
  });
  assert(w16A.loginAccount, 'Worker A must have linked login account');
  assert.strictEqual(w16A.loginAccount.username, unameA);
  assert.strictEqual(w16A.loginAccount.mustChangePassword, false);
  assert(!('passwordHash' in w16A.loginAccount), 'passwordHash must never be exposed');

  // Duplicate username must be blocked
  let dupUsernameBlocked = false;
  try {
    await workerService.create({
      name: 'Duplicate Worker',
      phone: '9777766699',
      workerType: 'FEMALE',
      enableLogin: true,
      username: unameA,
      temporaryPassword: 'tempPass123',
    });
  } catch {
    dupUsernameBlocked = true;
  }
  assert.strictEqual(dupUsernameBlocked, true, 'Duplicate worker username must be rejected');

  const w16B = await workerService.create({
    name: 'QA Portal Worker B',
    phone: '9777766622',
    workerType: 'FEMALE',
    wageCalculationType: 'DAILY_WAGE',
    defaultRate: 400,
    enableLogin: true,
    username: unameB,
    temporaryPassword: 'tempPass456',
  });

  await workerService.logWork({
    workerId: w16A.id,
    date: '2026-12-07',
    workType: 'Urikkaradhu',
    unitsCount: 100,
    rateApplied: 5,
  });
  await workerService.logWork({
    workerId: w16B.id,
    date: '2026-12-07',
    workType: 'Perikkaradhu',
    unitsCount: 1,
    rateApplied: 400,
  });

  const sal16B = await salaryService.generateWeeklySalary({
    workerId: w16B.id,
    weekStartDate: '2026-12-07',
    weekEndDate: '2026-12-13',
    grossSalary: 400,
    advanceRecovery: 0,
    amountPaid: 400,
    paymentMethod: 'CASH',
  });

  // Ownership isolation: Worker A cannot view Worker B's salary slip
  let crossWorkerBlocked = false;
  try {
    await workerPortalService.getMySalaryReceipt(w16A.id, sal16B!.id);
  } catch {
    crossWorkerBlocked = true;
  }
  assert.strictEqual(crossWorkerBlocked, true, 'Worker A must be blocked from reading Worker B receipt');

  // Admin password reset does not force first-time password change & hashes password
  const resetInfo = await workerService.resetWorkerPassword(w16A.id, 'newTemp789');
  assert.strictEqual(resetInfo?.mustChangePassword, false);

  // Deactivating Worker A syncs linked User account status to INACTIVE
  const deact = await workerService.setLoginAccountStatus(w16A.id, 'INACTIVE');
  assert.strictEqual(deact?.status, 'INACTIVE');
  const reloadedUserA = await userService.findByEmailOrUsername(unameA);
  assert.strictEqual(reloadedUserA?.status, 'INACTIVE');

  // Cleanup Test 16
  if (dbMgr.isUsingPrisma()) {
    await prismaClient.expense.deleteMany({ where: { sourceReferenceId: sal16B!.id } });
  } else {
    const rawS = dbMgr.getRawStore();
    rawS.expenses = rawS.expenses.filter((e) => e.sourceReferenceId !== sal16B!.id);
    dbMgr.persist();
  }
  await workerService.delete(w16A.id);
  await workerService.delete(w16B.id);
  console.log('✅ Test 16 Passed: Worker login credentials, password reset, deactivation & ownership isolation verified.');

  // TEST 17: Individual Muttai-wise Purchase Creation + 2 kg Cloth Tare Per Muttai, Spoofed Total Override, Edit Recalculation & Delete
  const farmer17 = await farmerService.create({
    name: 'QA Muttai Purchase Farmer',
    phone: '+91 90000 00017',
    village: 'MuttaiVillage',
  });

  // Client passes spoofed tobaccoQuantity=999; backend MUST deduct 2 kg cloth per muttai:
  // Gross: 45 + 48 + 42 + 50 = 185 kg, Cloth Deduction: 4 * 2 = 8 kg, Net: 177 kg
  const muttaiPur = await purchaseService.create({
    farmerId: farmer17.id,
    purchaseDate: '2026-12-14',
    muttaiWeights: [45, 48, 42, 50],
    clothWeightPerMuttai: 2,
    tobaccoQuantity: 999,
    quantityUnit: 'Kg',
    ratePerUnit: 145,
    truckRent: 600,
    labourCost: 400,
    otherExpenses: 150,
    amountPaid: 10000,
    warehouseLocation: 'Warehouse-Muttai-QA',
  });

  assert.strictEqual(muttaiPur.muttaiCount, 4, 'Total Muttai Count must equal 4');
  assert.strictEqual(muttaiPur.grossWeight, 185, 'Gross Weight must equal 185 kg');
  assert.strictEqual(muttaiPur.clothWeightPerMuttai, 2, 'Cloth weight per muttai must equal 2 kg');
  assert.strictEqual(muttaiPur.totalClothDeduction, 8, 'Total Cloth Deduction must equal 4 * 2 = 8 kg');
  assert.strictEqual(muttaiPur.tobaccoQuantity, 177, 'Net Tobacco Weight must equal 177 kg (ignoring spoofed total)');
  assert.strictEqual(muttaiPur.purchaseAmount, 25665, 'Farmer Leaf Cost must equal 177 * 145 = 25665');
  assert.strictEqual(muttaiPur.totalPurchaseCost, 26815, 'Overall cost must equal 25665 + 600 + 400 + 150 = 26815');
  assert.strictEqual(muttaiPur.remainingPayment, 15665, 'Farmer Balance Due must equal 25665 - 10000 = 15665');

  const muttaiPurDetail = await purchaseService.getById(muttaiPur.id);
  assert(muttaiPurDetail && muttaiPurDetail.muttaiItems.length === 4, 'All 4 muttai items must persist');
  assert.deepStrictEqual(
    muttaiPurDetail.muttaiItems.map((m: any) => ({
      muttaiNo: m.muttaiNo,
      grossWeightKg: m.grossWeightKg,
      clothWeightKg: m.clothWeightKg,
      netWeightKg: m.netWeightKg,
    })),
    [
      { muttaiNo: 1, grossWeightKg: 45, clothWeightKg: 2, netWeightKg: 43 },
      { muttaiNo: 2, grossWeightKg: 48, clothWeightKg: 2, netWeightKg: 46 },
      { muttaiNo: 3, grossWeightKg: 42, clothWeightKg: 2, netWeightKg: 40 },
      { muttaiNo: 4, grossWeightKg: 50, clothWeightKg: 2, netWeightKg: 48 },
    ],
    'Individual muttai gross, cloth, and net weights must match'
  );
  const muttaiBatches = await inventoryService.getAll();
  const createdMuttaiBatch = muttaiBatches.find((b: any) => b.id === muttaiPur.batchId || b.purchaseId === muttaiPur.id);
  assert(createdMuttaiBatch, 'Linked Inventory Batch must be created automatically');
  assert.strictEqual(createdMuttaiBatch.initialQuantity, 177, 'Batch initial quantity must equal Net Tobacco Weight 177 kg');
  assert.strictEqual(createdMuttaiBatch.currentQuantity, 177, 'Batch current quantity must equal Net Tobacco Weight 177 kg');

  // Edit muttai gross weights + configurable cloth tare (1.5 kg/muttai): [51.5, 51.5] -> gross 103, cloth 3, net 100
  const updatedMuttaiPur = await purchaseService.update(muttaiPur.id, {
    muttaiWeights: [{ grossWeightKg: 51.5 }, { grossWeightKg: 51.5 }],
    clothWeightPerMuttai: 1.5,
    ratePerUnit: 150,
  });
  assert.strictEqual(updatedMuttaiPur.muttaiCount, 2, 'Updated muttai count must equal 2');
  assert.strictEqual(updatedMuttaiPur.grossWeight, 103, 'Updated gross weight must equal 103 kg');
  assert.strictEqual(updatedMuttaiPur.totalClothDeduction, 3, 'Updated cloth deduction must equal 3 kg');
  assert.strictEqual(updatedMuttaiPur.tobaccoQuantity, 100, 'Updated net tobacco quantity must equal 100 kg');
  assert.strictEqual(updatedMuttaiPur.purchaseAmount, 15000, 'Updated Farmer Leaf Cost must equal 15000');

  const updatedBatchCheck = (await inventoryService.getAll()).find((b: any) => b.id === muttaiPur.batchId || b.purchaseId === muttaiPur.id);
  assert.strictEqual(updatedBatchCheck?.currentQuantity, 100, 'Linked batch stock must update to net weight 100 kg');

  // Cleanup Test 17
  await purchaseService.delete(muttaiPur.id);
  await farmerService.delete(farmer17.id);
  console.log('✅ Test 17 Passed: Individual Muttai purchase + 2 kg cloth tare deduction, backend calculation, batch sync, edit & delete verified.');

  // TEST 18: End-to-End Shared Batch Lifecycle
  // Farmer Purchases -> Shared Batch -> Processing Work Logs -> Inventory -> Multiple Sales -> Expenses -> Report -> Manual Admin Completion
  const f18A = await farmerService.create({ name: 'QA Batch Farmer A', phone: '+91 90000 00181', village: 'BatchVil1' });
  const f18B = await farmerService.create({ name: 'QA Batch Farmer B', phone: '+91 90000 00182', village: 'BatchVil2' });
  const w18 = await workerService.create({
    name: 'QA Batch Processor',
    phone: '+91 90000 00183',
    workerType: 'MALE',
    wageCalculationType: 'PUDI_COUNT',
    defaultRate: 6,
  });

  // 1. Purchase A creates a new Shared Batch (gross [62, 62] - 2kg/muttai = 120 kg net)
  const pur18A = await purchaseService.create({
    farmerId: f18A.id,
    purchaseDate: '2026-12-16',
    clothWeightPerMuttai: 2,
    muttaiWeights: [62, 62],
    ratePerUnit: 140,
    amountPaid: 10000,
    warehouseLocation: 'Warehouse-Shared',
  });
  const sharedBatchId = pur18A.batchId!;
  assert(sharedBatchId, 'Purchase A must link to a Shared Batch ID');

  // 2. Purchase B attaches to the SAME Shared Batch (gross [82] - 2kg = 80 kg net -> Shared total 200 kg)
  const pur18B = await purchaseService.create({
    farmerId: f18B.id,
    batchId: sharedBatchId,
    purchaseDate: '2026-12-16',
    clothWeightPerMuttai: 2,
    muttaiWeights: [82],
    ratePerUnit: 150,
    amountPaid: 12000,
  });
  assert.strictEqual(pur18B.batchId, sharedBatchId, 'Purchase B must share exact same Batch ID');

  const batchAfterPurchases = await inventoryService.getById(sharedBatchId);
  assert(batchAfterPurchases && batchAfterPurchases.linkedPurchases.length === 2, 'Shared Batch must trace both farmer purchases');
  assert.strictEqual(batchAfterPurchases.initialQuantity, 200, 'Combined initial quantity must equal 120 + 80 = 200 kg');
  assert.strictEqual(batchAfterPurchases.currentQuantity, 200, 'Combined stock must equal 200 kg');

  // 3. Log Processing Work Log linked to Shared Batch
  const procLog18 = await processingService.createStageWorkerLog({
    processingStage: 'Urikkaradhu',
    processingDate: '2026-12-16',
    workerId: w18.id,
    unitsCount: 50,
    rateApplied: 6,
    batchId: sharedBatchId,
    notes: 'Shared batch sorting',
  });
  assert.strictEqual(procLog18.batchId, sharedBatchId, 'Processing work log must record Shared Batch ID');

  // 4. Multiple Muttai Sales from same Shared Batch (Sale 1: 70 kg, Sale 2: 130 kg -> stock 0, MUST NOT auto-complete!)
  const sale18_1 = await saleService.create({
    saleDate: '2026-12-16',
    batchId: sharedBatchId,
    customerName: 'QA Batch Buyer 1',
    muttaiWeights: [35, 35],
    ratePerUnit: 200,
    amountReceived: 14000,
    paymentStatus: 'PAID',
    paymentMethod: 'CASH',
  });
  const sale18_2 = await saleService.create({
    saleDate: '2026-12-16',
    batchId: sharedBatchId,
    customerName: 'QA Batch Buyer 2',
    muttaiWeights: [65, 65],
    ratePerUnit: 210,
    amountReceived: 27300,
    paymentStatus: 'PAID',
    paymentMethod: 'UPI',
  });

  const batchBeforeComplete = await inventoryService.getById(sharedBatchId);
  assert.strictEqual(batchBeforeComplete?.currentQuantity, 0, 'Two partial sales must reduce batch stock to 0');
  assert.strictEqual(Boolean(batchBeforeComplete?.isCompleted), false, 'Batch MUST NOT auto-complete when sales reach 0');

  // 5. Direct Expense linked to Shared Batch
  const { expenseService: expSvc18 } = await import('../services/expense.service.js');
  const exp18 = await expSvc18.create({
    expenseDate: '2026-12-16',
    category: 'Packaging Material',
    amount: 500,
    description: 'QA Shared Batch gunny bags',
    batchId: sharedBatchId,
  });
  assert.strictEqual(exp18.batchId, sharedBatchId);

  // 6. Batch Report Traceability
  const batchReport18 = await reportService.getBatchReport();
  const row18 = batchReport18.batches.find((r: any) => r.id === sharedBatchId);
  assert(row18, 'Batch report must include Shared Batch row');
  assert.strictEqual(row18.purchaseCount, 2);
  assert.strictEqual(row18.salesCount, 2);
  assert.strictEqual(row18.processingLogsCount, 1);
  assert.strictEqual(row18.directExpensesCost, 500);
  assert.strictEqual(row18.isCompleted, false);

  // 7. Manual Admin "Mark Batch as Complete"
  const completed18 = await inventoryService.completeBatch(sharedBatchId, {
    completionNotes: 'Verified end-to-end QA reconciliation',
    recordedBy: 'QA Admin',
  });
  assert.strictEqual(completed18.isCompleted, true, 'Manual Mark Complete must set isCompleted = true');
  assert.strictEqual(completed18.processingStatus, 'Completed');

  // Verify completed batch blocks new purchases & sales
  let blockedNewPurchase = false;
  try {
    await purchaseService.create({
      farmerId: f18A.id,
      batchId: sharedBatchId,
      purchaseDate: '2026-12-16',
      muttaiWeights: [20],
      ratePerUnit: 140,
    });
  } catch {
    blockedNewPurchase = true;
  }
  assert.strictEqual(blockedNewPurchase, true, 'Completed batch must block attaching new purchases');

  // Cleanup Test 18 safely (reverting test fixtures directly in cleanup)
  await saleService.delete(sale18_2.id);
  await saleService.delete(sale18_1.id);
  await expSvc18.delete(exp18.id);
  await processingService.deleteStageWorkerLog(procLog18.id);
  if (dbMgr.isUsingPrisma()) {
    await prismaClient.purchaseMuttaiItem.deleteMany({ where: { purchaseId: { in: [pur18A.id, pur18B.id] } } });
    await prismaClient.expense.deleteMany({ where: { sourceReferenceId: { in: [pur18A.id, pur18B.id] } } });
    await prismaClient.purchase.deleteMany({ where: { id: { in: [pur18A.id, pur18B.id] } } });
    await prismaClient.batchEvent.deleteMany({ where: { batchId: sharedBatchId } });
    await prismaClient.batch.delete({ where: { id: sharedBatchId } });
  } else {
    const rawS = dbMgr.getRawStore();
    rawS.purchaseMuttaiItems = rawS.purchaseMuttaiItems.filter((m) => m.purchaseId !== pur18A.id && m.purchaseId !== pur18B.id);
    rawS.expenses = rawS.expenses.filter((e) => e.sourceReferenceId !== pur18A.id && e.sourceReferenceId !== pur18B.id);
    rawS.purchases = rawS.purchases.filter((p) => p.id !== pur18A.id && p.id !== pur18B.id);
    rawS.batchEvents = rawS.batchEvents.filter((e) => e.batchId !== sharedBatchId);
    rawS.batches = rawS.batches.filter((b) => b.id !== sharedBatchId);
    dbMgr.persist();
  }
  await workerService.delete(w18.id);
  await farmerService.delete(f18B.id);
  await farmerService.delete(f18A.id);
  console.log('✅ Test 18 Passed: End-to-End Shared Batch lifecycle (2 Farmer Purchases -> Processing -> Inventory -> 2 Sales -> Expense -> Report -> Manual Completion) verified.');

  // ------------------------------------------------------------------
  // Test 19: Cascade Farmer Deletion & Force Purchase Deletion
  // ------------------------------------------------------------------
  const delFarmerA = await farmerService.create({
    name: 'QA Delete Shared Farmer A',
    phone: '+91 90000 19191',
    village: 'DeleteVille',
  });
  const delFarmerB = await farmerService.create({
    name: 'QA Delete Shared Farmer B',
    phone: '+91 90000 19192',
    village: 'DeleteVille',
  });
  const delPurA = await purchaseService.create({
    farmerId: delFarmerA.id,
    purchaseDate: '2026-12-12',
    muttaiWeights: [{ weightKg: 52 }],
    clothWeightPerMuttai: 2,
    ratePerUnit: 120,
    truckRent: 300,
    amountPaid: 1000,
  });
  const delPurB = await purchaseService.create({
    farmerId: delFarmerB.id,
    batchId: delPurA.batchId!,
    purchaseDate: '2026-12-12',
    muttaiWeights: [{ weightKg: 62 }],
    clothWeightPerMuttai: 2,
    ratePerUnit: 130,
    amountPaid: 2000,
  });
  // Create a sale against this shared batch so force delete + farmer cascade with linked records is exercised
  const delSale = await saleService.create({
    saleDate: '2026-12-12',
    batchId: delPurA.batchId!,
    customerName: 'QA Delete Buyer',
    ratePerUnit: 200,
    muttaiWeights: [40],
    amountPaid: 8000,
    paymentStatus: 'PAID',
    paymentMethod: 'CASH',
  });

  // 19A) Force-deleting delPurA must adjust shared batch quantity and reassign Batch.purchaseId cleanly
  await purchaseService.delete(delPurA.id, { force: true });
  const checkPurAGone = await purchaseService.getById(delPurA.id);
  assert.strictEqual(checkPurAGone, null, 'Force-deleted purchase A must be removed');
  const sharedAfterA = await inventoryService.getById(delPurA.batchId!);
  assert(sharedAfterA, 'Shared batch must still exist for Farmer B purchase');
  assert.strictEqual(sharedAfterA!.initialQuantity, 60, 'Shared batch initialQuantity must drop to 60 Kg');

  // 19B) Deleting Farmer B (with remaining purchase linked to batch + sale) must cascade cleanly
  await farmerService.delete(delFarmerB.id);
  const checkFarmerBGone = await farmerService.getById(delFarmerB.id);
  assert.strictEqual(checkFarmerBGone, null, 'Deleted farmer B must not exist');
  const checkPurBGone = await purchaseService.getById(delPurB.id);
  assert.strictEqual(checkPurBGone, null, 'Cascade-deleted purchase B must not exist');
  const checkSoleBatchGone = await inventoryService.getById(delPurA.batchId!);
  assert.strictEqual(checkSoleBatchGone, null, 'Now-empty batch must be cleaned up cleanly');

  // Cleanup Farmer A and historical test sale
  await saleService.delete(delSale.id);
  await farmerService.delete(delFarmerA.id);
  console.log('✅ Test 19 Passed: Force Purchase Deletion & Cascade Farmer Deletion (with shared batch & linked sale) verified.');

  // ------------------------------------------------------------------
  // Test 20: Expense Individual Delete & Bulk Select-All Delete + Numbering
  // ------------------------------------------------------------------
  const { expenseService: expSvc20 } = await import('../services/expense.service.js');
  const exp20_1 = await expSvc20.create({
    expenseDate: '2026-12-16',
    category: 'Warehouse Expenses',
    amount: 100,
    description: 'QA Expense 1',
  });
  const exp20_2 = await expSvc20.create({
    expenseDate: '2026-12-16',
    category: 'Warehouse Expenses',
    amount: 200,
    description: 'QA Expense 2',
  });
  const exp20_3 = await expSvc20.create({
    expenseDate: '2026-12-16',
    category: 'Warehouse Expenses',
    amount: 300,
    description: 'QA Expense 3',
  });
  await expSvc20.delete(exp20_1.id);
  const exp20_4 = await expSvc20.create({
    expenseDate: '2026-12-16',
    category: 'Warehouse Expenses',
    amount: 400,
    description: 'QA Expense 4 after single delete (must not collide)',
  });
  assert.notStrictEqual(
    exp20_4.expenseNumber,
    exp20_3.expenseNumber,
    'Expense numbering after deletion must increment past max sequence without collision'
  );
  const bulkRes20 = await expSvc20.deleteMany([exp20_2.id, exp20_3.id, exp20_4.id]);
  assert.strictEqual(bulkRes20.deletedCount, 3, 'Bulk delete must delete all 3 selected expenses');
  assert.strictEqual(await expSvc20.getById(exp20_2.id), null);
  assert.strictEqual(await expSvc20.getById(exp20_3.id), null);
  assert.strictEqual(await expSvc20.getById(exp20_4.id), null);
  console.log('✅ Test 20 Passed: Expense Individual Delete, Bulk Delete & Sequence Safety verified.');

  // ------------------------------------------------------------------
  // Test 21: Deleting Stock/Purchase Cleans Linked ProcessingBatch & Resets Inventory Summary
  // ------------------------------------------------------------------
  const stFarmer = await farmerService.create({
    name: 'QA Orphan Stock Farmer',
    phone: '+91 90000 21212',
    village: 'StockVille',
  });
  const stPur = await purchaseService.create({
    farmerId: stFarmer.id,
    purchaseDate: '2026-12-16',
    muttaiWeights: [{ weightKg: 102 }],
    clothWeightPerMuttai: 2,
    ratePerUnit: 120,
  });
  const beforeAllocSummary = await inventoryService.getInventorySummary();
  const stPb = await processingService.createProcessingBatch({
    items: [{ sourceBatchId: stPur.batchId!, allocatedQuantity: 60 }],
    notes: 'QA Test 21 orphan check',
  });
  assert(stPb, 'ProcessingBatch must be created');
  await purchaseService.delete(stPur.id, { force: true });
  await farmerService.delete(stFarmer.id);
  const afterDeleteSummary = await inventoryService.getInventorySummary();
  assert.strictEqual(
    afterDeleteSummary.inProcessingStock,
    beforeAllocSummary.inProcessingStock,
    'Deleting stock purchase must remove allocated processing batch stock and prevent phantom inventory'
  );
  console.log('✅ Test 21 Passed: Deleting stock cleans orphaned ProcessingBatch and resets Total Current Stock.');

  // ------------------------------------------------------------------
  // Test 22: Separate Raasi & Kurusu Muttai Classification and Summaries
  // ------------------------------------------------------------------
  const rkFarmer = await farmerService.create({
    name: 'QA Raasi Kurusu Farmer',
    phone: '+91 90000 22222',
    village: 'GradeVille',
  });
  const rkPur = await purchaseService.create({
    farmerId: rkFarmer.id,
    purchaseDate: '2026-12-16',
    clothWeightPerMuttai: 2,
    muttaiWeights: [
      { muttaiType: 'RAASI', grossWeightKg: 52 },  // 50 net
      { muttaiType: 'RAASI', grossWeightKg: 48 },  // 46 net
      { muttaiType: 'RAASI', grossWeightKg: 42 },  // 40 net -> Raasi net = 136
      { muttaiType: 'KURUSU', grossWeightKg: 35 }, // 33 net
      { muttaiType: 'KURUSU', grossWeightKg: 32 }, // 30 net -> Kurusu net = 63
    ],
    raasiRatePerUnit: 150,
    kurusuRatePerUnit: 100,
  });
  const rkFetched = await purchaseService.getById(rkPur.id);
  assert.strictEqual(rkFetched!.raasiMuttaiCount, 3, 'Raasi count must be 3');
  assert.strictEqual(rkFetched!.raasiNetWeightKg, 136, 'Raasi net weight must be 136 kg');
  assert.strictEqual(rkFetched!.kurusuMuttaiCount, 2, 'Kurusu count must be 2');
  assert.strictEqual(rkFetched!.kurusuNetWeightKg, 63, 'Kurusu net weight must be 63 kg');
  assert.strictEqual(rkFetched!.muttaiCount, 5, 'Total muttai count must be 3 + 2 = 5');
  assert.strictEqual(rkFetched!.tobaccoQuantity, 199, 'Total net weight must be 136 + 63 = 199 kg');
  assert.strictEqual(rkFetched!.totalClothDeduction, 10, 'Total cloth deduction must be 5 * 2 = 10 kg');
  assert.strictEqual(rkFetched!.raasiAmount, 136 * 150, 'Raasi amount must equal 136 * 150 = 20400');
  assert.strictEqual(rkFetched!.kurusuAmount, 63 * 100, 'Kurusu amount must equal 63 * 100 = 6300');
  assert.strictEqual(rkFetched!.purchaseAmount, 26700, 'Total leaf cost must equal 20400 + 6300 = 26700');

  // Updating clothWeightPerMuttai must preserve muttaiType + separate Raasi/Kurusu rates and recalculate
  const rkUpdated = await purchaseService.update(rkPur.id, { clothWeightPerMuttai: 1.5 });
  assert.strictEqual(rkUpdated!.raasiMuttaiCount, 3, 'Raasi count must remain 3');
  assert.strictEqual(rkUpdated!.raasiNetWeightKg, 137.5, 'Raasi net weight must update to 137.5 kg');
  assert.strictEqual(rkUpdated!.kurusuMuttaiCount, 2, 'Kurusu count must remain 2');
  assert.strictEqual(rkUpdated!.kurusuNetWeightKg, 64, 'Kurusu net weight must update to 64 kg');
  assert.strictEqual(rkUpdated!.tobaccoQuantity, 201.5, 'Total net weight must equal 137.5 + 64 = 201.5 kg');
  assert.strictEqual(rkUpdated!.purchaseAmount, 137.5 * 150 + 64 * 100, 'Updated leaf cost must keep separate Raasi & Kurusu rates');

  await farmerService.delete(rkFarmer.id);
  console.log('✅ Test 22 Passed: Separate Raasi & Kurusu Muttai counts, net weights, persistence & edit recalculation verified.');

  // ------------------------------------------------------------------
  // Test 23: Header Batch Creation & Scoped Fresh-Start Workflow
  // ------------------------------------------------------------------
  const headerBatch = await inventoryService.create({
    warehouseLocation: 'Warehouse-B',
    notes: 'QA Test 23 fresh operational batch',
  });
  assert(headerBatch.batchNumber.startsWith('BAT-'), 'New batch must receive BAT-YYYY-NNNN code');
  assert.strictEqual(headerBatch.initialQuantity, 0, 'Fresh batch must start with 0 initial quantity');
  assert.strictEqual(headerBatch.currentQuantity, 0, 'Fresh batch must start with 0 current quantity');
  assert.strictEqual(headerBatch.processingStatus, 'Batch Created', 'Fresh batch starts in Batch Created status');

  const freshMetrics = await dashboardService.getMetrics(headerBatch.id);
  assert.strictEqual(freshMetrics.totalTobaccoPurchases, 0, 'Fresh batch scoped purchases must start at 0');
  assert.strictEqual(freshMetrics.totalPurchasedQuantity, 0, 'Fresh batch scoped totalPurchasedQuantity must start at 0');
  assert.strictEqual(freshMetrics.currentInventory, 0, 'Fresh batch scoped currentInventory must start at 0');
  assert.strictEqual(freshMetrics.totalRevenue, 0, 'Fresh batch scoped revenue must start at 0');
  assert.strictEqual(freshMetrics.netProfit, 0, 'Fresh batch scoped netProfit must start at 0');

  const freshInvSummary = await inventoryService.getInventorySummary(headerBatch.id);
  assert.strictEqual(freshInvSummary.totalBatches, 1, 'Scoped inventory summary counts only selected batch');
  assert.strictEqual(freshInvSummary.totalCurrentStock, 0, 'Fresh batch scoped stock must start at 0');

  // Attach first purchase into headerBatch -> replaces placeholder & transitions to Stored in Warehouse
  const hbFarmer = await farmerService.create({
    name: 'QA HeaderBatch Farmer',
    phone: '+91 90000 23232',
    village: 'BatchVille',
  });
  const hbPur = await purchaseService.create({
    farmerId: hbFarmer.id,
    batchId: headerBatch.id,
    purchaseDate: '2026-12-18',
    muttaiWeights: [{ weightKg: 102 }],
    clothWeightPerMuttai: 2,
    ratePerUnit: 120,
    truckRent: 100,
    labourCost: 50,
    otherExpenses: 0,
    amountPaid: 5000,
  });
  assert.strictEqual(hbPur.batchId, headerBatch.id, 'Purchase must attach to the selected fresh batch');
  const populatedBatch = await inventoryService.getById(headerBatch.id);
  assert(populatedBatch, 'Populated batch must exist');
  assert.strictEqual(populatedBatch!.currentQuantity, 100, 'Batch stock must reflect net purchase weight (100 kg)');
  assert.strictEqual(populatedBatch!.processingStatus, 'Stored in Warehouse', 'Batch status must advance to Stored in Warehouse');
  assert.strictEqual(populatedBatch!.farmerName, 'QA HeaderBatch Farmer', 'Batch farmerName must update from placeholder');

  const scopedMetricsAfterPurchase = await dashboardService.getMetrics(headerBatch.id);
  assert.strictEqual(scopedMetricsAfterPurchase.totalTobaccoPurchases, 1, 'Scoped metrics must show 1 purchase');
  assert.strictEqual(scopedMetricsAfterPurchase.currentInventory, 100, 'Scoped inventory must show 100 kg');

  await purchaseService.delete(hbPur.id, { force: true });
  await farmerService.delete(hbFarmer.id);
  // If batch still exists after force-deleting attached purchase, remove it cleanly
  const leftoverBatch = await inventoryService.getById(headerBatch.id).catch(() => null);
  if (leftoverBatch) {
    await inventoryService.delete(headerBatch.id, { force: true });
  }
  const freshSalaryReport = await reportService.getWorkerSalaryReport({ batchId: headerBatch.id });
  assert.strictEqual(freshSalaryReport.totalGross, 0, 'Fresh batch scoped salary report must start at 0');
  assert.strictEqual(freshSalaryReport.salaries.length, 0, 'Fresh batch scoped salaries array must be empty');
  const freshProcSummary = await processingService.getStageExpensesSummary(headerBatch.id);
  assert.strictEqual(Object.keys(freshProcSummary).length, 0, 'Fresh batch scoped stage summary must be empty');
  console.log('✅ Test 23 Passed: Header fresh batch starts at 0, isolates metrics & reports, attaches purchases & cleans up cleanly.');

  // ------------------------------------------------------------------
  // Test 24: Muttai Sale 2 KG Cloth Weight Deduction, NET Inventory Deduction & Validation
  // ------------------------------------------------------------------
  const scFarmer = await farmerService.create({
    name: 'QA Sale Cloth Farmer',
    phone: '+91 90000 24242',
    village: 'ClothVille',
  });
  const scPur = await purchaseService.create({
    farmerId: scFarmer.id,
    purchaseDate: '2026-12-24',
    clothWeightPerMuttai: 2,
    muttaiWeights: [{ grossWeightKg: 52 }, { grossWeightKg: 52 }], // 50 + 50 = 100 Kg NET stored in inventory
    ratePerUnit: 100,
  });
  const scBatchId = scPur.batchId!;
  const scBatchBefore = await inventoryService.getById(scBatchId);
  assert.strictEqual(scBatchBefore!.currentQuantity, 100, 'Inventory stores net tobacco weight (100 Kg)');

  // Exact example from spec: Muttai 1 = 45 KG gross, Muttai 2 = 40 KG gross, cloth = 2 KG/muttai -> 81 KG net @ ₹120 = ₹9,720
  const clothSale = await saleService.create({
    batchId: scBatchId,
    saleDate: '2026-12-24',
    customerName: 'QA Cloth Buyer',
    clothWeightPerMuttai: 2,
    muttaiWeights: [{ grossWeightKg: 45 }, { grossWeightKg: 40 }],
    ratePerUnit: 120,
    amountReceived: 5000,
    paymentMethod: 'CASH',
  });
  assert.strictEqual(clothSale.muttaiCount, 2, 'Muttai count must be 2');
  assert.strictEqual(clothSale.clothWeightPerMuttai, 2, 'Cloth weight per muttai must be 2');
  assert.strictEqual(clothSale.grossWeightKg, 85, 'Total gross weight must be 85 Kg');
  assert.strictEqual(clothSale.totalClothDeduction, 4, 'Total cloth deduction must be 4 Kg (2 x 2)');
  assert.strictEqual(clothSale.quantitySold, 81, 'Total net weight sold must be 81 Kg');
  assert.strictEqual(clothSale.totalSaleAmount, 9720, 'Total sales income must be 81 * 120 = 9720');
  assert.strictEqual(clothSale.balanceDue, 4720, 'Balance receivable must be 9720 - 5000 = 4720');
  assert.strictEqual(clothSale.muttaiItems?.[0].grossWeightKg, 45);
  assert.strictEqual(clothSale.muttaiItems?.[0].clothWeightKg, 2);
  assert.strictEqual(clothSale.muttaiItems?.[0].netWeightKg, 43);
  assert.strictEqual(clothSale.muttaiItems?.[0].amount, 5160);
  assert.strictEqual(clothSale.muttaiItems?.[1].grossWeightKg, 40);
  assert.strictEqual(clothSale.muttaiItems?.[1].clothWeightKg, 2);
  assert.strictEqual(clothSale.muttaiItems?.[1].netWeightKg, 38);
  assert.strictEqual(clothSale.muttaiItems?.[1].amount, 4560);

  // Inventory must be deducted by NET weight sold (81 Kg), NOT gross (85 Kg) -> 100 - 81 = 19 Kg
  const scBatchAfter = await inventoryService.getById(scBatchId);
  assert.strictEqual(scBatchAfter!.currentQuantity, 19, 'Inventory must deduct NET weight (100 - 81 = 19 Kg), no double deduction');

  // Validation: gross weight below cloth deduction must fail
  let belowClothBlocked = false;
  try {
    await saleService.create({
      batchId: scBatchId,
      saleDate: '2026-12-24',
      customerName: 'QA Bad Buyer',
      clothWeightPerMuttai: 2,
      muttaiWeights: [{ grossWeightKg: 1.5 }],
      ratePerUnit: 120,
    });
  } catch {
    belowClothBlocked = true;
  }
  assert(belowClothBlocked, 'Gross weight below cloth deduction must be rejected');

  // Validation: negative weight must fail
  let negativeWeightBlocked = false;
  try {
    await saleService.create({
      batchId: scBatchId,
      saleDate: '2026-12-24',
      customerName: 'QA Bad Buyer',
      clothWeightPerMuttai: 2,
      muttaiWeights: [{ grossWeightKg: -5 }],
      ratePerUnit: 120,
    });
  } catch {
    negativeWeightBlocked = true;
  }
  assert(negativeWeightBlocked, 'Negative gross weight must be rejected');

  // Cancel sale restores NET weight (19 + 81 = 100 Kg)
  await saleService.delete(clothSale.id);
  const scBatchRestored = await inventoryService.getById(scBatchId);
  assert.strictEqual(scBatchRestored!.currentQuantity, 100, 'Cancelling sale restores exact NET weight (100 Kg)');

  await purchaseService.delete(scPur.id, { force: true });
  await farmerService.delete(scFarmer.id);
  const scLeftover = await inventoryService.getById(scBatchId).catch(() => null);
  if (scLeftover) await inventoryService.delete(scBatchId, { force: true });
  console.log('✅ Test 24 Passed: Muttai Sale 2 KG cloth deduction, net inventory deduction, validation & restoration verified.');

  console.log('\n🎉 ALL 24 BUSINESS DOMAIN & FINANCIAL INTEGRITY TEST SUITES PASSED 100%!');
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Test Failed:', err);
    process.exit(1);
  });

