import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';

export class PurchaseService {
  async getAll(query?: {
    farmerId?: string;
    paymentStatus?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
  }) {
    if (dbManager.isUsingPrisma()) {
      const where: any = {};
      if (query?.farmerId) where.farmerId = query.farmerId;
      if (query?.paymentStatus) where.paymentStatus = query.paymentStatus;
      if (query?.startDate || query?.endDate) {
        where.purchaseDate = {};
        if (query.startDate) where.purchaseDate.gte = new Date(query.startDate);
        if (query.endDate) where.purchaseDate.lte = new Date(query.endDate);
      }
      if (query?.search) {
        where.OR = [
          { purchaseNumber: { contains: query.search, mode: 'insensitive' } },
          { farmerName: { contains: query.search, mode: 'insensitive' } },
        ];
      }

      return prisma.purchase.findMany({
        where,
        include: { farmer: true, batches: true },
        orderBy: { purchaseDate: 'desc' },
      });
    }

    const store = dbManager.getRawStore();
    let list = [...store.purchases];

    if (query?.farmerId) {
      list = list.filter((p) => p.farmerId === query.farmerId);
    }
    if (query?.paymentStatus) {
      list = list.filter((p) => p.paymentStatus === query.paymentStatus);
    }
    if (query?.startDate) {
      const start = new Date(query.startDate).getTime();
      list = list.filter((p) => new Date(p.purchaseDate).getTime() >= start);
    }
    if (query?.endDate) {
      const end = new Date(query.endDate).getTime();
      list = list.filter((p) => new Date(p.purchaseDate).getTime() <= end);
    }
    if (query?.search) {
      const q = query.search.toLowerCase();
      list = list.filter(
        (p) =>
          p.purchaseNumber.toLowerCase().includes(q) ||
          p.farmerName.toLowerCase().includes(q)
      );
    }

    return list.sort(
      (a, b) => new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime()
    );
  }

  async getById(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.purchase.findUnique({
        where: { id },
        include: { farmer: true, batches: true },
      });
    }

    const store = dbManager.getRawStore();
    const purchase = store.purchases.find((p) => p.id === id);
    if (!purchase) return null;

    const farmer = store.farmers.find((f) => f.id === purchase.farmerId);
    const batches = store.batches.filter((b) => b.purchaseId === id);

