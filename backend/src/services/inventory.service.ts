import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';

export class BatchConflictError extends Error {
  public statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'BatchConflictError';
  }
}

export class InventoryService {
  async getBatchDependencySummary(batchId: string) {
    if (dbManager.isUsingPrisma()) {
      const [processingBatchItemsCount, processingRecordsCount, salesCount] = await Promise.all([
        prisma.processingBatchItem.count({ where: { sourceBatchId: batchId } }),
        prisma.processingRecord.count({ where: { batchId } }),
        prisma.sale.count({ where: { batchId } }),
      ]);
      return {
        processingBatchItemsCount,
        processingRecordsCount,
        salesCount,
        hasProcessingRecords: processingBatchItemsCount > 0 || processingRecordsCount > 0,
        hasSales: salesCount > 0,
      };
    }

    const store = dbManager.getRawStore();
    const processingBatchItemsCount = (store.processingBatchItems || []).filter(
      (i) => i.sourceBatchId === batchId
    ).length;
    const processingRecordsCount = (store.processingRecords || []).filter(
      (r) => r.batchId === batchId
    ).length;
    const salesCount = (store.sales || []).filter((s) => s.batchId === batchId).length;
    return {
      processingBatchItemsCount,
      processingRecordsCount,
      salesCount,
      hasProcessingRecords: processingBatchItemsCount > 0 || processingRecordsCount > 0,
      hasSales: salesCount > 0,
    };
  }

