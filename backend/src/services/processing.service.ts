import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import { settingService } from './setting.service.js';
import { workerService } from './worker.service.js';

export const PROCESSING_SALARY_STAGES = [
  'Urikkaradhu',
  'Perikkaradhu',
  'Pudi Katra',
  'Karupatti',
  'Ambram',
  'Muttai Kattudhal',
] as const;

const STAGE_ALIAS_MAP: Record<string, string> = {
  urikkaradhu: 'Urikkaradhu',
  perikkaradhu: 'Perikkaradhu',
  'pudi katra': 'Pudi Katra',
  'pudi kattudhal': 'Pudi Katra',
  'pudi katturadhu': 'Pudi Katra',
  karupatti: 'Karupatti',
  karuppatti: 'Karupatti',
  ambram: 'Ambram',
  'ambram pottu maathudhal': 'Ambram',
  'ambram processing': 'Ambram',
  'muttai kattudhal': 'Muttai Kattudhal',
  'muttai maathudhal': 'Muttai Kattudhal',
};

export function resolveCanonicalProcessingStage(rawWorkType?: string | null): string | null {
  if (!rawWorkType) return null;
  const key = rawWorkType.trim().toLowerCase();
  return STAGE_ALIAS_MAP[key] || null;
}

export interface StageWorkerLogInput {
  processingStage: string;
  processingDate: string;
  workerId: string;
  unitsCount: number;
  rateApplied?: number;
  totalSalary?: number;
  batchId?: string;
  notes?: string;
}

export interface UpdateStageWorkerLogInput {
  processingStage?: string;
  processingDate?: string;
  unitsCount?: number;
  rateApplied?: number;
  totalSalary?: number;
  batchId?: string;
  notes?: string;
}

export interface CreateProcessingBatchInput {
  items: Array<{
    sourceBatchId: string;
    allocatedQuantity: number;
  }>;
  warehouseLocation?: string;
  notes?: string;
  recordedBy?: string;
}

export interface RecordBatchStageInput {
  processingStage: string;
  processingDate: string;
  quantity: number;
  maleWorkers?: number;
  femaleWorkers?: number;
  labourRate?: number;
  totalLabourCost?: number;
  otherExpenses?: number;
  notes?: string;
}

export interface CompleteProcessingBatchInput {
  finalProcessedQuantity: number;
  warehouseLocation?: string;
  notes?: string;
  recordedBy?: string;
}

export class ProcessingService {
  private async generateNextBatchCode(): Promise<string> {
    let existingCodes: string[] = [];
    if (dbManager.isUsingPrisma()) {
      const rows = await prisma.processingBatch.findMany({
        select: { batchCode: true },
      });
      existingCodes = rows.map((r) => r.batchCode);
    } else {
      const store = dbManager.getRawStore();
      existingCodes = (store.processingBatches || []).map((b) => b.batchCode);
    }

    let maxNum = 0;
    for (const code of existingCodes) {
      const match = /^PB-(\d+)$/i.exec(code.trim());
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    }

    return `PB-${String(maxNum + 1).padStart(3, '0')}`;
  }

  async getAvailableSourceBatches() {
    if (dbManager.isUsingPrisma()) {
      return prisma.batch.findMany({
        where: {
          currentQuantity: { gt: 0 },
          isProcessedOutput: false,
          OR: [{ isArchived: false }, { isArchived: null }, { isArchived: { isSet: false } }],
        },
        include: { purchase: true },
        orderBy: { purchaseDate: 'desc' },
      });
    }

    const store = dbManager.getRawStore();
    return store.batches
      .filter((b) => Number(b.currentQuantity) > 0 && !b.isProcessedOutput && !b.isArchived)
      .map((b) => {
        const purchase = store.purchases.find((p) => p.id === b.purchaseId);
        return { ...b, purchase };
      })
      .sort((a, b) => new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime());
  }

