import { dbManager } from './lib/db.js';
import { userService } from './services/user.service.js';
import { settingService } from './services/setting.service.js';
import { farmerService } from './services/farmer.service.js';
import { purchaseService } from './services/purchase.service.js';
import { processingService } from './services/processing.service.js';
import { workerService } from './services/worker.service.js';
import { advanceService } from './services/advance.service.js';
import { salaryService } from './services/salary.service.js';
import { karuppattiService } from './services/karuppatti.service.js';
import { saleService } from './services/sale.service.js';
import { expenseService } from './services/expense.service.js';
import { inventoryService } from './services/inventory.service.js';
import { workTypeService } from './services/workType.service.js';

export async function ensureBaseUsersAndSettings() {
  // Ensure default settings & default work types exist
  await settingService.get();
  await workTypeService.ensureDefaultWorkTypes();

  // Ensure default Admin user exists
  const admin = await userService.findByEmailOrUsername('admin@jvagro.com');
  if (!admin) {
    await userService.create({
      name: 'J&V Managing Director',
      username: 'admin',
      email: 'admin@jvagro.com',
      password: 'admin123',
      role: 'ADMIN',
    });
    console.log('✅ Default Admin account initialized (admin@jvagro.com / admin123)');
  }

  // Ensure default Staff user exists
  const staff = await userService.findByEmailOrUsername('staff@jvagro.com');
  if (!staff) {
    await userService.create({
      name: 'Warehouse Supervisor',
      username: 'staff',
      email: 'staff@jvagro.com',
      password: 'staff123',
      role: 'STAFF',
      permissions: [
        'farmers',
        'purchases',
        'inventory',
        'processing',
        'workers',
        'salaries',
        'karuppatti',
        'sales',
      ],
    });
    console.log('✅ Default Staff account initialized (staff@jvagro.com / staff123)');
  }
}

