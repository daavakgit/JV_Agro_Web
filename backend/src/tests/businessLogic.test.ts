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

  assert.strictEqual(testPurchase.purchaseAmount, 30000, 'Purchase Amount must equal 200 * 150 = 30000');
  assert.strictEqual(testPurchase.labourCost, 1000, 'Labour Cost must equal 1000');
  assert.strictEqual(testPurchase.totalPurchaseCost, 31750, 'Total Cost must equal 30000 + 500 + 1000 + 250 = 31750');
  assert.strictEqual(testPurchase.remainingPayment, 11750, 'Remaining due must be 11750');
  assert.strictEqual(testPurchase.paymentStatus, 'PARTIAL', 'Payment status must auto-set to PARTIAL');
  console.log('✅ Test 1 Passed: Tobacco purchase formulas & payment status calculation verified.');

  // Verify auto-created batch
  const allBatches = await inventoryService.getAll();
  const testBatch = allBatches.find((b) => b.purchaseId === testPurchase.id);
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
  await advanceService.create({
    workerId: testWorker.id,
    amount: 2500,
    date: '2026-11-01',
    reason: 'QA Advance Test',
  });

  // Worker earns 100 pudi * ₹5 = ₹500 gross (< ₹2,500 advance!)
  const salary1 = await salaryService.generateWeeklySalary({
    workerId: testWorker.id,
    weekStartDate: '2026-11-01',
    weekEndDate: '2026-11-07',
    totalWork: 100,
    grossSalary: 500,
    newAdvance: 0,
    amountPaid: 0,
  });

  assert.strictEqual(salary1.advanceDeduction, 500, 'Advance deduction must equal min(500, 2500) = 500');
  assert.strictEqual(salary1.netSalary, 0, 'Net payable salary must NOT be negative (must be 0)');
  assert.strictEqual(salary1.outstandingAdvance, 2000, 'Remaining ₹2,000 advance must carry forward');

  const updatedWorker = await workerService.getById(testWorker.id);
  assert.strictEqual(updatedWorker?.outstandingAdvance, 2000, 'Worker record must reflect carried-forward ₹2,000 advance');

  // Duplicate check for same worker and week
  let duplicateBlocked = false;
  try {
    await salaryService.generateWeeklySalary({
      workerId: testWorker.id,
      weekStartDate: '2026-11-01',
      weekEndDate: '2026-11-07',
      totalWork: 100,
      grossSalary: 500,
    });
  } catch {
    duplicateBlocked = true;
  }
  assert.strictEqual(duplicateBlocked, true, 'Duplicate weekly salary for same worker & week must be blocked');
  console.log('✅ Test 4 Passed: Weekly salary advance carry-forward, non-negative safeguard & duplicate blocking verified.');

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

  // Clean up test records so demo seed remains clean
  await karuppattiService.delete(testKar.id);
  await workerService.delete(testWorker.id);
  await purchaseService.delete(testPurchase.id);
  await farmerService.delete(testFarmer.id);

  console.log('\n🎉 ALL 7 BUSINESS DOMAIN & FINANCIAL INTEGRITY TEST SUITES PASSED 100%!');
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Test Failed:', err);
    process.exit(1);
  });

