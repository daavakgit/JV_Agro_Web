import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';

export class SaleService {
  async getAll(query?: {
    batchId?: string;
    customerName?: string;
    paymentStatus?: string;
    startDate?: string;
    endDate?: string;
  }) {
    if (dbManager.isUsingPrisma()) {
      const where: any = {};
      if (query?.batchId) where.batchId = query.batchId;
      if (query?.paymentStatus) where.paymentStatus = query.paymentStatus;
      if (query?.customerName) {
        where.customerName = { contains: query.customerName, mode: 'insensitive' };
      }
      if (query?.startDate || query?.endDate) {
        where.saleDate = {};
        if (query.startDate) where.saleDate.gte = new Date(query.startDate);
        if (query.endDate) where.saleDate.lte = new Date(query.endDate);
      }

      return prisma.sale.findMany({
        where,
        include: { batch: true },
        orderBy: { saleDate: 'desc' },
      });
    }

    const store = dbManager.getRawStore();
    let list = [...store.sales];

    if (query?.batchId) {
      list = list.filter((s) => s.batchId === query.batchId);
    }
    if (query?.paymentStatus) {
      list = list.filter((s) => s.paymentStatus === query.paymentStatus);
    }
    if (query?.customerName) {
      const q = query.customerName.toLowerCase();
      list = list.filter((s) => s.customerName.toLowerCase().includes(q));
    }
    if (query?.startDate) {
      const start = new Date(query.startDate).getTime();
      list = list.filter((s) => new Date(s.saleDate).getTime() >= start);
    }
    if (query?.endDate) {
      const end = new Date(query.endDate).getTime();
      list = list.filter((s) => new Date(s.saleDate).getTime() <= end);
    }

    return list
      .map((s) => {
        const batch = store.batches.find((b) => b.id === s.batchId);
        return { ...s, batch };
      })
      .sort((a, b) => new Date(b.saleDate).getTime() - new Date(a.saleDate).getTime());
  }

  async getById(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.sale.findUnique({
        where: { id },
        include: { batch: true },
      });
    }

    const store = dbManager.getRawStore();
    const sale = store.sales.find((s) => s.id === id);
    if (!sale) return null;