  async getAll(query?: {
    status?: string;
    warehouseLocation?: string;
    search?: string;
    inStockOnly?: boolean;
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
      if (query?.status) andClauses.push({ processingStatus: query.status });
      if (query?.warehouseLocation) andClauses.push({ warehouseLocation: query.warehouseLocation });
      if (query?.inStockOnly) andClauses.push({ currentQuantity: { gt: 0 } });
      if (query?.search) {
        andClauses.push({
          OR: [
            { batchNumber: { contains: query.search, mode: 'insensitive' } },
            { farmerName: { contains: query.search, mode: 'insensitive' } },
          ],
        });
      }

      const batches = await prisma.batch.findMany({
        where: andClauses.length > 0 ? { AND: andClauses } : {},
        include: {
          purchase: true,
          batchEvents: { orderBy: { createdAt: 'desc' } },
          _count: {
            select: {
              processingBatchItems: true,
              processingRecords: true,
              sales: true,
            },
          },
        },
        orderBy: { purchaseDate: 'desc' },
      });

      return batches.map((b: any) => ({
        ...b,
        hasProcessingRecords:
          (b._count?.processingBatchItems || 0) + (b._count?.processingRecords || 0) > 0,
        hasSales: (b._count?.sales || 0) > 0,
      }));
    }

    const store = dbManager.getRawStore();
    let list = [...store.batches];

    if (!showArchived) {
      list = list.filter((b) => !b.isArchived);
    }
    if (query?.status) {
      list = list.filter((b) => b.processingStatus === query.status);
    }
    if (query?.warehouseLocation) {
      list = list.filter((b) => b.warehouseLocation === query.warehouseLocation);
    }
    if (query?.inStockOnly) {
      list = list.filter((b) => b.currentQuantity > 0);
    }
    if (query?.search) {
      const q = query.search.toLowerCase();
      list = list.filter(
        (b) =>
          b.batchNumber.toLowerCase().includes(q) ||
          b.farmerName.toLowerCase().includes(q)
      );
    }

    return list.map((b) => {
      const events = store.batchEvents
        .filter((e) => e.batchId === b.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const purchase = store.purchases.find((p) => p.id === b.purchaseId);
      const processingBatchItemsCount = (store.processingBatchItems || []).filter(
        (i) => i.sourceBatchId === b.id
      ).length;
      const processingRecordsCount = (store.processingRecords || []).filter(
        (r) => r.batchId === b.id
      ).length;
      const salesCount = (store.sales || []).filter((s) => s.batchId === b.id).length;
      return {
        ...b,
        batchEvents: events,
        purchase,
        hasProcessingRecords: processingBatchItemsCount + processingRecordsCount > 0,
        hasSales: salesCount > 0,
      };
    });
  }

  async getById(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.batch.findUnique({
        where: { id },
        include: {
          purchase: true,
          processingBatchItems: {
            include: { processingBatch: true },
            orderBy: { createdAt: 'desc' },
          },
          processingRecords: { orderBy: { processingDate: 'desc' } },
          sales: { orderBy: { saleDate: 'desc' } },
          batchEvents: { orderBy: { createdAt: 'desc' } },
        },
      });
    }

    const store = dbManager.getRawStore();
    const batch = store.batches.find((b) => b.id === id);
    if (!batch) return null;

    const purchase = store.purchases.find((p) => p.id === batch.purchaseId);
    const processingBatchItems = (store.processingBatchItems || [])
      .filter((i) => i.sourceBatchId === id)
      .map((i) => ({
        ...i,
        processingBatch: (store.processingBatches || []).find((pb) => pb.id === i.processingBatchId) || null,
      }));
    const processingRecords = store.processingRecords
      .filter((pr) => pr.batchId === id)
      .sort((a, b) => new Date(b.processingDate).getTime() - new Date(a.processingDate).getTime());
    const sales = store.sales
      .filter((s) => s.batchId === id)
      .sort((a, b) => new Date(b.saleDate).getTime() - new Date(a.saleDate).getTime());
    const batchEvents = store.batchEvents
      .filter((e) => e.batchId === id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return { ...batch, purchase, processingBatchItems, processingRecords, sales, batchEvents };
  }

  async updateStatus(
    id: string,
    data: {
      newStatus: string;
      warehouseLocation?: string;
      notes?: string;
      recordedBy?: string;
    }
  ) {
    if (dbManager.isUsingPrisma()) {
      const batch = await prisma.batch.findUnique({ where: { id } });
      if (!batch) throw new Error('Batch not found');

      const updated = await prisma.batch.update({
        where: { id },
        data: {
          processingStatus: data.newStatus,
          ...(data.warehouseLocation ? { warehouseLocation: data.warehouseLocation } : {}),
          ...(data.notes ? { notes: data.notes } : {}),
        },
      });

      await prisma.batchEvent.create({
        data: {
          batchId: id,
          eventType: 'STATUS_CHANGE',
          fromStatus: batch.processingStatus,
          toStatus: data.newStatus,
          description: `Stage changed from ${batch.processingStatus} to ${data.newStatus}${
            data.notes ? `: ${data.notes}` : ''
          }`,
          recordedBy: data.recordedBy || 'Admin',
        },
      });

      return updated;
    }

    const store = dbManager.getRawStore();
    const idx = store.batches.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error('Batch not found');

    const previousStatus = store.batches[idx].processingStatus;
    store.batches[idx] = {
      ...store.batches[idx],
      processingStatus: data.newStatus,
      ...(data.warehouseLocation ? { warehouseLocation: data.warehouseLocation } : {}),
      ...(data.notes ? { notes: data.notes } : {}),
      updatedAt: new Date().toISOString(),
    };

    store.batchEvents.push({
      id: dbManager.generateId(),
      batchId: id,
      eventType: 'STATUS_CHANGE',
      fromStatus: previousStatus,
      toStatus: data.newStatus,
      quantityChanged: 0,
      description: `Stage changed from ${previousStatus} to ${data.newStatus}${
        data.notes ? `: ${data.notes}` : ''
      }`,
      recordedBy: data.recordedBy || 'Admin',
      createdAt: new Date().toISOString(),
    });

    dbManager.persist();
    return store.batches[idx];
  }

  async adjustQuantity(
    id: string,
    data: {
      newQuantity: number;
      reason: string;
      recordedBy?: string;
    }
  ) {
    const newQty = Number(data.newQuantity);
    if (isNaN(newQty) || newQty < 0) {
      throw new Error('Quantity cannot be negative or invalid');
    }

    if (dbManager.isUsingPrisma()) {
      const batch = await prisma.batch.findUnique({ where: { id } });
      if (!batch) throw new Error('Batch not found');

      const diff = newQty - batch.currentQuantity;
      const updated = await prisma.batch.update({
        where: { id },
        data: {
          currentQuantity: newQty,
          ...(newQty === 0 ? { processingStatus: 'Sold' } : {}),
        },
      });

      await prisma.batchEvent.create({
        data: {
          batchId: id,
          eventType: 'QUANTITY_ADJUSTMENT',
          quantityChanged: diff,
          description: `Stock adjusted from ${batch.currentQuantity} to ${newQty} ${batch.quantityUnit}. Reason: ${data.reason}`,
          recordedBy: data.recordedBy || 'Admin',
        },
      });

      return updated;
    }

    const store = dbManager.getRawStore();
    const idx = store.batches.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error('Batch not found');

    const batch = store.batches[idx];
    const diff = newQty - batch.currentQuantity;

    store.batches[idx] = {
      ...batch,
      currentQuantity: newQty,
      ...(newQty === 0 ? { processingStatus: 'Sold' } : {}),
      updatedAt: new Date().toISOString(),
    };

    store.batchEvents.push({
      id: dbManager.generateId(),
      batchId: id,
      eventType: 'QUANTITY_ADJUSTMENT',
      quantityChanged: diff,
      description: `Stock adjusted from ${batch.currentQuantity} to ${newQty} ${batch.quantityUnit}. Reason: ${data.reason}`,
      recordedBy: data.recordedBy || 'Admin',
      createdAt: new Date().toISOString(),
    });

    dbManager.persist();
    return store.batches[idx];
  }

  async getInventorySummary() {
    const batches = await this.getAll();
    const activeProcessingBatches = dbManager.isUsingPrisma()
      ? await prisma.processingBatch.findMany({ where: { status: { not: 'COMPLETED' } } })
      : (dbManager.getRawStore().processingBatches || []).filter(
          (pb) => pb.status !== 'COMPLETED'
        );

    const totalBatches = batches.length;
    const batchCurrentStock = batches.reduce(
      (sum, b) => sum + (Number(b.currentQuantity) || 0),
      0
    );
    const inProcessingStock = activeProcessingBatches.reduce(
      (sum, pb) => sum + (Number(pb.totalQuantity) || 0),
      0
    );
    const totalCurrentStock = batchCurrentStock + inProcessingStock;
    const totalInitialStock = batches
      .filter((b) => !b.isProcessedOutput)
      .reduce((sum, b) => sum + (Number(b.initialQuantity) || 0), 0);

    const statusCounts: Record<string, { count: number; totalQuantity: number }> = {};
    for (const b of batches) {
      if (!statusCounts[b.processingStatus]) {
        statusCounts[b.processingStatus] = { count: 0, totalQuantity: 0 };
      }
      statusCounts[b.processingStatus].count += 1;
      statusCounts[b.processingStatus].totalQuantity += Number(b.currentQuantity) || 0;
    }

    for (const pb of activeProcessingBatches) {
      const stageLabel = pb.currentStage === 'Created' ? 'In Processing' : pb.currentStage;
      if (!statusCounts[stageLabel]) {
        statusCounts[stageLabel] = { count: 0, totalQuantity: 0 };
      }
      statusCounts[stageLabel].count += 1;
      statusCounts[stageLabel].totalQuantity += Number(pb.totalQuantity) || 0;
    }

    return {
      totalBatches,
      totalCurrentStock,
      totalInitialStock,
      inProcessingStock,
      statusCounts,
    };
  }

  async archive(id: string, data?: { reason?: string; recordedBy?: string }) {
    const reason =
      data?.reason?.trim() || 'Batch archived safely (processing history and financials preserved)';
    const recordedBy = data?.recordedBy || 'Admin';

    if (dbManager.isUsingPrisma()) {
      const batch = await prisma.batch.findUnique({ where: { id } });
      if (!batch) throw new Error('Batch not found');
      if (batch.isArchived) {
        throw new Error(`Batch ${batch.batchNumber} is already archived.`);
      }

      return prisma.$transaction(async (tx) => {
        const updated = await tx.batch.update({
          where: { id },
          data: {
            isArchived: true,
            archivedAt: new Date(),
            archivedBy: recordedBy,
            archiveReason: reason,
          },
        });

        await tx.batchEvent.create({
          data: {
            batchId: id,
            eventType: 'ARCHIVED',
            fromStatus: batch.processingStatus,
            toStatus: batch.processingStatus,
            description: `Batch ${batch.batchNumber} archived: ${reason}. All processing history & financial records preserved.`,
            recordedBy,
          },
        });

        return updated;
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.batches.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error('Batch not found');
    const batch = store.batches[idx];
    if (batch.isArchived) {
      throw new Error(`Batch ${batch.batchNumber} is already archived.`);
    }

    store.batches[idx] = {
      ...batch,
      isArchived: true,
      archivedAt: new Date().toISOString(),
      archivedBy: recordedBy,
      archiveReason: reason,
      updatedAt: new Date().toISOString(),
    };

    store.batchEvents.push({
      id: dbManager.generateId(),
      batchId: id,
      eventType: 'ARCHIVED',
      fromStatus: batch.processingStatus,
      toStatus: batch.processingStatus,
      quantityChanged: 0,
      description: `Batch ${batch.batchNumber} archived: ${reason}. All processing history & financial records preserved.`,
      recordedBy,
      createdAt: new Date().toISOString(),
    });

    dbManager.persist();
    return store.batches[idx];
  }

  async delete(id: string) {
    const deps = await this.getBatchDependencySummary(id);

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

    if (dbManager.isUsingPrisma()) {
      const batch = await prisma.batch.findUnique({ where: { id } });
      if (!batch) throw new Error('Batch not found');

      return prisma.$transaction(async (tx) => {
        await tx.batchEvent.deleteMany({ where: { batchId: id } });
        return tx.batch.delete({ where: { id } });
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.batches.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error('Batch not found');
    const deleted = store.batches.splice(idx, 1)[0];
    store.batchEvents = store.batchEvents.filter((e) => e.batchId !== id);
    dbManager.persist();
    return deleted;
  }
}

export const inventoryService = new InventoryService();