export async function seedDemoData() {
  await dbManager.checkPrismaConnection();
  await ensureBaseUsersAndSettings();

  const existingFarmers = await farmerService.getAll();
  if (existingFarmers.length > 0) {
    console.log('ℹ️ Database already contains business records. Skipping demo seed.');
    return;
  }

  console.log('🌱 Seeding initial business dataset for J&V AGRO INDUSTRIES...');

  // 1. Farmers
  const f1 = await farmerService.create({
    name: 'Muthusamy Gounder',
    phone: '+91 98422 11234',
    village: 'Vedasandur',
    address: 'North Street, Vedasandur Taluk, Dindigul',
    notes: 'Regular supplier of Grade-A chewing tobacco leaf',
  });
  const f2 = await farmerService.create({
    name: 'Senthil Kumar',
    phone: '+91 94430 55678',
    village: 'Oddanchatram',
    address: 'West Garden Road, Oddanchatram',
    notes: 'High-yield dark leaf varieties',
  });
  const f3 = await farmerService.create({
    name: 'Karuppasamy Vel',
    phone: '+91 97891 33445',
    village: 'Dharapuram',
    address: 'East Farm Colony, Dharapuram',
    notes: 'Prompt deliveries with clean moisture levels',
  });

  // 2. Tobacco Purchases (Auto-creates inventory batches!)
  const today = new Date();
  const daysAgo = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return d.toISOString().split('T')[0];
  };

  await purchaseService.create({
    farmerId: f1.id,
    purchaseDate: daysAgo(12),
    tobaccoQuantity: 1200,
    quantityUnit: 'Kg',
    ratePerUnit: 145,
    transportCost: 2500,
    truckRent: 1800,
    otherExpenses: 500,
    amountPaid: 178800,
    paymentStatus: 'PAID',
    warehouseLocation: 'Warehouse-A (Section 1)',
    notes: 'First harvest lot, premium leaves',
  });

  await purchaseService.create({
    farmerId: f2.id,
    purchaseDate: daysAgo(7),
    tobaccoQuantity: 850,
    quantityUnit: 'Kg',
    ratePerUnit: 138,
    transportCost: 1800,
    truckRent: 1500,
    otherExpenses: 300,
    amountPaid: 80000,
    paymentStatus: 'PARTIAL',
    warehouseLocation: 'Warehouse-A (Section 2)',
    notes: 'Balance to be settled next week',
  });

  await purchaseService.create({
    farmerId: f3.id,
    purchaseDate: daysAgo(3),
    tobaccoQuantity: 600,
    quantityUnit: 'Kg',
    ratePerUnit: 150,
    transportCost: 1200,
    truckRent: 1000,
    otherExpenses: 200,
    amountPaid: 0,
    paymentStatus: 'PENDING',
    warehouseLocation: 'Warehouse-B (Dry Storage)',
    notes: 'Awaiting moisture inspection approval',
  });

  // 3. Processing Records on Batches
  const batches = await inventoryService.getAll();
  if (batches.length >= 2) {
    await processingService.create({
      batchId: batches[0].id,
      processingStage: 'Urikkaradhu',
      processingDate: daysAgo(10),
      quantity: 1200,
      maleWorkers: 4,
      femaleWorkers: 8,
      labourRate: 4.5,
      otherExpenses: 400,
      notes: 'Leaf stripping completed smoothly',
    });

    await processingService.create({
      batchId: batches[0].id,
      processingStage: 'Pudi Kattudhal',
      processingDate: daysAgo(6),
      quantity: 1180,
      maleWorkers: 6,
      femaleWorkers: 4,
      labourRate: 5.0,
      otherExpenses: 600,
      notes: 'Bundled into standard pudi units',
    });

    await inventoryService.updateStatus(batches[0].id, {
      newStatus: 'Ready for Sale',
      notes: 'Quality checked and graded ready for dispatch',
      recordedBy: 'J&V Managing Director',
    });

    await processingService.create({
      batchId: batches[1].id,
      processingStage: 'Perikkaradhu',
      processingDate: daysAgo(4),
      quantity: 850,
      maleWorkers: 3,
      femaleWorkers: 6,
      labourRate: 5.0,
      otherExpenses: 350,
      notes: 'Sorting and grading completed',
    });
  }

  // 4. Workers (Male Pudi-based & Female Daily-wage)
  const w1 = await workerService.create({
    name: 'Murugan S.',
    phone: '+91 98654 22110',
    workerType: 'MALE',
    wageCalculationType: 'PUDI_COUNT',
    defaultRate: 5.0,
    initialAdvance: 1500,
    notes: 'Senior Pudi bundling worker',
  });

  const w2 = await workerService.create({
    name: 'Palaniappan K.',
    phone: '+91 98654 22111',
    workerType: 'MALE',
    wageCalculationType: 'PUDI_COUNT',
    defaultRate: 5.5,
    initialAdvance: 500,
    notes: 'Muttai & Pudi specialist',
  });

  const w3 = await workerService.create({
    name: 'Lakshmi Devi',
    phone: '+91 98654 22112',
    workerType: 'FEMALE',
    wageCalculationType: 'DAILY_WAGE',
    defaultRate: 380.0,
    initialAdvance: 1000,
    notes: 'Leaf stripping & grading team lead',
  });

  const w4 = await workerService.create({
    name: 'Meenakshi R.',
    phone: '+91 98654 22113',
    workerType: 'FEMALE',
    wageCalculationType: 'DAILY_WAGE',
    defaultRate: 380.0,
    initialAdvance: 0,
    notes: 'Daily wage sorting worker',
  });

  // 5. Daily Work Logs
  await workerService.logWork({
    workerId: w1.id,
    date: daysAgo(5),
    workType: 'Pudi Kattudhal',
    unitsCount: 160,
    rateApplied: 5.0,
  });
  await workerService.logWork({
    workerId: w1.id,
    date: daysAgo(4),
    workType: 'Pudi Kattudhal',
    unitsCount: 140,
    rateApplied: 5.0,
  });
  await workerService.logWork({
    workerId: w3.id,
    date: daysAgo(5),
    workType: 'Urikkaradhu',
    unitsCount: 5,
    rateApplied: 380.0,
  });

  // 6. Worker Advances & Weekly Salaries
  await advanceService.create({
    workerId: w2.id,
    amount: 1000,
    date: daysAgo(6),
    paymentMethod: 'CASH',
    reason: 'Family medical expense advance',
  });

  await salaryService.generateWeeklySalary({
    workerId: w1.id,
    weekStartDate: daysAgo(10),
    weekEndDate: daysAgo(4),
    totalWork: 300, // 300 pudi * ₹5 = ₹1500 gross
    grossSalary: 1500,
    newAdvance: 0,
    amountPaid: 0, // Fully offset by ₹1500 advance -> Net Salary ₹0
    notes: 'Advance fully recovered from weekly earnings',
  });

  await salaryService.generateWeeklySalary({
    workerId: w3.id,
    weekStartDate: daysAgo(10),
    weekEndDate: daysAgo(4),
    totalWork: 5, // 5 days * ₹380 = ₹1900 gross
    grossSalary: 1900,
    newAdvance: 0,
    amountPaid: 900, // ₹1900 gross - ₹1000 advance = ₹900 net paid
    notes: 'Advance cleared, balance ₹900 paid in cash',
  });

  await salaryService.generateWeeklySalary({
    workerId: w4.id,
    weekStartDate: daysAgo(10),
    weekEndDate: daysAgo(4),
    totalWork: 6, // 6 days * ₹380 = ₹2280 gross
    grossSalary: 2280,
    newAdvance: 0,
    amountPaid: 2280,
    notes: 'Full weekly wages paid',
  });

  // 7. Karuppatti Purchases
  await karuppattiService.create({
    purchaseDate: daysAgo(9),
    supplierName: 'Udangudi Palm Jaggery Traders',
    supplierPhone: '+91 94421 77889',
    numberOfMuttai: 25,
    ratePerMuttai: 2400,
    quantity: 750,
    amountPaid: 60000,
    paymentStatus: 'PAID',
    notes: 'Grade-1 Udangudi Karuppatti for Ambram mixture',
  });

  // 8. Sales (Atomically deducts stock from Batch 1)
  if (batches.length > 0) {
    await saleService.create({
      batchId: batches[0].id,
      saleDate: daysAgo(2),
      customerName: 'Sri Murugan Tobacco Distributors',
      customerPhone: '+91 98400 99887',
      customerAddress: 'Madurai Wholesale Market, TN',
      quantitySold: 750,
      ratePerUnit: 295,
      amountPaid: 221250,
      paymentStatus: 'PAID',
      paymentMethod: 'BANK_TRANSFER',
      notes: 'Dispatched via Lorry TN-57-AB-4521',
    });

    await saleService.create({
      batchId: batches[0].id,
      saleDate: daysAgo(1),
      customerName: 'Kaveri Agro Exports',
      customerPhone: '+91 98401 44556',
      customerAddress: 'Trichy Main Market, TN',
      quantitySold: 250,
      ratePerUnit: 305,
      amountPaid: 50000,
      paymentStatus: 'PARTIAL',
      paymentMethod: 'UPI',
      notes: 'Remaining balance due within 7 days',
    });
  }

  // 9. Direct Operational Expenses
  await expenseService.create({
    expenseDate: daysAgo(8),
    category: 'Warehouse Expenses',
    amount: 12000,
    description: 'Monthly Warehouse-A & Warehouse-B lease maintenance',
    paymentMethod: 'BANK_TRANSFER',
  });

  await expenseService.create({
    expenseDate: daysAgo(5),
    category: 'Electricity & Utilities',
    amount: 4250,
    description: 'EB commercial power bill for processing unit',
    paymentMethod: 'UPI',
  });

  await expenseService.create({
    expenseDate: daysAgo(2),
    category: 'Packaging Material',
    amount: 6800,
    description: 'Gunny sacks, jute twines, and moisture-proof liners',
    paymentMethod: 'CASH',
  });

  console.log('✅ Initial J&V AGRO INDUSTRIES dataset seeded successfully.');
}

// Run standalone if invoked directly via `npm run seed`
const isMain = process.argv[1] && process.argv[1].endsWith('seed.ts');
if (isMain) {
  seedDemoData()
    .then(() => {
      console.log('Seed completed.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}