    const batch = store.batches.find((b) => b.id === sale.batchId);
    return { ...sale, batch };
  }

  async create(data: {
    batchId: string;
    saleDate: string;
    customerName: string;
    customerPhone?: string;
    customerAddress?: string;
    quantitySold: number;
    ratePerUnit: number;
    amountPaid?: number;
    paymentStatus?: string;
    paymentMethod?: string;
    notes?: string;
  }) {
    const quantitySold = Number(data.quantitySold);
    const ratePerUnit = Number(data.ratePerUnit);

    if (isNaN(quantitySold) || quantitySold <= 0) {
      throw new Error('Quantity sold must be a positive number');
    }
    if (isNaN(ratePerUnit) || ratePerUnit <= 0) {
      throw new Error('Rate per unit must be a positive number');
    }

    const totalSaleAmount = quantitySold * ratePerUnit;
    const amountPaid = data.amountPaid !== undefined ? Number(data.amountPaid) : totalSaleAmount;
    const balanceDue = Math.max(0, totalSaleAmount - amountPaid);

    let paymentStatus = data.paymentStatus;
    if (!paymentStatus) {
      if (amountPaid >= totalSaleAmount) paymentStatus = 'PAID';
      else if (amountPaid > 0) paymentStatus = 'PARTIAL';
      else paymentStatus = 'PENDING';
    }

    const count = dbManager.isUsingPrisma()
      ? await prisma.sale.count()
      : dbManager.getRawStore().sales.length;
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    if (dbManager.isUsingPrisma()) {
      return await prisma.$transaction(async (tx) => {
        const batch = await tx.batch.findUnique({ where: { id: data.batchId } });
        if (!batch) throw new Error('Batch not found');
        if (batch.isArchived) {
          throw new Error(`Batch ${batch.batchNumber} is archived and cannot be sold.`);
        }

        // Prevent selling more quantity than available stock
        if (quantitySold > batch.currentQuantity) {
          throw new Error(
            `Insufficient stock! Requested ${quantitySold} ${batch.quantityUnit}, but only ${batch.currentQuantity} ${batch.quantityUnit} available in Batch ${batch.batchNumber}.`
          );
        }

        const newCurrentQuantity = batch.currentQuantity - quantitySold;
        const newProcessingStatus = newCurrentQuantity === 0 ? 'Sold' : batch.processingStatus;

        // Deduct inventory
        await tx.batch.update({
          where: { id: data.batchId },
          data: {
            currentQuantity: newCurrentQuantity,
            processingStatus: newProcessingStatus,
          },
        });

        // Record Sale
        const sale = await tx.sale.create({
          data: {
            invoiceNumber,
            saleDate: new Date(data.saleDate),
            batchId: data.batchId,
            batchNumber: batch.batchNumber,
            customerName: data.customerName.trim(),
            customerPhone: data.customerPhone?.trim() || null,
            customerAddress: data.customerAddress?.trim() || null,
            quantitySold,
            quantityUnit: batch.quantityUnit,
            ratePerUnit,
            totalSaleAmount,
            paymentStatus,
            paymentMethod: data.paymentMethod || 'CASH',
            amountPaid,
            balanceDue,
            notes: data.notes || null,
          },
        });

        // Record Batch Timeline Event
        await tx.batchEvent.create({
          data: {
            batchId: data.batchId,
            eventType: 'SALE',
            quantityChanged: -quantitySold,
            fromStatus: batch.processingStatus,
            toStatus: newProcessingStatus,
            description: `Sold ${quantitySold} ${batch.quantityUnit} to ${data.customerName} (Invoice #${invoiceNumber})`,
            recordedBy: 'Admin',
          },
        });

        return sale;
      });
    }

    const store = dbManager.getRawStore();
    const batch = store.batches.find((b) => b.id === data.batchId);
    if (!batch) throw new Error('Batch not found');

    if (quantitySold > batch.currentQuantity) {
      throw new Error(
        `Insufficient stock! Requested ${quantitySold} ${batch.quantityUnit}, but only ${batch.currentQuantity} ${batch.quantityUnit} available in Batch ${batch.batchNumber}.`
      );
    }

    const prevStatus = batch.processingStatus;
    batch.currentQuantity -= quantitySold;
    if (batch.currentQuantity === 0) {
      batch.processingStatus = 'Sold';
    }
    batch.updatedAt = new Date().toISOString();

    const saleId = dbManager.generateId();
    const newSale = {
      id: saleId,
      invoiceNumber,
      saleDate: data.saleDate,
      batchId: data.batchId,
      batchNumber: batch.batchNumber,
      customerName: data.customerName.trim(),
      customerPhone: data.customerPhone?.trim() || '',
      customerAddress: data.customerAddress?.trim() || '',
      quantitySold,
      quantityUnit: batch.quantityUnit,
      ratePerUnit,
      totalSaleAmount,
      paymentStatus,
      paymentMethod: data.paymentMethod || 'CASH',
      amountPaid,
      balanceDue,
      notes: data.notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.sales.push(newSale);

    store.batchEvents.push({
      id: dbManager.generateId(),
      batchId: data.batchId,
      eventType: 'SALE',
      quantityChanged: -quantitySold,
      fromStatus: prevStatus,
      toStatus: batch.processingStatus,
      description: `Sold ${quantitySold} ${batch.quantityUnit} to ${data.customerName} (Invoice #${invoiceNumber})`,
      recordedBy: 'Admin',
      createdAt: new Date().toISOString(),
    });

    dbManager.persist();
    return newSale;
  }

  async delete(id: string) {
    if (dbManager.isUsingPrisma()) {
      return await prisma.$transaction(async (tx) => {
        const sale = await tx.sale.findUnique({ where: { id } });
        if (!sale) throw new Error('Sale not found');

        // Restore inventory quantity
        const batch = await tx.batch.findUnique({ where: { id: sale.batchId } });
        if (batch) {
          const restoredQty = batch.currentQuantity + sale.quantitySold;
          const restoredStatus =
            batch.processingStatus === 'Sold' ? 'Ready for Sale' : batch.processingStatus;
          await tx.batch.update({
            where: { id: sale.batchId },
            data: {
              currentQuantity: restoredQty,
              processingStatus: restoredStatus,
            },
          });

          await tx.batchEvent.create({
            data: {
              batchId: sale.batchId,
              eventType: 'QUANTITY_ADJUSTMENT',
              quantityChanged: sale.quantitySold,
              description: `Restored ${sale.quantitySold} ${sale.quantityUnit} due to cancellation of Sale ${sale.invoiceNumber}`,
              recordedBy: 'System',
            },
          });
        }

        return tx.sale.delete({ where: { id } });
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.sales.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Sale not found');

    const sale = store.sales[idx];
    const batch = store.batches.find((b) => b.id === sale.batchId);
    if (batch) {
      batch.currentQuantity += sale.quantitySold;
      if (batch.processingStatus === 'Sold') {
        batch.processingStatus = 'Ready for Sale';
      }
      batch.updatedAt = new Date().toISOString();

      store.batchEvents.push({
        id: dbManager.generateId(),
        batchId: sale.batchId,
        eventType: 'QUANTITY_ADJUSTMENT',
        quantityChanged: sale.quantitySold,
        description: `Restored ${sale.quantitySold} ${sale.quantityUnit} due to cancellation of Sale ${sale.invoiceNumber}`,
        recordedBy: 'System',
        createdAt: new Date().toISOString(),
      });
    }

    const deleted = store.sales.splice(idx, 1)[0];
    dbManager.persist();
    return deleted;
  }
}

export const saleService = new SaleService();
