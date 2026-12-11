import dbManager from './lib/db.js';
import prisma from './lib/prisma.js';
import { ensureBaseUsersAndSettings } from './seed.js';

export async function clearAllBusinessData() {
  await dbManager.checkPrismaConnection();

  if (dbManager.isUsingPrisma()) {
    await prisma.sale.deleteMany();
    await prisma.expense.deleteMany();
    await prisma.karuppattiPurchase.deleteMany();
    await prisma.weeklySalary.deleteMany();
    await prisma.workerAdvance.deleteMany();
    await prisma.workerWorkLog.deleteMany();
    await prisma.worker.deleteMany();
    await prisma.processingRecord.deleteMany();
    await prisma.processingBatchItem.deleteMany();
    await prisma.processingBatch.deleteMany();
    await prisma.batchEvent.deleteMany();
    await prisma.batch.deleteMany();
    await prisma.purchase.deleteMany();
    await prisma.farmer.deleteMany();
    console.log('✅ Cleared all business collections in MongoDB Atlas.');
  }

  const store = dbManager.getRawStore();
  store.farmers = [];
  store.purchases = [];
  store.batches = [];
  store.batchEvents = [];
  store.processingBatches = [];
  store.processingBatchItems = [];
  store.processingRecords = [];
  store.workers = [];
  store.workerWorkLogs = [];
  store.workerAdvances = [];
  store.weeklySalaries = [];
  store.karuppattiPurchases = [];
  store.sales = [];
  store.expenses = [];
  dbManager.persist();

  await ensureBaseUsersAndSettings();
  console.log('✅ Cleared all business data in local store (user accounts & settings preserved).');
}

const isMain = process.argv[1] && process.argv[1].endsWith('clearData.ts');
if (isMain) {
  clearAllBusinessData()
    .then(() => {
      console.log('Data reset complete.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to clear data:', err);
      process.exit(1);
    });
}