  async getAllBatches(query?: { status?: string; stage?: string; search?: string }) {
    if (dbManager.isUsingPrisma()) {
      const where: any = {};
      if (query?.status) where.status = query.status;
      if (query?.stage) where.currentStage = query.stage;
      if (query?.search) {
        where.OR = [
          { batchCode: { contains: query.search, mode: 'insensitive' } },
          { currentStage: { contains: query.search, mode: 'insensitive' } },
          {
            items: {
              some: {
                OR: [
                  { farmerName: { contains: query.search, mode: 'insensitive' } },
                  { sourceBatchNumber: { contains: query.search, mode: 'insensitive' } },
                ],
              },
            },
          },
        ];
      }

      return prisma.processingBatch.findMany({
        where,
        include: {
          items: { orderBy: { createdAt: 'asc' } },
          processingRecords: { orderBy: [{ processingDate: 'asc' }, { createdAt: 'asc' }] },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    const store = dbManager.getRawStore();
    let list = [...(store.processingBatches || [])];

    if (query?.status) {
      list = list.filter((pb) => pb.status === query.status);
    }
    if (query?.stage) {
      list = list.filter((pb) => pb.currentStage === query.stage);
    }

    const enriched = list.map((pb) => {
      const items = (store.processingBatchItems || []).filter(
        (i) => i.processingBatchId === pb.id
      );
      const processingRecords = (store.processingRecords || [])
        .filter((pr) => pr.processingBatchId === pb.id)
        .sort(
          (a, b) =>
            new Date(a.processingDate).getTime() - new Date(b.processingDate).getTime()
        );
      return { ...pb, items, processingRecords };
    });

    const filtered = query?.search
      ? enriched.filter((pb) => {
          const q = query.search!.toLowerCase();
          return (
            pb.batchCode.toLowerCase().includes(q) ||
            pb.currentStage.toLowerCase().includes(q) ||
            pb.items.some(
              (i: any) =>
                i.farmerName.toLowerCase().includes(q) ||
                i.sourceBatchNumber.toLowerCase().includes(q)
            )
          );
        })
      : enriched;

    return filtered.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getBatchById(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.processingBatch.findUnique({
        where: { id },
        include: {
          items: {
            include: { sourceBatch: true },
            orderBy: { createdAt: 'asc' },
          },
          processingRecords: { orderBy: [{ processingDate: 'asc' }, { createdAt: 'asc' }] },
        },
      });
    }

    const store = dbManager.getRawStore();
    const pb = (store.processingBatches || []).find((b) => b.id === id);
    if (!pb) return null;

    const items = (store.processingBatchItems || [])
      .filter((i) => i.processingBatchId === id)
      .map((i) => ({
        ...i,
        sourceBatch: store.batches.find((b) => b.id === i.sourceBatchId) || null,
      }));
    const processingRecords = (store.processingRecords || [])
      .filter((pr) => pr.processingBatchId === id)
      .sort(
        (a, b) =>
          new Date(a.processingDate).getTime() - new Date(b.processingDate).getTime()
      );

    return { ...pb, items, processingRecords };
  }

  async createProcessingBatch(data: CreateProcessingBatchInput) {
    if (!data.items || data.items.length === 0) {
      throw new Error('Select at least one available inventory batch to create a Processing Batch.');
    }

    const seenBatchIds = new Set<string>();
    for (const item of data.items) {
      if (!item.sourceBatchId) throw new Error('Invalid source batch selected.');
      if (seenBatchIds.has(item.sourceBatchId)) {
        throw new Error('Duplicate source inventory batch in selection.');
      }
      seenBatchIds.add(item.sourceBatchId);

      const qty = Number(item.allocatedQuantity);
      if (isNaN(qty) || qty <= 0) {
        throw new Error('Allocated quantity must be greater than zero for every selected batch.');
      }
    }

    const batchCode = await this.generateNextBatchCode();

    if (dbManager.isUsingPrisma()) {
      return await prisma.$transaction(async (tx) => {
        const sourceBatches = [];
        let totalQuantity = 0;

        for (const item of data.items) {
          const sourceBatch = await tx.batch.findUnique({
            where: { id: item.sourceBatchId },
          });
          if (!sourceBatch) {
            throw new Error('Selected source inventory batch was not found.');
          }
          if (sourceBatch.isArchived) {
            throw new Error(
              `Batch ${sourceBatch.batchNumber} is archived and cannot be allocated to new processing batches.`
            );
          }
          if (sourceBatch.isProcessedOutput) {
            throw new Error(
              `Batch ${sourceBatch.batchNumber} is already a completed processed batch and cannot be re-allocated.`
            );
          }

          const allocatedQty = Number(item.allocatedQuantity);
          if (allocatedQty > sourceBatch.currentQuantity) {
            throw new Error(
              `Insufficient available stock in ${sourceBatch.batchNumber} (${sourceBatch.farmerName}). Requested ${allocatedQty} ${sourceBatch.quantityUnit}, available ${sourceBatch.currentQuantity} ${sourceBatch.quantityUnit}.`
            );
          }

          totalQuantity += allocatedQty;
          sourceBatches.push({ sourceBatch, allocatedQty });
        }

        const quantityUnit = sourceBatches[0].sourceBatch.quantityUnit || 'Kg';

        const pb = await tx.processingBatch.create({
          data: {
            batchCode,
            warehouseLocation: data.warehouseLocation?.trim() || 'Processing Unit',
            totalQuantity,
            currentProcessedQuantity: totalQuantity,
            finalProcessedQuantity: 0,
            quantityUnit,
            currentStage: 'Created',
            status: 'CREATED',
            totalProcessingExpense: 0,
            notes: data.notes?.trim() || null,
          },
        });

        for (const { sourceBatch, allocatedQty } of sourceBatches) {
          const remainingQty = Math.max(0, sourceBatch.currentQuantity - allocatedQty);
          const nextStatus =
            remainingQty === 0
              ? 'In Processing'
              : sourceBatch.processingStatus === 'Purchased'
              ? 'Stored in Warehouse'
              : sourceBatch.processingStatus;

          await tx.batch.update({
            where: { id: sourceBatch.id },
            data: {
              currentQuantity: remainingQty,
              processingStatus: nextStatus,
            },
          });

          await tx.processingBatchItem.create({
            data: {
              processingBatchId: pb.id,
              sourceBatchId: sourceBatch.id,
              sourceBatchNumber: sourceBatch.batchNumber,
              purchaseId: sourceBatch.purchaseId,
              farmerName: sourceBatch.farmerName,
              purchaseDate: sourceBatch.purchaseDate,
              availableBefore: sourceBatch.currentQuantity,
              allocatedQuantity: allocatedQty,
              quantityUnit: sourceBatch.quantityUnit,
            },
          });

          await tx.batchEvent.create({
            data: {
              batchId: sourceBatch.id,
              eventType: 'PROCESSING_ALLOCATION',
              fromStatus: sourceBatch.processingStatus,
              toStatus: nextStatus,
              quantityChanged: -allocatedQty,
              description: `Allocated ${allocatedQty} ${sourceBatch.quantityUnit} to Processing Batch ${batchCode}. Remaining: ${remainingQty} ${sourceBatch.quantityUnit}.`,
              recordedBy: data.recordedBy || 'Admin',
            },
          });
        }

        return tx.processingBatch.findUnique({
          where: { id: pb.id },
          include: {
            items: true,
            processingRecords: true,
          },
        });
      });
    }

    // Local Persistent Store (Atomic validation before mutation)
    const store = dbManager.getRawStore();
    if (!Array.isArray(store.processingBatches)) store.processingBatches = [];
    if (!Array.isArray(store.processingBatchItems)) store.processingBatchItems = [];

    const validatedSources: Array<{ sourceBatch: any; allocatedQty: number }> = [];
    let totalQuantity = 0;

    for (const item of data.items) {
      const sourceBatch = store.batches.find((b) => b.id === item.sourceBatchId);
      if (!sourceBatch) {
        throw new Error('Selected source inventory batch was not found.');
      }
      if (sourceBatch.isProcessedOutput) {
        throw new Error(
          `Batch ${sourceBatch.batchNumber} is already a completed processed batch and cannot be re-allocated.`
        );
      }

      const allocatedQty = Number(item.allocatedQuantity);
      if (allocatedQty > Number(sourceBatch.currentQuantity)) {
        throw new Error(
          `Insufficient available stock in ${sourceBatch.batchNumber} (${sourceBatch.farmerName}). Requested ${allocatedQty} ${sourceBatch.quantityUnit}, available ${sourceBatch.currentQuantity} ${sourceBatch.quantityUnit}.`
        );
      }

      totalQuantity += allocatedQty;
      validatedSources.push({ sourceBatch, allocatedQty });
    }

    const now = new Date().toISOString();
    const pbId = dbManager.generateId();
    const quantityUnit = validatedSources[0].sourceBatch.quantityUnit || 'Kg';

    const newPb = {
      id: pbId,
      batchCode,
      warehouseLocation: data.warehouseLocation?.trim() || 'Processing Unit',
      totalQuantity,
      currentProcessedQuantity: totalQuantity,
      finalProcessedQuantity: 0,
      quantityUnit,
      currentStage: 'Created',
      status: 'CREATED',
      totalProcessingExpense: 0,
      outputBatchId: null,
      notes: data.notes?.trim() || '',
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    store.processingBatches.push(newPb);

    const createdItems: any[] = [];
    for (const { sourceBatch, allocatedQty } of validatedSources) {
      const prevQty = Number(sourceBatch.currentQuantity);
      const prevStatus = sourceBatch.processingStatus;
      const remainingQty = Math.max(0, prevQty - allocatedQty);
      const nextStatus =
        remainingQty === 0
          ? 'In Processing'
          : prevStatus === 'Purchased'
          ? 'Stored in Warehouse'
          : prevStatus;

      sourceBatch.currentQuantity = remainingQty;
      sourceBatch.processingStatus = nextStatus;
      sourceBatch.updatedAt = now;

      const pbItem = {
        id: dbManager.generateId(),
        processingBatchId: pbId,
        sourceBatchId: sourceBatch.id,
        sourceBatchNumber: sourceBatch.batchNumber,
        purchaseId: sourceBatch.purchaseId || null,
        farmerName: sourceBatch.farmerName,
        purchaseDate: sourceBatch.purchaseDate,
        availableBefore: prevQty,
        allocatedQuantity: allocatedQty,
        quantityUnit: sourceBatch.quantityUnit,
        createdAt: now,
      };
      store.processingBatchItems.push(pbItem);
      createdItems.push(pbItem);

      store.batchEvents.push({
        id: dbManager.generateId(),
        batchId: sourceBatch.id,
        eventType: 'PROCESSING_ALLOCATION',
        fromStatus: prevStatus,
        toStatus: nextStatus,
        quantityChanged: -allocatedQty,
        description: `Allocated ${allocatedQty} ${sourceBatch.quantityUnit} to Processing Batch ${batchCode}. Remaining: ${remainingQty} ${sourceBatch.quantityUnit}.`,
        recordedBy: data.recordedBy || 'Admin',
        createdAt: now,
      });
    }

    dbManager.persist();
    return { ...newPb, items: createdItems, processingRecords: [] };
  }

  async recordBatchStage(processingBatchId: string, data: RecordBatchStageInput) {
    const quantity = Number(data.quantity);
    if (isNaN(quantity) || quantity <= 0) {
      throw new Error('Processed quantity must be greater than zero.');
    }

    const maleWorkers = Number(data.maleWorkers || 0);
    const femaleWorkers = Number(data.femaleWorkers || 0);
    const otherExpenses = Number(data.otherExpenses || 0);

    let labourRate = Number(data.labourRate);
    if (isNaN(labourRate) || data.labourRate === undefined) {
      const settings = await settingService.get();
      labourRate =
        (settings.processingRates && settings.processingRates[data.processingStage]) ?? 5.0;
    }

    const totalLabourCost =
      data.totalLabourCost !== undefined && !isNaN(Number(data.totalLabourCost))
        ? Number(data.totalLabourCost)
        : quantity * labourRate;
    const totalStageCost = totalLabourCost + otherExpenses;

    if (dbManager.isUsingPrisma()) {
      return await prisma.$transaction(async (tx) => {
        const pb = await tx.processingBatch.findUnique({
          where: { id: processingBatchId },
        });
        if (!pb) throw new Error('Processing Batch not found.');
        if (pb.status === 'COMPLETED') {
          throw new Error(
            `Processing Batch ${pb.batchCode} is already completed and cannot record additional stages.`
          );
        }

        const record = await tx.processingRecord.create({
          data: {
            processingBatchId: pb.id,
            processingBatchCode: pb.batchCode,
            processingStage: data.processingStage,
            processingDate: new Date(data.processingDate),
            quantity,
            maleWorkers,
            femaleWorkers,
            labourRate,
            totalLabourCost,
            otherExpenses,
            notes: data.notes?.trim() || null,
          },
        });

        const updatedPb = await tx.processingBatch.update({
          where: { id: pb.id },
          data: {
            currentStage: data.processingStage,
            status: 'IN_PROGRESS',
            currentProcessedQuantity: quantity,
            totalProcessingExpense: pb.totalProcessingExpense + totalStageCost,
          },
          include: {
            items: true,
            processingRecords: { orderBy: [{ processingDate: 'asc' }, { createdAt: 'asc' }] },
          },
        });

        await tx.expense.create({
          data: {
            expenseNumber: `EXP-PRC-${record.id.slice(-6).toUpperCase()}`,
            expenseDate: new Date(data.processingDate),
            category: 'Processing Labour',
            amount: totalStageCost,
            description: `Processing [${data.processingStage}] - ${pb.batchCode} (${quantity} ${pb.quantityUnit})`,
            relatedBatchNumber: pb.batchCode,
            isAutoGenerated: true,
            sourceModule: 'PROCESSING',
            sourceReferenceId: record.id,
          },
        });

        return { record, processingBatch: updatedPb };
      });
    }

    const store = dbManager.getRawStore();
    const pbIdx = (store.processingBatches || []).findIndex((b) => b.id === processingBatchId);
    if (pbIdx === -1) throw new Error('Processing Batch not found.');
    const pb = store.processingBatches[pbIdx];
    if (pb.status === 'COMPLETED') {
      throw new Error(
        `Processing Batch ${pb.batchCode} is already completed and cannot record additional stages.`
      );
    }

    const now = new Date().toISOString();
    const prId = dbManager.generateId();
    const record = {
      id: prId,
      batchId: null,
      batchNumber: null,
      processingBatchId: pb.id,
      processingBatchCode: pb.batchCode,
      processingStage: data.processingStage,
      processingDate: data.processingDate,
      quantity,
      maleWorkers,
      femaleWorkers,
      labourRate,
      totalLabourCost,
      otherExpenses,
      notes: data.notes?.trim() || '',
      createdAt: now,
      updatedAt: now,
    };
    store.processingRecords.push(record);

    store.processingBatches[pbIdx] = {
      ...pb,
      currentStage: data.processingStage,
      status: 'IN_PROGRESS',
      currentProcessedQuantity: quantity,
      totalProcessingExpense: (Number(pb.totalProcessingExpense) || 0) + totalStageCost,
      updatedAt: now,
    };

    store.expenses.push({
      id: dbManager.generateId(),
      expenseNumber: `EXP-PRC-${prId.slice(-6).toUpperCase()}`,
      expenseDate: data.processingDate,
      category: 'Processing Labour',
      amount: totalStageCost,
      description: `Processing [${data.processingStage}] - ${pb.batchCode} (${quantity} ${pb.quantityUnit})`,
      relatedBatchNumber: pb.batchCode,
      paymentMethod: 'CASH',
      isAutoGenerated: true,
      sourceModule: 'PROCESSING',
      sourceReferenceId: prId,
      notes: '',
      createdAt: now,
      updatedAt: now,
    });

    dbManager.persist();
    const updatedPb = await this.getBatchById(pb.id);
    return { record, processingBatch: updatedPb };
  }

  async completeProcessingBatch(
    processingBatchId: string,
    data: CompleteProcessingBatchInput
  ) {
    const finalQty = Number(data.finalProcessedQuantity);
    if (isNaN(finalQty) || finalQty <= 0) {
      throw new Error('Final processed quantity must be greater than zero.');
    }

    if (dbManager.isUsingPrisma()) {
      return await prisma.$transaction(async (tx) => {
        const pb = await tx.processingBatch.findUnique({
          where: { id: processingBatchId },
          include: { items: true },
        });
        if (!pb) throw new Error('Processing Batch not found.');
        if (pb.status === 'COMPLETED') {
          throw new Error(`Processing Batch ${pb.batchCode} is already completed.`);
        }

        const uniqueFarmers = Array.from(new Set(pb.items.map((i) => i.farmerName)));
        const farmerSummary =
          uniqueFarmers.length > 0
            ? `Combined (${uniqueFarmers.join(', ')})`
            : `Processed Batch ${pb.batchCode}`;

        const existingOutput = await tx.batch.findUnique({
          where: { batchNumber: pb.batchCode },
        });
        const outputBatchNumber = existingOutput ? `${pb.batchCode}-OUT` : pb.batchCode;

        const traceabilityNote = pb.items
          .map((i) => `${i.sourceBatchNumber} (${i.farmerName}: ${i.allocatedQuantity} ${i.quantityUnit})`)
          .join(', ');

        const outputBatch = await tx.batch.create({
          data: {
            batchNumber: outputBatchNumber,
            farmerName: farmerSummary,
            purchaseDate: pb.createdAt,
            initialQuantity: finalQty,
            currentQuantity: finalQty,
            quantityUnit: pb.quantityUnit,
            processingStatus: 'Ready for Sale',
            warehouseLocation:
              data.warehouseLocation?.trim() || pb.warehouseLocation || 'Processed Warehouse',
            isProcessedOutput: true,
            sourceProcessingBatchId: pb.id,
            notes:
              data.notes?.trim() ||
              `Completed ${pb.batchCode}. Sources: ${traceabilityNote}. Total processing expense: ₹${pb.totalProcessingExpense}.`,
          },
        });

        await tx.batchEvent.create({
          data: {
            batchId: outputBatch.id,
            eventType: 'PROCESSING',
            toStatus: 'Ready for Sale',
            quantityChanged: finalQty,
            description: `Completed Processing Batch ${pb.batchCode}: ${finalQty} ${pb.quantityUnit} Ready for Sale. Sources: ${traceabilityNote}.`,
            recordedBy: data.recordedBy || 'Admin',
          },
        });

        const updatedPb = await tx.processingBatch.update({
          where: { id: pb.id },
          data: {
            status: 'COMPLETED',
            currentStage: 'Ready for Sale',
            finalProcessedQuantity: finalQty,
            outputBatchId: outputBatch.id,
            completedAt: new Date(),
            ...(data.notes ? { notes: data.notes.trim() } : {}),
          },
          include: {
            items: true,
            processingRecords: { orderBy: [{ processingDate: 'asc' }, { createdAt: 'asc' }] },
          },
        });

        return { processingBatch: updatedPb, outputBatch };
      });
    }

    const store = dbManager.getRawStore();
    const pbIdx = (store.processingBatches || []).findIndex((b) => b.id === processingBatchId);
    if (pbIdx === -1) throw new Error('Processing Batch not found.');
    const pb = store.processingBatches[pbIdx];
    if (pb.status === 'COMPLETED') {
      throw new Error(`Processing Batch ${pb.batchCode} is already completed.`);
    }

    const items = (store.processingBatchItems || []).filter(
      (i) => i.processingBatchId === pb.id
    );
    const uniqueFarmers = Array.from(new Set(items.map((i) => i.farmerName)));
    const farmerSummary =
      uniqueFarmers.length > 0
        ? `Combined (${uniqueFarmers.join(', ')})`
        : `Processed Batch ${pb.batchCode}`;

    const existingOutput = store.batches.find((b) => b.batchNumber === pb.batchCode);
    const outputBatchNumber = existingOutput ? `${pb.batchCode}-OUT` : pb.batchCode;
    const traceabilityNote = items
      .map((i) => `${i.sourceBatchNumber} (${i.farmerName}: ${i.allocatedQuantity} ${i.quantityUnit})`)
      .join(', ');

    const now = new Date().toISOString();
    const outputBatchId = dbManager.generateId();
    const outputBatch = {
      id: outputBatchId,
      batchNumber: outputBatchNumber,
      purchaseId: null,
      farmerName: farmerSummary,
      purchaseDate: pb.createdAt,
      initialQuantity: finalQty,
      currentQuantity: finalQty,
      quantityUnit: pb.quantityUnit,
      processingStatus: 'Ready for Sale',
      warehouseLocation:
        data.warehouseLocation?.trim() || pb.warehouseLocation || 'Processed Warehouse',
      isProcessedOutput: true,
      sourceProcessingBatchId: pb.id,
      notes:
        data.notes?.trim() ||
        `Completed ${pb.batchCode}. Sources: ${traceabilityNote}. Total processing expense: ₹${pb.totalProcessingExpense}.`,
      createdAt: now,
      updatedAt: now,
    };
    store.batches.push(outputBatch);

    store.batchEvents.push({
      id: dbManager.generateId(),
      batchId: outputBatchId,
      eventType: 'PROCESSING',
      toStatus: 'Ready for Sale',
      quantityChanged: finalQty,
      description: `Completed Processing Batch ${pb.batchCode}: ${finalQty} ${pb.quantityUnit} Ready for Sale. Sources: ${traceabilityNote}.`,
      recordedBy: data.recordedBy || 'Admin',
      createdAt: now,
    });

    store.processingBatches[pbIdx] = {
      ...pb,
      status: 'COMPLETED',
      currentStage: 'Ready for Sale',
      finalProcessedQuantity: finalQty,
      outputBatchId,
      completedAt: now,
      ...(data.notes ? { notes: data.notes.trim() } : {}),
      updatedAt: now,
    };

    dbManager.persist();
    const updatedPb = await this.getBatchById(pb.id);
    return { processingBatch: updatedPb, outputBatch };
  }

  // Unified Processing Records (supports both ProcessingBatch records & legacy Batch records)
  async getAll(query?: {
    batchId?: string;
    processingBatchId?: string;
    stage?: string;
    startDate?: string;
    endDate?: string;
  }) {
    if (dbManager.isUsingPrisma()) {
      const where: any = {};
      if (query?.batchId) where.batchId = query.batchId;
      if (query?.processingBatchId) where.processingBatchId = query.processingBatchId;
      if (query?.stage) where.processingStage = query.stage;
      if (query?.startDate || query?.endDate) {
        where.processingDate = {};
        if (query.startDate) where.processingDate.gte = new Date(query.startDate);
        if (query.endDate) where.processingDate.lte = new Date(query.endDate);
      }

      const records = await prisma.processingRecord.findMany({
        where,
        include: { batch: true, processingBatch: true },
        orderBy: { processingDate: 'desc' },
      });

      return records.map((r) => ({
        ...r,
        batchNumber: r.processingBatchCode || r.batchNumber || '-',
      }));
    }

    const store = dbManager.getRawStore();
    let list = [...store.processingRecords];

    if (query?.batchId) {
      list = list.filter((pr) => pr.batchId === query.batchId);
    }
    if (query?.processingBatchId) {
      list = list.filter((pr) => pr.processingBatchId === query.processingBatchId);
    }
    if (query?.stage) {
      list = list.filter((pr) => pr.processingStage === query.stage);
    }
    if (query?.startDate) {
      const start = new Date(query.startDate).getTime();
      list = list.filter((pr) => new Date(pr.processingDate).getTime() >= start);
    }
    if (query?.endDate) {
      const end = new Date(query.endDate).getTime();
      list = list.filter((pr) => new Date(pr.processingDate).getTime() <= end);
    }

    return list
      .map((pr) => {
        const batch = pr.batchId ? store.batches.find((b) => b.id === pr.batchId) : null;
        const processingBatch = pr.processingBatchId
          ? (store.processingBatches || []).find((pb) => pb.id === pr.processingBatchId)
          : null;
        return {
          ...pr,
          batch,
          processingBatch,
          batchNumber: pr.processingBatchCode || pr.batchNumber || '-',
        };
      })
      .sort((a, b) => new Date(b.processingDate).getTime() - new Date(a.processingDate).getTime());
  }

  async getById(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.processingRecord.findUnique({
        where: { id },
        include: { batch: true, processingBatch: true },
      });
    }

    const store = dbManager.getRawStore();
    const pr = store.processingRecords.find((p) => p.id === id);
    if (!pr) return null;

    const batch = pr.batchId ? store.batches.find((b) => b.id === pr.batchId) : null;
    const processingBatch = pr.processingBatchId
      ? (store.processingBatches || []).find((pb) => pb.id === pr.processingBatchId)
      : null;
    return { ...pr, batch, processingBatch };
  }

  // Legacy single-batch creation preserved for backward compatibility
  async create(data: {
    batchId: string;
    processingStage: string;
    processingDate: string;
    quantity: number;
    maleWorkers?: number;
    femaleWorkers?: number;
    labourRate?: number;
    otherExpenses?: number;
    notes?: string;
    updateBatchStatus?: boolean;
  }) {
    const quantity = Number(data.quantity);
    const maleWorkers = Number(data.maleWorkers || 0);
    const femaleWorkers = Number(data.femaleWorkers || 0);
    const otherExpenses = Number(data.otherExpenses || 0);

    let labourRate = Number(data.labourRate);
    if (!labourRate || isNaN(labourRate)) {
      const settings = await settingService.get();
      labourRate =
        (settings.processingRates && settings.processingRates[data.processingStage]) || 5.0;
    }

    const totalLabourCost = quantity * labourRate;
    const totalProcessingCost = totalLabourCost + otherExpenses;

    if (dbManager.isUsingPrisma()) {
      const batch = await prisma.batch.findUnique({ where: { id: data.batchId } });
      if (!batch) throw new Error('Batch not found');

      const record = await prisma.processingRecord.create({
        data: {
          batchId: data.batchId,
          batchNumber: batch.batchNumber,
          processingStage: data.processingStage,
          processingDate: new Date(data.processingDate),
          quantity,
          maleWorkers,
          femaleWorkers,
          labourRate,
          totalLabourCost,
          otherExpenses,
          notes: data.notes || null,
        },
      });

      if (data.updateBatchStatus !== false) {
        await prisma.batch.update({
          where: { id: data.batchId },
          data: { processingStatus: data.processingStage },
        });

        await prisma.batchEvent.create({
          data: {
            batchId: data.batchId,
            eventType: 'PROCESSING',
            fromStatus: batch.processingStatus,
            toStatus: data.processingStage,
            quantityChanged: 0,
            description: `Processed ${quantity} ${batch.quantityUnit} in stage ${data.processingStage}`,
          },
        });
      }

      await prisma.expense.create({
        data: {
          expenseNumber: `EXP-PRC-${record.id.slice(-6).toUpperCase()}`,
          expenseDate: new Date(data.processingDate),
          category: 'Processing Labour',
          amount: totalProcessingCost,
          description: `Processing [${data.processingStage}] - Batch ${batch.batchNumber} (${quantity} ${batch.quantityUnit})`,
          relatedBatchNumber: batch.batchNumber,
          isAutoGenerated: true,
          sourceModule: 'PROCESSING',
          sourceReferenceId: record.id,
        },
      });

      return record;
    }

    const store = dbManager.getRawStore();
    const batch = store.batches.find((b) => b.id === data.batchId);
    if (!batch) throw new Error('Batch not found');

    const prId = dbManager.generateId();
    const newRecord = {
      id: prId,
      batchId: data.batchId,
      batchNumber: batch.batchNumber,
      processingStage: data.processingStage,
      processingDate: data.processingDate,
      quantity,
      maleWorkers,
      femaleWorkers,
      labourRate,
      totalLabourCost,
      otherExpenses,
      notes: data.notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.processingRecords.push(newRecord);

    if (data.updateBatchStatus !== false) {
      const prevStatus = batch.processingStatus;
      batch.processingStatus = data.processingStage;
      batch.updatedAt = new Date().toISOString();

      store.batchEvents.push({
        id: dbManager.generateId(),
        batchId: data.batchId,
        eventType: 'PROCESSING',
        fromStatus: prevStatus,
        toStatus: data.processingStage,
        quantityChanged: 0,
        description: `Processed ${quantity} ${batch.quantityUnit} in stage ${data.processingStage}`,
        recordedBy: 'Admin',
        createdAt: new Date().toISOString(),
      });
    }

    store.expenses.push({
      id: dbManager.generateId(),
      expenseNumber: `EXP-PRC-${prId.slice(-6).toUpperCase()}`,
      expenseDate: data.processingDate,
      category: 'Processing Labour',
      amount: totalProcessingCost,
      description: `Processing [${data.processingStage}] - Batch ${batch.batchNumber} (${quantity} ${batch.quantityUnit})`,
      relatedBatchNumber: batch.batchNumber,
      paymentMethod: 'CASH',
      isAutoGenerated: true,
      sourceModule: 'PROCESSING',
      sourceReferenceId: prId,
      notes: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    dbManager.persist();
    return newRecord;
  }

  async getStageExpensesSummary(batchId?: string) {
    const cleanBatchId = batchId?.trim() || undefined;
    const records = await this.getAll(cleanBatchId ? { batchId: cleanBatchId } : undefined);
    const stageSummary: Record<
      string,
      { totalQuantity: number; totalCost: number; recordCount: number }
    > = {};

    for (const r of records) {
      if (!stageSummary[r.processingStage]) {
        stageSummary[r.processingStage] = { totalQuantity: 0, totalCost: 0, recordCount: 0 };
      }
      stageSummary[r.processingStage].totalQuantity += Number(r.quantity) || 0;
      stageSummary[r.processingStage].totalCost +=
        (Number(r.totalLabourCost) || 0) + (Number(r.otherExpenses) || 0);
      stageSummary[r.processingStage].recordCount += 1;
    }

    return stageSummary;
  }

  // =========================================================================
  // STAGE-WISE WORKER SALARY PROCESSING (Batch-free, synced with WorkerWorkLog)
  // =========================================================================
  async getStageWorkersOverview(query?: {
    stage?: string;
    workerId?: string;
    workerType?: string;
    status?: string;
    batchId?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
  }) {
    let rawLogs: any[] = [];
    if (dbManager.isUsingPrisma()) {
      rawLogs = await prisma.workerWorkLog.findMany({
        include: {
          worker: true,
          weeklySalary: true,
        },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      });
    } else {
      const store = dbManager.getRawStore();
      rawLogs = [...(store.workerWorkLogs || [])]
        .map((l) => ({
          ...l,
          worker: store.workers.find((w) => w.id === l.workerId) || null,
          weeklySalary: l.salaryId
            ? store.weeklySalaries.find((s) => s.id === l.salaryId) || null
            : null,
        }))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }

    // Map every WorkerWorkLog matching one of the 6 Processing Stages
    const mapped = rawLogs
      .map((l) => {
        const canonicalStage = resolveCanonicalProcessingStage(l.workType);
        if (!canonicalStage) return null;
        const isSettled = Boolean(l.isLocked || l.salaryId);
        const dateYmd = new Date(l.date).toISOString().split('T')[0];
        return {
          id: l.id,
          date: l.date,
          dateYmd,
          stage: canonicalStage,
          rawWorkType: l.workType,
          workerId: l.workerId,
          workerName: l.worker?.name || l.workerName,
          workerType: l.worker?.workerType || 'OTHER',
          wageCalculationType: l.worker?.wageCalculationType || 'DAILY_WAGE',
          unitsCount: Number(l.unitsCount) || 0,
          rateApplied: Number(l.rateApplied) || 0,
          totalEarnings: Number(l.totalEarnings) || 0,
          isSettled,
          batchId: l.batchId || null,
          batchNumber: l.batchNumber || null,
          salaryId: l.salaryId || null,
          salaryNumber: l.salaryNumber || l.weeklySalary?.salaryNumber || null,
          notes: l.notes || '',
          createdAt: l.createdAt,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    // Apply shared non-stage filters (date, worker, category, status, batch, search)
    let scoped = mapped;
    if (query?.batchId) {
      scoped = scoped.filter((e) => e.batchId === query.batchId);
    }
    if (query?.workerId) {
      scoped = scoped.filter((e) => e.workerId === query.workerId);
    }
    if (query?.workerType) {
      scoped = scoped.filter((e) => e.workerType === query.workerType);
    }
    if (query?.status === 'SETTLED') {
      scoped = scoped.filter((e) => e.isSettled);
    } else if (query?.status === 'UNSETTLED') {
      scoped = scoped.filter((e) => !e.isSettled);
    }
    if (query?.startDate) {
      scoped = scoped.filter((e) => e.dateYmd >= query.startDate!);
    }
    if (query?.endDate) {
      scoped = scoped.filter((e) => e.dateYmd <= query.endDate!);
    }
    if (query?.search) {
      const q = query.search.toLowerCase();
      scoped = scoped.filter(
        (e) =>
          e.workerName.toLowerCase().includes(q) ||
          e.stage.toLowerCase().includes(q) ||
          e.rawWorkType.toLowerCase().includes(q) ||
          (e.salaryNumber && e.salaryNumber.toLowerCase().includes(q)) ||
          (e.batchNumber && e.batchNumber.toLowerCase().includes(q)) ||
          (e.notes && e.notes.toLowerCase().includes(q))
      );
    }

    // Build 1-6 ordered stage cards from scoped entries (so all 6 cards remain visible when clicking one stage)
    const stageCards = PROCESSING_SALARY_STAGES.map((stageName, index) => {
      const items = scoped.filter((e) => e.stage === stageName);
      const totalSalary = items.reduce((s, e) => s + e.totalEarnings, 0);
      const settledSalary = items
        .filter((e) => e.isSettled)
        .reduce((s, e) => s + e.totalEarnings, 0);
      const pendingSalary = Math.max(0, totalSalary - settledSalary);
      const maleSalary = items
        .filter((e) => e.workerType === 'MALE')
        .reduce((s, e) => s + e.totalEarnings, 0);
      const femaleSalary = items
        .filter((e) => e.workerType === 'FEMALE')
        .reduce((s, e) => s + e.totalEarnings, 0);
      const totalUnits = items.reduce((s, e) => s + e.unitsCount, 0);
      const workerCount = new Set(items.map((e) => e.workerId)).size;

      return {
        order: index + 1,
        stage: stageName,
        totalSalary,
        settledSalary,
        pendingSalary,
        maleSalary,
        femaleSalary,
        totalUnits,
        workerCount,
        entryCount: items.length,
      };
    });

    const filteredEntries = query?.stage
      ? scoped.filter((e) => e.stage === query.stage)
      : scoped;

    const totalWorkerSalary = filteredEntries.reduce((s, e) => s + e.totalEarnings, 0);
    const settledWorkerSalary = filteredEntries
      .filter((e) => e.isSettled)
      .reduce((s, e) => s + e.totalEarnings, 0);
    const pendingWorkerSalary = Math.max(0, totalWorkerSalary - settledWorkerSalary);
    const totalUnits = filteredEntries.reduce((s, e) => s + e.unitsCount, 0);
    const uniqueWorkersCount = new Set(filteredEntries.map((e) => e.workerId)).size;

    return {
      stages: PROCESSING_SALARY_STAGES,
      stageCards,
      totals: {
        totalWorkerSalary,
        settledWorkerSalary,
        pendingWorkerSalary,
        totalUnits,
        totalEntries: filteredEntries.length,
        uniqueWorkersCount,
      },
      entries: filteredEntries,
    };
  }

  async createStageWorkerLog(data: StageWorkerLogInput) {
    const stageName = resolveCanonicalProcessingStage(data.processingStage) || data.processingStage.trim();
    const unitsCount = Number(data.unitsCount);
    if (isNaN(unitsCount) || unitsCount <= 0) {
      throw new Error('Quantity / Units must be greater than zero.');
    }

    if (data.rateApplied !== undefined && Number(data.rateApplied) < 0) {
      throw new Error('Rate cannot be negative.');
    }
    if (data.totalSalary !== undefined && Number(data.totalSalary) < 0) {
      throw new Error('Worker salary amount cannot be negative.');
    }

    // Store directly as WorkerWorkLog linked to optional Shared Batch ID so Workforce, Inventory & Weekly Salary sync automatically
    return workerService.logWork({
      workerId: data.workerId,
      date: data.processingDate,
      workType: stageName,
      unitsCount,
      rateApplied: data.rateApplied,
      totalEarnings: data.totalSalary,
      batchId: data.batchId,
      notes: data.notes,
    });
  }

  async updateStageWorkerLog(id: string, data: UpdateStageWorkerLogInput) {
    if (dbManager.isUsingPrisma()) {
      const existing = await prisma.workerWorkLog.findUnique({ where: { id } });
      if (!existing) throw new Error('Processing worker salary record not found.');
      if (existing.isLocked || existing.salaryId) {
        throw new Error(
          `This entry is already settled in salary slip ${existing.salaryNumber || ''} and cannot be edited.`
        );
      }

      let batchFields: { batchId?: string | null; batchNumber?: string | null } = {};
      if (data.batchId !== undefined) {
        const cleanBatchId = data.batchId.trim();
        if (cleanBatchId) {
          const batch = await prisma.batch.findUnique({ where: { id: cleanBatchId } });
          if (!batch) throw new Error('Selected Shared Batch not found.');
          if (batch.isCompleted) {
            throw new Error(`Batch ${batch.batchNumber} is completed and cannot be modified.`);
          }
          batchFields = { batchId: batch.id, batchNumber: batch.batchNumber };
        } else {
          batchFields = { batchId: null, batchNumber: null };
        }
      }

      const nextUnits =
        data.unitsCount !== undefined ? Number(data.unitsCount) : Number(existing.unitsCount);
      const nextRate =
        data.rateApplied !== undefined ? Number(data.rateApplied) : Number(existing.rateApplied);
      const nextEarnings =
        data.totalSalary !== undefined
          ? Number(data.totalSalary)
          : data.unitsCount !== undefined || data.rateApplied !== undefined
          ? nextUnits * nextRate
          : Number(existing.totalEarnings);
      const nextStage = data.processingStage
        ? resolveCanonicalProcessingStage(data.processingStage) || data.processingStage.trim()
        : existing.workType;

      return prisma.workerWorkLog.update({
        where: { id },
        data: {
          workType: nextStage,
          ...(data.processingDate ? { date: new Date(data.processingDate) } : {}),
          unitsCount: nextUnits,
          rateApplied: nextRate,
          totalEarnings: nextEarnings,
          ...batchFields,
          ...(data.notes !== undefined ? { notes: data.notes.trim() || null } : {}),
        },
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.workerWorkLogs.findIndex((l) => l.id === id);
    if (idx === -1) throw new Error('Processing worker salary record not found.');
    const existing = store.workerWorkLogs[idx];
    if (existing.isLocked || existing.salaryId) {
      throw new Error(
        `This entry is already settled in salary slip ${existing.salaryNumber || ''} and cannot be edited.`
      );
    }

    let batchFields: { batchId?: string | null; batchNumber?: string | null } = {};
    if (data.batchId !== undefined) {
      const cleanBatchId = data.batchId.trim();
      if (cleanBatchId) {
        const batch = store.batches.find((b) => b.id === cleanBatchId);
        if (!batch) throw new Error('Selected Shared Batch not found.');
        if (batch.isCompleted) {
          throw new Error(`Batch ${batch.batchNumber} is completed and cannot be modified.`);
        }
        batchFields = { batchId: batch.id, batchNumber: batch.batchNumber };
      } else {
        batchFields = { batchId: null, batchNumber: null };
      }
    }

    const nextUnits =
      data.unitsCount !== undefined ? Number(data.unitsCount) : Number(existing.unitsCount);
    const nextRate =
      data.rateApplied !== undefined ? Number(data.rateApplied) : Number(existing.rateApplied);
    const nextEarnings =
      data.totalSalary !== undefined
        ? Number(data.totalSalary)
        : data.unitsCount !== undefined || data.rateApplied !== undefined
        ? nextUnits * nextRate
        : Number(existing.totalEarnings);
    const nextStage = data.processingStage
      ? resolveCanonicalProcessingStage(data.processingStage) || data.processingStage.trim()
      : existing.workType;

    store.workerWorkLogs[idx] = {
      ...existing,
      workType: nextStage,
      ...(data.processingDate ? { date: data.processingDate } : {}),
      unitsCount: nextUnits,
      rateApplied: nextRate,
      totalEarnings: nextEarnings,
      ...batchFields,
      ...(data.notes !== undefined ? { notes: data.notes.trim() } : {}),
      updatedAt: new Date().toISOString(),
    };
    dbManager.persist();
    return store.workerWorkLogs[idx];
  }

  async deleteStageWorkerLog(id: string) {
    if (dbManager.isUsingPrisma()) {
      const existing = await prisma.workerWorkLog.findUnique({ where: { id } });
      if (!existing) throw new Error('Processing worker salary record not found.');
      if (existing.isLocked || existing.salaryId) {
        throw new Error(
          `This entry is already settled in salary slip ${existing.salaryNumber || ''} and cannot be deleted.`
        );
      }
      return prisma.workerWorkLog.delete({ where: { id } });
    }

    const store = dbManager.getRawStore();
    const idx = store.workerWorkLogs.findIndex((l) => l.id === id);
    if (idx === -1) throw new Error('Processing worker salary record not found.');
    const existing = store.workerWorkLogs[idx];
    if (existing.isLocked || existing.salaryId) {
      throw new Error(
        `This entry is already settled in salary slip ${existing.salaryNumber || ''} and cannot be deleted.`
      );
    }
    const deleted = store.workerWorkLogs.splice(idx, 1)[0];
    dbManager.persist();
    return deleted;
  }
}

export const processingService = new ProcessingService();