    return { ...purchase, farmer, batches };
  }

  async create(data: {
    farmerId: string;
    purchaseDate: string;
    tobaccoQuantity: number;
    quantityUnit?: string;
    ratePerUnit: number;
    transportCost?: number;
    truckRent?: number;
    labourCost?: number;
    otherExpenses?: number;
    amountPaid?: number;
    paymentStatus?: string;
    warehouseLocation?: string;
    notes?: string;
  }) {
    const tobaccoQuantity = Number(data.tobaccoQuantity);
    const ratePerUnit = Number(data.ratePerUnit);
    const transportCost = Number(data.transportCost || 0);
    const truckRent = Number(data.truckRent || 0);
    const labourCost = Number(data.labourCost || 0);
    const otherExpenses = Number(data.otherExpenses || 0);
    const amountPaid = Number(data.amountPaid || 0);

    const purchaseAmount = tobaccoQuantity * ratePerUnit;
    const totalPurchaseCost =
      purchaseAmount + transportCost + truckRent + labourCost + otherExpenses;
    const remainingPayment = Math.max(0, totalPurchaseCost - amountPaid);

    let paymentStatus = data.paymentStatus;
    if (!paymentStatus) {
      if (amountPaid >= totalPurchaseCost) paymentStatus = 'PAID';
      else if (amountPaid > 0) paymentStatus = 'PARTIAL';
      else paymentStatus = 'PENDING';
    }

    const quantityUnit = data.quantityUnit || 'Kg';
    const count = dbManager.isUsingPrisma()
      ? await prisma.purchase.count()
      : dbManager.getRawStore().purchases.length;
    const purchaseNumber = `PUR-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
    const batchNumber = `BAT-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    if (dbManager.isUsingPrisma()) {
      const farmer = await prisma.farmer.findUnique({ where: { id: data.farmerId } });
      if (!farmer) throw new Error('Farmer not found');

      const purchase = await prisma.purchase.create({
        data: {
          purchaseNumber,
          farmerId: data.farmerId,
          farmerName: farmer.name,
          purchaseDate: new Date(data.purchaseDate),
          tobaccoQuantity,
          quantityUnit,
          ratePerUnit,
          purchaseAmount,
          transportCost,
          truckRent,
          labourCost,
          otherExpenses,
          totalPurchaseCost,
          paymentStatus,
          amountPaid,
          remainingPayment,
          notes: data.notes || null,
        },
      });

      // Automatically create Inventory Batch
      const batch = await prisma.batch.create({
        data: {
          batchNumber,
          purchaseId: purchase.id,
          farmerName: farmer.name,
          purchaseDate: new Date(data.purchaseDate),
          initialQuantity: tobaccoQuantity,
          currentQuantity: tobaccoQuantity,
          quantityUnit,
          processingStatus: 'Stored in Warehouse',
          warehouseLocation: data.warehouseLocation || 'Warehouse-A',
          notes: data.notes || `Initial stock from purchase ${purchaseNumber}`,
        },
      });

      // Batch creation event
      await prisma.batchEvent.create({
        data: {
          batchId: batch.id,
          eventType: 'PURCHASE_RECEIPT',
          toStatus: 'Stored in Warehouse',
          quantityChanged: tobaccoQuantity,
          description: `Initial stock of ${tobaccoQuantity} ${quantityUnit} received from farmer ${farmer.name}`,
        },
      });

      // Auto-log initial expense entry
      await prisma.expense.create({
        data: {
          expenseNumber: `EXP-PUR-${purchase.purchaseNumber}`,
          expenseDate: new Date(data.purchaseDate),
          category: 'Farmer Purchases',
          amount: totalPurchaseCost,
          description: `Tobacco Purchase ${purchaseNumber} - ${tobaccoQuantity} ${quantityUnit} from ${farmer.name}`,
          isAutoGenerated: true,
          sourceModule: 'PURCHASES',
          sourceReferenceId: purchase.id,
        },
      });

      return purchase;
    }

    const store = dbManager.getRawStore();
    const farmer = store.farmers.find((f) => f.id === data.farmerId);
    if (!farmer) throw new Error('Farmer not found');

    const purchaseId = dbManager.generateId();
    const batchId = dbManager.generateId();

    const newPurchase = {
      id: purchaseId,
      purchaseNumber,
      farmerId: data.farmerId,
      farmerName: farmer.name,
      purchaseDate: data.purchaseDate,
      tobaccoQuantity,
      quantityUnit,
      ratePerUnit,
      purchaseAmount,
      transportCost,
      truckRent,
      labourCost,
      otherExpenses,
      totalPurchaseCost,
      paymentStatus,
      amountPaid,
      remainingPayment,
      notes: data.notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.purchases.push(newPurchase);

    // Auto-create batch
    const newBatch = {
      id: batchId,
      batchNumber,
      purchaseId,
      farmerName: farmer.name,
      purchaseDate: data.purchaseDate,
      initialQuantity: tobaccoQuantity,
      currentQuantity: tobaccoQuantity,
      quantityUnit,
      processingStatus: 'Stored in Warehouse',
      warehouseLocation: data.warehouseLocation || 'Warehouse-A',
      notes: data.notes || `Initial stock from purchase ${purchaseNumber}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.batches.push(newBatch);

    // Event
    store.batchEvents.push({
      id: dbManager.generateId(),
      batchId,
      eventType: 'PURCHASE_RECEIPT',
      toStatus: 'Stored in Warehouse',
      quantityChanged: tobaccoQuantity,
      description: `Initial stock of ${tobaccoQuantity} ${quantityUnit} received from farmer ${farmer.name}`,
      recordedBy: 'System',
      createdAt: new Date().toISOString(),
    });

    // Auto-log expense
    store.expenses.push({
      id: dbManager.generateId(),
      expenseNumber: `EXP-PUR-${purchaseNumber}`,
      expenseDate: data.purchaseDate,
      category: 'Farmer Purchases',
      amount: totalPurchaseCost,
      description: `Tobacco Purchase ${purchaseNumber} - ${tobaccoQuantity} ${quantityUnit} from ${farmer.name}`,
      relatedBatchNumber: batchNumber,
      paymentMethod: 'CASH',
      isAutoGenerated: true,
      sourceModule: 'PURCHASES',
      sourceReferenceId: purchaseId,
      notes: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    dbManager.persist();
    return newPurchase;
  }

  async update(id: string, data: any) {
    if (dbManager.isUsingPrisma()) {
      return prisma.purchase.update({
        where: { id },
        data,
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.purchases.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Purchase not found');

    store.purchases[idx] = {
      ...store.purchases[idx],
      ...data,
      updatedAt: new Date().toISOString(),
    };
    dbManager.persist();
    return store.purchases[idx];
  }

  async delete(id: string) {
    if (dbManager.isUsingPrisma()) {
      await prisma.batch.deleteMany({ where: { purchaseId: id } });
      await prisma.expense.deleteMany({ where: { sourceModule: 'PURCHASES', sourceReferenceId: id } });
      return prisma.purchase.delete({ where: { id } });
    }
    const store = dbManager.getRawStore();
    const idx = store.purchases.findIndex((p) => p.id === id);
    if (idx !== -1) {
      const deleted = store.purchases.splice(idx, 1)[0];
      store.batches = store.batches.filter((b) => b.purchaseId !== id);
      store.expenses = store.expenses.filter((e) => e.sourceReferenceId !== id);
      dbManager.persist();
      return deleted;
    }
    throw new Error('Purchase not found');
  }
}

export const purchaseService = new PurchaseService();
