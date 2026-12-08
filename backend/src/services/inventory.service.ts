import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';

export class InventoryService {
  async getAll(query?: {
    status?: string;
    warehouseLocation?: string;
    search?: string;
    inStockOnly?: boolean;
  }) {
    if (dbManager.isUsingPrisma()) {
      const where: any = {};
      if (query?.status) where.processingStatus = query.status;
      if (query?.warehouseLocation) where.warehouseLocation = query.warehouseLocation;
      if (query?.inStockOnly) where.currentQuantity = { gt: 0 };
      if (query?.search) {
        where.OR = [
          { batchNumber: { contains: query.search, mode: 'insensitive' } },
          { farmerName: { contains: query.search, mode: 'insensitive' } },
        ];
      }

      return prisma.batch.findMany({
        where,
        include: {
          purchase: true,
          batchEvents: { orderBy: { createdAt: 'desc' } },
        },
        orderBy: { purchaseDate: 'desc' },
      });
    }

    const store = dbManager.getRawStore();
    let list = [...store.batches];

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
      return { ...b, batchEvents: events, purchase };
    });
  }

  async getById(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.batch.findUnique({
        where: { id },
        include: {
          purchase: true,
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
    const processingRecords = store.processingRecords
      .filter((pr) => pr.batchId === id)
      .sort((a, b) => new Date(b.processingDate).getTime() - new Date(a.processingDate).getTime());
    const sales = store.sales
      .filter((s) => s.batchId === id)
      .sort((a, b) => new Date(b.saleDate).getTime() - new Date(a.saleDate).getTime());
    const batchEvents = store.batchEvents
      .filter((e) => e.batchId === id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return { ...batch, purchase, processingRecords, sales, batchEvents };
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
    const totalBatches = batches.length;
    const totalCurrentStock = batches.reduce((sum, b) => sum + (Number(b.currentQuantity) || 0), 0);
    const totalInitialStock = batches.reduce((sum, b) => sum + (Number(b.initialQuantity) || 0), 0);

    const statusCounts: Record<string, { count: number; totalQuantity: number }> = {};
    for (const b of batches) {
      if (!statusCounts[b.processingStatus]) {
        statusCounts[b.processingStatus] = { count: 0, totalQuantity: 0 };
      }
      statusCounts[b.processingStatus].count += 1;
      statusCounts[b.processingStatus].totalQuantity += Number(b.currentQuantity) || 0;
    }

    return {
      totalBatches,
      totalCurrentStock,
      totalInitialStock,
      statusCounts,
    };
  }
}

export const inventoryService = new InventoryService();
