import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import { BatchConflictError, inventoryService } from './inventory.service.js';

export class PurchaseService {
  async getAll(query?: {
    farmerId?: string;
    paymentStatus?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    includeArchived?: boolean | string;
  }) {
    const showArchived =
      query?.includeArchived === true || query?.includeArchived === 'true';

    if (dbManager.isUsingPrisma()) {
      const andClauses: any[] = [];
      if (!showArchived) {
        andClauses.push({
          OR: [{ isArchived: false }, { isArchived: null }, { isArchived: { isSet: false } }],
        });
      }
      if (query?.farmerId) andClauses.push({ farmerId: query.farmerId });
      if (query?.paymentStatus) andClauses.push({ paymentStatus: query.paymentStatus });
      if (query?.startDate || query?.endDate) {
        const dateCond: any = {};
        if (query.startDate) dateCond.gte = new Date(query.startDate);
        if (query.endDate) dateCond.lte = new Date(query.endDate);
        andClauses.push({ purchaseDate: dateCond });
      }
      if (query?.search) {
        andClauses.push({
          OR: [
            { purchaseNumber: { contains: query.search, mode: 'insensitive' } },
            { farmerName: { contains: query.search, mode: 'insensitive' } },
          ],
        });
      }

      const list = await prisma.purchase.findMany({
        where: andClauses.length > 0 ? { AND: andClauses } : {},
        include: {
          farmer: true,
          batches: {
            include: {
              _count: {
                select: {
                  processingBatchItems: true,
                  processingRecords: true,
                  sales: true,
                },
              },
            },
          },
        },
        orderBy: { purchaseDate: 'desc' },
      });

      return list.map((p: any) => {
        const hasProcessingRecords = (p.batches || []).some(
          (b: any) => (b._count?.processingBatchItems || 0) + (b._count?.processingRecords || 0) > 0
        );
        const hasSales = (p.batches || []).some((b: any) => (b._count?.sales || 0) > 0);
        return { ...p, hasProcessingRecords, hasSales };
      });
    }

    const store = dbManager.getRawStore();
    let list = [...store.purchases];

    if (!showArchived) {
      list = list.filter((p) => !p.isArchived);
    }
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

    return list
      .map((p) => {
        const batches = store.batches.filter((b) => b.purchaseId === p.id);
        const hasProcessingRecords = batches.some(
          (b) =>
            (store.processingBatchItems || []).some((i) => i.sourceBatchId === b.id) ||
            (store.processingRecords || []).some((r) => r.batchId === b.id)
        );
        const hasSales = batches.some((b) =>
          (store.sales || []).some((s) => s.batchId === b.id)
        );
        return { ...p, batches, hasProcessingRecords, hasSales };
      })
      .sort(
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
    // Remaining farmer payment is based strictly on leaf purchaseAmount (excludes truck rent, labour, and other expenses)
    const remainingPayment = Math.max(0, purchaseAmount - amountPaid);

    let paymentStatus = data.paymentStatus;
    if (!paymentStatus) {
      if (amountPaid >= purchaseAmount) paymentStatus = 'PAID';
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
      return await prisma.$transaction(async (tx) => {
        const existing = await tx.purchase.findUnique({ where: { id } });
        if (!existing) throw new Error('Purchase not found');

        const farmerId = data.farmerId ?? existing.farmerId;
        let farmerName = existing.farmerName;
        if (data.farmerId && data.farmerId !== existing.farmerId) {
          const farmer = await tx.farmer.findUnique({ where: { id: data.farmerId } });
          if (!farmer) throw new Error('Farmer not found');
          farmerName = farmer.name;
        }

        const tobaccoQuantity =
          data.tobaccoQuantity !== undefined ? Number(data.tobaccoQuantity) : existing.tobaccoQuantity;
        const ratePerUnit =
          data.ratePerUnit !== undefined ? Number(data.ratePerUnit) : existing.ratePerUnit;
        const quantityUnit = data.quantityUnit ?? existing.quantityUnit;
        const transportCost =
          data.transportCost !== undefined ? Number(data.transportCost) : existing.transportCost;
        const truckRent =
          data.truckRent !== undefined ? Number(data.truckRent) : existing.truckRent;
        const labourCost =
          data.labourCost !== undefined ? Number(data.labourCost) : existing.labourCost;
        const otherExpenses =
          data.otherExpenses !== undefined ? Number(data.otherExpenses) : existing.otherExpenses;
        const amountPaid =
          data.amountPaid !== undefined ? Number(data.amountPaid) : existing.amountPaid;

        const purchaseAmount = tobaccoQuantity * ratePerUnit;
        const totalPurchaseCost =
          purchaseAmount + transportCost + truckRent + labourCost + otherExpenses;
        const remainingPayment = Math.max(0, purchaseAmount - amountPaid);

        let paymentStatus = data.paymentStatus;
        if (
          !paymentStatus ||
          data.tobaccoQuantity !== undefined ||
          data.ratePerUnit !== undefined ||
          data.amountPaid !== undefined
        ) {
          if (amountPaid >= purchaseAmount) paymentStatus = 'PAID';
          else if (amountPaid > 0) paymentStatus = 'PARTIAL';
          else paymentStatus = 'PENDING';
        }

        const purchaseDate = data.purchaseDate ? new Date(data.purchaseDate) : existing.purchaseDate;

        // Sync linked source batch if quantity/farmer/location/date changed
        const qtyDelta = tobaccoQuantity - existing.tobaccoQuantity;
        const linkedBatches = await tx.batch.findMany({ where: { purchaseId: id } });
        for (const batch of linkedBatches) {
          const nextCurrentQty = batch.currentQuantity + qtyDelta;
          if (nextCurrentQty < 0) {
            throw new Error(
              `Cannot reduce quantity below ${existing.tobaccoQuantity - batch.currentQuantity} ${batch.quantityUnit} because stock from ${batch.batchNumber} has already been allocated or sold.`
            );
          }
          await tx.batch.update({
            where: { id: batch.id },
            data: {
              farmerName,
              purchaseDate,
              quantityUnit,
              initialQuantity: Math.max(0, batch.initialQuantity + qtyDelta),
              currentQuantity: nextCurrentQty,
              ...(data.warehouseLocation !== undefined
                ? { warehouseLocation: data.warehouseLocation }
                : {}),
            },
          });
        }

        const updated = await tx.purchase.update({
          where: { id },
          data: {
            farmerId,
            farmerName,
            purchaseDate,
            tobaccoQuantity,
            quantityUnit,
            ratePerUnit,
            purchaseAmount,
            transportCost,
            truckRent,
            labourCost,
            otherExpenses,
            totalPurchaseCost,
            amountPaid,
            remainingPayment,
            paymentStatus,
            ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
          },
        });

        await tx.expense.updateMany({
          where: { sourceModule: 'PURCHASES', sourceReferenceId: id },
          data: {
            expenseDate: purchaseDate,
            amount: totalPurchaseCost,
            description: `Tobacco Purchase ${existing.purchaseNumber} - ${tobaccoQuantity} ${quantityUnit} from ${farmerName}`,
          },
        });

        return updated;
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.purchases.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Purchase not found');
    const existing = store.purchases[idx];

    const farmerId = data.farmerId ?? existing.farmerId;
    let farmerName = existing.farmerName;
    if (data.farmerId && data.farmerId !== existing.farmerId) {
      const farmer = store.farmers.find((f) => f.id === data.farmerId);
      if (!farmer) throw new Error('Farmer not found');
      farmerName = farmer.name;
    }

    const tobaccoQuantity =
      data.tobaccoQuantity !== undefined ? Number(data.tobaccoQuantity) : existing.tobaccoQuantity;
    const ratePerUnit =
      data.ratePerUnit !== undefined ? Number(data.ratePerUnit) : existing.ratePerUnit;
    const quantityUnit = data.quantityUnit ?? existing.quantityUnit;
    const transportCost =
      data.transportCost !== undefined ? Number(data.transportCost) : existing.transportCost || 0;
    const truckRent =
      data.truckRent !== undefined ? Number(data.truckRent) : existing.truckRent || 0;
    const labourCost =
      data.labourCost !== undefined ? Number(data.labourCost) : existing.labourCost || 0;
    const otherExpenses =
      data.otherExpenses !== undefined ? Number(data.otherExpenses) : existing.otherExpenses || 0;
    const amountPaid =
      data.amountPaid !== undefined ? Number(data.amountPaid) : existing.amountPaid || 0;

    const purchaseAmount = tobaccoQuantity * ratePerUnit;
    const totalPurchaseCost =
      purchaseAmount + transportCost + truckRent + labourCost + otherExpenses;
    const remainingPayment = Math.max(0, purchaseAmount - amountPaid);

    let paymentStatus = data.paymentStatus;
    if (
      !paymentStatus ||
      data.tobaccoQuantity !== undefined ||
      data.ratePerUnit !== undefined ||
      data.amountPaid !== undefined
    ) {
      if (amountPaid >= purchaseAmount) paymentStatus = 'PAID';
      else if (amountPaid > 0) paymentStatus = 'PARTIAL';
      else paymentStatus = 'PENDING';
    }

    const purchaseDate = data.purchaseDate ?? existing.purchaseDate;
    const qtyDelta = tobaccoQuantity - existing.tobaccoQuantity;
    for (const batch of store.batches.filter((b) => b.purchaseId === id)) {
      const nextCurrentQty = batch.currentQuantity + qtyDelta;
      if (nextCurrentQty < 0) {
        throw new Error(
          `Cannot reduce quantity below ${existing.tobaccoQuantity - batch.currentQuantity} ${batch.quantityUnit} because stock from ${batch.batchNumber} has already been allocated or sold.`
        );
      }
      batch.farmerName = farmerName;
      batch.purchaseDate = purchaseDate;
      batch.quantityUnit = quantityUnit;
      batch.initialQuantity = Math.max(0, batch.initialQuantity + qtyDelta);
      batch.currentQuantity = nextCurrentQty;
      if (data.warehouseLocation !== undefined) {
        batch.warehouseLocation = data.warehouseLocation;
      }
      batch.updatedAt = new Date().toISOString();
    }

    store.purchases[idx] = {
      ...existing,
      farmerId,
      farmerName,
      purchaseDate,
      tobaccoQuantity,
      quantityUnit,
      ratePerUnit,
      purchaseAmount,
      transportCost,
      truckRent,
      labourCost,
      otherExpenses,
      totalPurchaseCost,
      amountPaid,
      remainingPayment,
      paymentStatus,
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      updatedAt: new Date().toISOString(),
    };

    for (const exp of store.expenses.filter(
      (e) => e.sourceModule === 'PURCHASES' && e.sourceReferenceId === id
    )) {
      exp.expenseDate = purchaseDate;
      exp.amount = totalPurchaseCost;
      exp.description = `Tobacco Purchase ${existing.purchaseNumber} - ${tobaccoQuantity} ${quantityUnit} from ${farmerName}`;
      exp.updatedAt = new Date().toISOString();
    }

    dbManager.persist();
    return store.purchases[idx];
  }

  async archive(id: string, data?: { reason?: string; recordedBy?: string }) {
    const reason =
      data?.reason?.trim() || 'Archived purchase and linked batch (processing history preserved)';
    const recordedBy = data?.recordedBy || 'Admin';

    if (dbManager.isUsingPrisma()) {
      const purchase = await prisma.purchase.findUnique({
        where: { id },
        include: { batches: true },
      });
      if (!purchase) throw new Error('Purchase not found');
      if (purchase.isArchived) {
        throw new Error(`Purchase ${purchase.purchaseNumber} is already archived.`);
      }

      return prisma.$transaction(async (tx) => {
        const updatedPurchase = await tx.purchase.update({
          where: { id },
          data: {
            isArchived: true,
            archivedAt: new Date(),
            archiveReason: reason,
          },
        });

        for (const b of purchase.batches || []) {
          if (!b.isArchived) {
            await tx.batch.update({
              where: { id: b.id },
              data: {
                isArchived: true,
                archivedAt: new Date(),
                archivedBy: recordedBy,
                archiveReason: reason,
              },
            });

            await tx.batchEvent.create({
              data: {
                batchId: b.id,
                eventType: 'ARCHIVED',
                fromStatus: b.processingStatus,
                toStatus: b.processingStatus,
                description: `Batch ${b.batchNumber} archived along with ${purchase.purchaseNumber}: ${reason}. Processing history & financial records preserved.`,
                recordedBy,
              },
            });
          }
        }

        return updatedPurchase;
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.purchases.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Purchase not found');
    const purchase = store.purchases[idx];
    if (purchase.isArchived) {
      throw new Error(`Purchase ${purchase.purchaseNumber} is already archived.`);
    }

    const nowIso = new Date().toISOString();
    store.purchases[idx] = {
      ...purchase,
      isArchived: true,
      archivedAt: nowIso,
      archiveReason: reason,
      updatedAt: nowIso,
    };

    for (const b of store.batches.filter((x) => x.purchaseId === id)) {
      if (!b.isArchived) {
        b.isArchived = true;
        b.archivedAt = nowIso;
        b.archivedBy = recordedBy;
        b.archiveReason = reason;
        b.updatedAt = nowIso;
        store.batchEvents.push({
          id: dbManager.generateId(),
          batchId: b.id,
          eventType: 'ARCHIVED',
          fromStatus: b.processingStatus,
          toStatus: b.processingStatus,
          quantityChanged: 0,
          description: `Batch ${b.batchNumber} archived along with ${purchase.purchaseNumber}: ${reason}. Processing history & financial records preserved.`,
          recordedBy,
          createdAt: nowIso,
        });
      }
    }

    dbManager.persist();
    return store.purchases[idx];
  }

  async delete(id: string) {
    if (dbManager.isUsingPrisma()) {
      const purchase = await prisma.purchase.findUnique({
        where: { id },
        include: { batches: true },
      });
      if (!purchase) throw new Error('Purchase not found');

      const linkedBatches = purchase.batches || [];
      for (const b of linkedBatches) {
        const deps = await inventoryService.getBatchDependencySummary(b.id);
        if (deps.hasProcessingRecords) {
          throw new BatchConflictError(
            'This batch has processing records and cannot be deleted. You can archive this batch instead.'
          );
        }
        if (deps.hasSales) {
          throw new BatchConflictError(
            'This batch has sales records and cannot be deleted. You can archive this batch instead.'
          );
        }
      }

      const batchIds = linkedBatches.map((b) => b.id);
      return prisma.$transaction(async (tx) => {
        if (batchIds.length > 0) {
          await tx.batchEvent.deleteMany({ where: { batchId: { in: batchIds } } });
          await tx.batch.deleteMany({ where: { id: { in: batchIds } } });
        }
        await tx.expense.deleteMany({
          where: { sourceModule: 'PURCHASES', sourceReferenceId: id },
        });
        return tx.purchase.delete({ where: { id } });
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.purchases.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Purchase not found');

    const linkedBatches = store.batches.filter((b) => b.purchaseId === id);
    for (const b of linkedBatches) {
      const deps = await inventoryService.getBatchDependencySummary(b.id);
      if (deps.hasProcessingRecords) {
        throw new BatchConflictError(
          'This batch has processing records and cannot be deleted. You can archive this batch instead.'
        );
      }
      if (deps.hasSales) {
        throw new BatchConflictError(
          'This batch has sales records and cannot be deleted. You can archive this batch instead.'
        );
      }
    }

    const batchIdSet = new Set(linkedBatches.map((b) => b.id));
    const deleted = store.purchases.splice(idx, 1)[0];
    store.batches = store.batches.filter((b) => b.purchaseId !== id);
    store.batchEvents = store.batchEvents.filter((e) => !batchIdSet.has(e.batchId));
    store.expenses = store.expenses.filter((e) => e.sourceReferenceId !== id);
    dbManager.persist();
    return deleted;
  }
}

export const purchaseService = new PurchaseService();
