import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export interface CreateSaleInput {
  batchId?: string;
  saleDate: string;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  muttaiWeights?: Array<number | { weightKg: number }>;
  quantitySold?: number;
  ratePerUnit: number;
  amountPaid?: number;
  amountReceived?: number;
  paymentStatus?: string;
  paymentMethod?: string;
  notes?: string;
}

export class SaleService {
  private async generateNextInvoiceNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `INV-${year}-`;
    let numbers: string[] = [];

    if (dbManager.isUsingPrisma()) {
      const rows = await prisma.sale.findMany({ select: { invoiceNumber: true } });
      numbers = rows.map((r) => r.invoiceNumber);
    } else {
      numbers = dbManager.getRawStore().sales.map((s) => s.invoiceNumber);
    }

    let maxSeq = 0;
    for (const num of numbers) {
      if (typeof num === 'string' && num.startsWith(prefix)) {
        const parsed = Number.parseInt(num.slice(prefix.length), 10);
        if (!Number.isNaN(parsed) && parsed > maxSeq) maxSeq = parsed;
      }
    }
    return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
  }

  async getAll(query?: {
    batchId?: string;
    customerName?: string;
    paymentStatus?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const parseStart = (d: string) =>
      d.includes('T') ? new Date(d) : new Date(`${d}T00:00:00.000Z`);
    const parseEnd = (d: string) =>
      d.includes('T') ? new Date(d) : new Date(`${d}T23:59:59.999Z`);

    if (dbManager.isUsingPrisma()) {
      const where: any = {};
      if (query?.batchId) where.batchId = query.batchId;
      if (query?.paymentStatus) where.paymentStatus = query.paymentStatus;
      if (query?.customerName) {
        where.customerName = { contains: query.customerName, mode: 'insensitive' };
      }
      if (query?.startDate || query?.endDate) {
        where.saleDate = {};
        if (query.startDate) where.saleDate.gte = parseStart(query.startDate);
        if (query.endDate) where.saleDate.lte = parseEnd(query.endDate);
      }

      return prisma.sale.findMany({
        where,
        include: {
          batch: true,
          muttaiItems: { orderBy: { muttaiNo: 'asc' } },
        },
        orderBy: [{ saleDate: 'desc' }, { createdAt: 'desc' }],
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
      const start = parseStart(query.startDate).getTime();
      list = list.filter((s) => new Date(s.saleDate).getTime() >= start);
    }
    if (query?.endDate) {
      const end = parseEnd(query.endDate).getTime();
      list = list.filter((s) => new Date(s.saleDate).getTime() <= end);
    }

    return list
      .map((s) => {
        const batch = s.batchId ? store.batches.find((b) => b.id === s.batchId) || null : null;
        return {
          ...s,
          batch,
          muttaiItems: Array.isArray(s.muttaiItems) ? s.muttaiItems : [],
        };
      })
      .sort((a, b) => new Date(b.saleDate).getTime() - new Date(a.saleDate).getTime());
  }

  async getById(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.sale.findUnique({
        where: { id },
        include: {
          batch: true,
          muttaiItems: { orderBy: { muttaiNo: 'asc' } },
        },
      });
    }

    const store = dbManager.getRawStore();
    const sale = store.sales.find((s) => s.id === id);
    if (!sale) return null;

    const batch = sale.batchId ? store.batches.find((b) => b.id === sale.batchId) || null : null;
    return {
      ...sale,
      batch,
      muttaiItems: Array.isArray(sale.muttaiItems) ? sale.muttaiItems : [],
    };
  }

  async create(data: CreateSaleInput) {
    const ratePerUnit = Number(data.ratePerUnit);
    if (isNaN(ratePerUnit) || ratePerUnit <= 0) {
      throw new Error('Agreed price per KG must be greater than zero.');
    }

    // Parse Muttai Weight Details if provided
    const rawMuttaiList = Array.isArray(data.muttaiWeights) ? data.muttaiWeights : [];
    const muttaiRows: Array<{
      muttaiNo: number;
      weightKg: number;
      ratePerKg: number;
      amount: number;
    }> = [];

    if (rawMuttaiList.length > 0) {
      rawMuttaiList.forEach((entry, idx) => {
        const w = typeof entry === 'number' ? Number(entry) : Number(entry?.weightKg);
        if (isNaN(w) || w <= 0) {
          throw new Error(`Muttai #${idx + 1} weight must be greater than zero.`);
        }
        const roundedW = round2(w);
        muttaiRows.push({
          muttaiNo: idx + 1,
          weightKg: roundedW,
          ratePerKg: ratePerUnit,
          amount: round2(roundedW * ratePerUnit),
        });
      });
    }

    const muttaiCount = muttaiRows.length;
    const quantitySold =
      muttaiCount > 0
        ? round2(muttaiRows.reduce((sum, m) => sum + m.weightKg, 0))
        : round2(Number(data.quantitySold));

    if (isNaN(quantitySold) || quantitySold <= 0) {
      throw new Error('Total weight sold must be greater than zero.');
    }

    const totalSaleAmount = round2(quantitySold * ratePerUnit);
    const providedPaid =
      data.amountReceived !== undefined
        ? data.amountReceived
        : data.amountPaid !== undefined
        ? data.amountPaid
        : undefined;

    let amountPaid: number;
    if (providedPaid !== undefined) {
      amountPaid = round2(Number(providedPaid));
    } else if (data.paymentStatus === 'PENDING') {
      amountPaid = 0;
    } else {
      amountPaid = totalSaleAmount;
    }

    if (isNaN(amountPaid) || amountPaid < 0) {
      throw new Error('Amount received cannot be negative.');
    }
    if (amountPaid > totalSaleAmount) {
      throw new Error(
        `Amount received (₹${amountPaid}) cannot exceed total sales amount (₹${totalSaleAmount}).`
      );
    }

    const balanceDue = Math.max(0, round2(totalSaleAmount - amountPaid));
    let paymentStatus: string;
    if (amountPaid >= totalSaleAmount) paymentStatus = 'PAID';
    else if (amountPaid > 0) paymentStatus = 'PARTIAL';
    else paymentStatus = 'PENDING';

    const invoiceNumber = await this.generateNextInvoiceNumber();
    const paymentMethod = (data.paymentMethod || 'CASH').toUpperCase();
    const batchId = data.batchId?.trim() || undefined;

    if (dbManager.isUsingPrisma()) {
      return await prisma.$transaction(async (tx) => {
        let batch: any = null;
        let resolvedQuantityUnit = 'Kg';
        let newProcessingStatus = '';

        if (batchId) {
          batch = await tx.batch.findUnique({ where: { id: batchId } });
          if (!batch) throw new Error('Tobacco inventory batch not found.');
          if (batch.isArchived) {
            throw new Error(`Batch ${batch.batchNumber} is archived and cannot be sold.`);
          }
          if (batch.isCompleted) {
            throw new Error(`Batch ${batch.batchNumber} is marked complete and closed for new sales.`);
          }

          // Prevent selling more KG than available stock
          if (quantitySold > batch.currentQuantity) {
            throw new Error(
              `Insufficient stock! Requested ${quantitySold} ${batch.quantityUnit}, but only ${batch.currentQuantity} ${batch.quantityUnit} available in Batch ${batch.batchNumber}.`
            );
          }

          resolvedQuantityUnit = batch.quantityUnit;
          const newCurrentQuantity = round2(batch.currentQuantity - quantitySold);
          newProcessingStatus = newCurrentQuantity <= 0 ? 'Sold' : batch.processingStatus;

          // Deduct inventory atomically
          await tx.batch.update({
            where: { id: batchId },
            data: {
              currentQuantity: Math.max(0, newCurrentQuantity),
              processingStatus: newProcessingStatus,
            },
          });
        }

        // Create Sale + Individual Muttai Items
        const sale = await tx.sale.create({
          data: {
            invoiceNumber,
            saleDate: new Date(data.saleDate),
            batchId: batch ? batch.id : null,
            batchNumber: batch ? batch.batchNumber : null,
            customerName: data.customerName.trim(),
            customerPhone: data.customerPhone?.trim() || null,
            customerAddress: data.customerAddress?.trim() || null,
            muttaiCount,
            quantitySold,
            quantityUnit: resolvedQuantityUnit,
            ratePerUnit,
            totalSaleAmount,
            paymentStatus,
            paymentMethod,
            amountPaid,
            balanceDue,
            notes: data.notes?.trim() || null,
            ...(muttaiRows.length > 0
              ? {
                  muttaiItems: {
                    create: muttaiRows,
                  },
                }
              : {}),
          },
          include: {
            batch: true,
            muttaiItems: { orderBy: { muttaiNo: 'asc' } },
          },
        });

        // Record Batch Timeline Event when linked to a batch
        if (batch) {
          const muttaiSummary = muttaiCount > 0 ? `${muttaiCount} muttai (` : '';
          const muttaiClose = muttaiCount > 0 ? ')' : '';
          await tx.batchEvent.create({
            data: {
              batchId: batch.id,
              eventType: 'SALE',
              quantityChanged: -quantitySold,
              fromStatus: batch.processingStatus,
              toStatus: newProcessingStatus,
              description: `Sold ${muttaiSummary}${quantitySold} ${batch.quantityUnit}${muttaiClose} to ${data.customerName.trim()} @ ₹${ratePerUnit}/Kg (Invoice #${invoiceNumber})`,
              recordedBy: 'Admin',
            },
          });
        }

        return sale;
      });
    }

    const store = dbManager.getRawStore();
    let batch: any = null;
    let resolvedQuantityUnit = 'Kg';
    let prevStatus = '';

    if (batchId) {
      batch = store.batches.find((b) => b.id === batchId);
      if (!batch) throw new Error('Tobacco inventory batch not found.');
      if (batch.isArchived) {
        throw new Error(`Batch ${batch.batchNumber} is archived and cannot be sold.`);
      }
      if (batch.isCompleted) {
        throw new Error(`Batch ${batch.batchNumber} is marked complete and closed for new sales.`);
      }

      if (quantitySold > batch.currentQuantity) {
        throw new Error(
          `Insufficient stock! Requested ${quantitySold} ${batch.quantityUnit}, but only ${batch.currentQuantity} ${batch.quantityUnit} available in Batch ${batch.batchNumber}.`
        );
      }

      resolvedQuantityUnit = batch.quantityUnit;
      prevStatus = batch.processingStatus;
      batch.currentQuantity = Math.max(0, round2(batch.currentQuantity - quantitySold));
      if (batch.currentQuantity === 0) {
        batch.processingStatus = 'Sold';
      }
      batch.updatedAt = new Date().toISOString();
    }

    const saleId = dbManager.generateId();
    const newSale = {
      id: saleId,
      invoiceNumber,
      saleDate: data.saleDate,
      batchId: batch ? batch.id : null,
      batchNumber: batch ? batch.batchNumber : null,
      customerName: data.customerName.trim(),
      customerPhone: data.customerPhone?.trim() || '',
      customerAddress: data.customerAddress?.trim() || '',
      muttaiCount,
      quantitySold,
      quantityUnit: resolvedQuantityUnit,
      ratePerUnit,
      totalSaleAmount,
      paymentStatus,
      paymentMethod,
      amountPaid,
      balanceDue,
      notes: data.notes?.trim() || '',
      muttaiItems: muttaiRows.map((m) => ({
        id: dbManager.generateId(),
        saleId,
        ...m,
      })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.sales.push(newSale);

    if (batch) {
      store.batchEvents.push({
        id: dbManager.generateId(),
        batchId: batch.id,
        eventType: 'SALE',
        quantityChanged: -quantitySold,
        fromStatus: prevStatus,
        toStatus: batch.processingStatus,
        description: `Sold ${muttaiCount > 0 ? `${muttaiCount} muttai (` : ''}${quantitySold} ${batch.quantityUnit}${muttaiCount > 0 ? ')' : ''} to ${data.customerName.trim()} (Invoice #${invoiceNumber})`,
        recordedBy: 'Admin',
        createdAt: new Date().toISOString(),
      });
    }

    dbManager.persist();
    return { ...newSale, batch };
  }

  async recordPayment(
    id: string,
    data: { amount: number; paymentMethod?: string; notes?: string }
  ) {
    const payAmt = round2(Number(data.amount));
    if (isNaN(payAmt) || payAmt <= 0) {
      throw new Error('Payment amount must be greater than zero.');
    }
    const method = data.paymentMethod ? data.paymentMethod.toUpperCase() : undefined;

    if (dbManager.isUsingPrisma()) {
      return await prisma.$transaction(async (tx) => {
        const sale = await tx.sale.findUnique({ where: { id } });
        if (!sale) throw new Error('Sale invoice not found.');
        if (sale.balanceDue <= 0) {
          throw new Error(`Invoice ${sale.invoiceNumber} is already fully paid.`);
        }
        if (payAmt > sale.balanceDue) {
          throw new Error(
            `Payment amount (₹${payAmt}) exceeds pending balance (₹${sale.balanceDue}).`
          );
        }

        const nextPaid = round2(sale.amountPaid + payAmt);
        const nextDue = Math.max(0, round2(sale.totalSaleAmount - nextPaid));
        const nextStatus = nextDue === 0 ? 'PAID' : 'PARTIAL';

        return tx.sale.update({
          where: { id },
          data: {
            amountPaid: nextPaid,
            balanceDue: nextDue,
            paymentStatus: nextStatus,
            ...(method ? { paymentMethod: method } : {}),
            ...(data.notes?.trim()
              ? { notes: `${sale.notes ? `${sale.notes} | ` : ''}${data.notes.trim()}` }
              : {}),
          },
          include: {
            batch: true,
            muttaiItems: { orderBy: { muttaiNo: 'asc' } },
          },
        });
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.sales.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Sale invoice not found.');
    const sale = store.sales[idx];
    if (sale.balanceDue <= 0) {
      throw new Error(`Invoice ${sale.invoiceNumber} is already fully paid.`);
    }
    if (payAmt > sale.balanceDue) {
      throw new Error(
        `Payment amount (₹${payAmt}) exceeds pending balance (₹${sale.balanceDue}).`
      );
    }

    const nextPaid = round2((Number(sale.amountPaid) || 0) + payAmt);
    const nextDue = Math.max(0, round2((Number(sale.totalSaleAmount) || 0) - nextPaid));
    store.sales[idx] = {
      ...sale,
      amountPaid: nextPaid,
      balanceDue: nextDue,
      paymentStatus: nextDue === 0 ? 'PAID' : 'PARTIAL',
      ...(method ? { paymentMethod: method } : {}),
      ...(data.notes?.trim()
        ? { notes: `${sale.notes ? `${sale.notes} | ` : ''}${data.notes.trim()}` }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    dbManager.persist();
    return this.getById(id);
  }

  async delete(id: string) {
    if (dbManager.isUsingPrisma()) {
      return await prisma.$transaction(async (tx) => {
        const sale = await tx.sale.findUnique({ where: { id } });
        if (!sale) throw new Error('Sale not found');

        // Restore inventory quantity if linked to a batch
        if (sale.batchId) {
          const batch = await tx.batch.findUnique({ where: { id: sale.batchId } });
          if (batch) {
            const restoredQty = round2(batch.currentQuantity + sale.quantitySold);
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
        }

        return tx.sale.delete({ where: { id } });
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.sales.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Sale not found');

    const sale = store.sales[idx];
    if (sale.batchId) {
      const batch = store.batches.find((b) => b.id === sale.batchId);
      if (batch) {
        batch.currentQuantity = round2(batch.currentQuantity + sale.quantitySold);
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
    }

    const deleted = store.sales.splice(idx, 1)[0];
    dbManager.persist();
    return deleted;
  }
}

export const saleService = new SaleService();
