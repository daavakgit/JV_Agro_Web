import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import { BatchConflictError, inventoryService } from './inventory.service.js';

function nextPrefixedCode(prefix: string, existingCodes: string[]): string {
  let maxSeq = 0;
  const regex = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)$`);
  for (const code of existingCodes) {
    const match = regex.exec(code);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function formatSharedFarmerSummary(names: string[]): string {
  const unique = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean)));
  if (unique.length === 0) return 'Mixed Farmers';
  if (unique.length === 1) return unique[0];
  if (unique.length <= 3) return `${unique.length} Farmers (${unique.join(', ')})`;
  return `${unique.length} Farmers (${unique.slice(0, 2).join(', ')} +${unique.length - 2})`;
}

export const DEFAULT_CLOTH_WEIGHT_PER_MUTTAI = 2;

export type MuttaiType = 'RAASI' | 'KURUSU';

export type MuttaiWeightInput =
  | number
  | { muttaiNo?: number; muttaiType?: MuttaiType | string; grossWeightKg?: number; weightKg?: number };

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

function normalizeMuttaiType(raw?: string): MuttaiType {
  return String(raw || '').trim().toUpperCase() === 'KURUSU' ? 'KURUSU' : 'RAASI';
}

function normalizeClothWeightPerMuttai(rawCloth?: number): number {
  const cloth =
    rawCloth === undefined || rawCloth === null
      ? DEFAULT_CLOTH_WEIGHT_PER_MUTTAI
      : Number(rawCloth);
  if (!Number.isFinite(cloth) || cloth < 0) {
    throw new Error('Cloth weight per muttai must be 0 or greater.');
  }
  return round2(cloth);
}

function normalizeMuttaiWeights(
  rawEntries: MuttaiWeightInput[],
  rawClothWeightPerMuttai?: number
): {
  items: {
    muttaiNo: number;
    muttaiType: MuttaiType;
    weightKg: number;
    grossWeightKg: number;
    clothWeightKg: number;
    netWeightKg: number;
  }[];
  muttaiCount: number;
  grossWeight: number;
  clothWeightPerMuttai: number;
  totalClothDeduction: number;
  totalNetQuantity: number;
  raasiMuttaiCount: number;
  raasiNetWeightKg: number;
  kurusuMuttaiCount: number;
  kurusuNetWeightKg: number;
} {
  if (!Array.isArray(rawEntries) || rawEntries.length === 0) {
    throw new Error('At least one muttai weight entry is required.');
  }

  const clothWeightPerMuttai = normalizeClothWeightPerMuttai(rawClothWeightPerMuttai);

  const items = rawEntries.map((entry, index) => {
    const rawGross =
      typeof entry === 'number'
        ? entry
        : entry?.grossWeightKg ?? entry?.weightKg;
    const muttaiType: MuttaiType =
      typeof entry === 'number' ? 'RAASI' : normalizeMuttaiType(entry?.muttaiType);
    const gross = Number(rawGross);
    if (!Number.isFinite(gross) || gross <= 0) {
      throw new Error(`Muttai #${index + 1} gross weight must be greater than 0.`);
    }
    const grossWeightKg = round2(gross);
    const netWeightKg = round2(grossWeightKg - clothWeightPerMuttai);
    if (netWeightKg <= 0) {
      throw new Error(
        `Muttai #${index + 1} net weight (${netWeightKg} kg) must be greater than 0 after deducting ${clothWeightPerMuttai} kg cloth weight per muttai.`
      );
    }
    return {
      muttaiNo: index + 1,
      muttaiType,
      weightKg: netWeightKg,
      grossWeightKg,
      clothWeightKg: clothWeightPerMuttai,
      netWeightKg,
    };
  });

  const raasiItems = items.filter((item) => item.muttaiType === 'RAASI');
  const kurusuItems = items.filter((item) => item.muttaiType === 'KURUSU');
  const raasiMuttaiCount = raasiItems.length;
  const kurusuMuttaiCount = kurusuItems.length;
  const raasiNetWeightKg = round2(raasiItems.reduce((sum, item) => sum + item.netWeightKg, 0));
  const kurusuNetWeightKg = round2(kurusuItems.reduce((sum, item) => sum + item.netWeightKg, 0));

  const muttaiCount = raasiMuttaiCount + kurusuMuttaiCount;
  const grossWeight = round2(items.reduce((sum, item) => sum + item.grossWeightKg, 0));
  const totalClothDeduction = round2(muttaiCount * clothWeightPerMuttai);
  const totalNetQuantity = round2(raasiNetWeightKg + kurusuNetWeightKg);
  if (totalNetQuantity <= 0) {
    throw new Error('Net tobacco weight calculated from muttai entries must be greater than 0.');
  }

  return {
    items,
    muttaiCount,
    grossWeight,
    clothWeightPerMuttai,
    totalClothDeduction,
    totalNetQuantity,
    raasiMuttaiCount,
    raasiNetWeightKg,
    kurusuMuttaiCount,
    kurusuNetWeightKg,
  };
}

function computeGradePricing(params: {
  tobaccoQuantity: number;
  raasiNetWeightKg: number;
  kurusuNetWeightKg: number;
  raasiRateInput?: number;
  kurusuRateInput?: number;
  fallbackRateInput?: number;
}) {
  const fallbackRate = round2(Math.max(0, Number(params.fallbackRateInput || 0)));
  const raasiRatePerUnit = round2(
    Math.max(
      0,
      params.raasiRateInput !== undefined ? Number(params.raasiRateInput) : fallbackRate
    )
  );
  const kurusuRatePerUnit = round2(
    Math.max(
      0,
      params.kurusuRateInput !== undefined ? Number(params.kurusuRateInput) : fallbackRate
    )
  );

  if (params.raasiNetWeightKg > 0 && raasiRatePerUnit <= 0) {
    throw new Error('Raasi rate per unit must be greater than zero.');
  }
  if (params.kurusuNetWeightKg > 0 && kurusuRatePerUnit <= 0) {
    throw new Error('Kurusu rate per unit must be greater than zero.');
  }
  if (raasiRatePerUnit <= 0 && kurusuRatePerUnit <= 0 && fallbackRate <= 0) {
    throw new Error('Rate per unit must be greater than zero.');
  }

  const raasiAmount = round2(params.raasiNetWeightKg * raasiRatePerUnit);
  const kurusuAmount = round2(params.kurusuNetWeightKg * kurusuRatePerUnit);
  const purchaseAmount = round2(raasiAmount + kurusuAmount);
  const effectiveRatePerUnit =
    params.tobaccoQuantity > 0
      ? round2(purchaseAmount / params.tobaccoQuantity)
      : round2(raasiRatePerUnit || kurusuRatePerUnit || fallbackRate);

  return {
    raasiRatePerUnit,
    kurusuRatePerUnit,
    raasiAmount,
    kurusuAmount,
    purchaseAmount,
    ratePerUnit: effectiveRatePerUnit,
  };
}

export class PurchaseService {
  async getAll(query?: {
    batchId?: string;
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
      if (query?.batchId) {
        andClauses.push({
          OR: [
            { batchId: query.batchId },
            { batches: { some: { id: query.batchId } } },
          ],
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
          batch: true,
          muttaiItems: {
            orderBy: { muttaiNo: 'asc' },
          },
          batches: {
            include: {
              _count: {
                select: {
                  processingBatchItems: true,
                  processingRecords: true,
                  workLogs: true,
                  sales: true,
                },
              },
            },
          },
        },
        orderBy: { purchaseDate: 'desc' },
      });

      const sharedBatchIds = Array.from(
        new Set(list.map((p: any) => p.batchId).filter((id: any): id is string => Boolean(id)))
      );
      const sharedBatchDepsMap = new Map<string, { hasProcessingRecords: boolean; hasSales: boolean }>();
      await Promise.all(
        sharedBatchIds.map(async (bId) => {
          const deps = await inventoryService.getBatchDependencySummary(bId);
          sharedBatchDepsMap.set(bId, {
            hasProcessingRecords: deps.hasProcessingRecords,
            hasSales: deps.hasSales,
          });
        })
      );

      return list.map((p: any) => {
        const sharedDeps = p.batchId ? sharedBatchDepsMap.get(p.batchId) : null;
        const legacyProcessing = (p.batches || []).some(
          (b: any) =>
            (b._count?.processingBatchItems || 0) +
              (b._count?.processingRecords || 0) +
              (b._count?.workLogs || 0) >
            0
        );
        const legacySales = (p.batches || []).some((b: any) => (b._count?.sales || 0) > 0);
        return {
          ...p,
          batchNumber: p.batchNumber || p.batch?.batchNumber || p.batches?.[0]?.batchNumber || null,
          hasProcessingRecords: Boolean(sharedDeps?.hasProcessingRecords || legacyProcessing),
          hasSales: Boolean(sharedDeps?.hasSales || legacySales),
        };
      });
    }

    const store = dbManager.getRawStore();
    let list = [...store.purchases];

    if (!showArchived) {
      list = list.filter((p) => !p.isArchived);
    }
    if (query?.batchId) {
      list = list.filter(
        (p) =>
          p.batchId === query.batchId ||
          store.batches.some((b) => b.id === query.batchId && b.purchaseId === p.id)
      );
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
        const batches = store.batches.filter((b) => b.purchaseId === p.id || b.id === p.batchId);
        const batch = p.batchId ? store.batches.find((b) => b.id === p.batchId) || null : null;
        const muttaiItems = (store.purchaseMuttaiItems || [])
          .filter((m) => m.purchaseId === p.id)
          .sort((a, b) => a.muttaiNo - b.muttaiNo);
        const hasProcessingRecords = batches.some(
          (b) =>
            (store.processingBatchItems || []).some((i) => i.sourceBatchId === b.id) ||
            (store.processingRecords || []).some((r) => r.batchId === b.id) ||
            (store.workerWorkLogs || []).some((w) => w.batchId === b.id)
        );
        const hasSales = batches.some((b) =>
          (store.sales || []).some((s) => s.batchId === b.id)
        );
        return {
          ...p,
          batch,
          batchNumber: p.batchNumber || batch?.batchNumber || batches[0]?.batchNumber || null,
          muttaiItems,
          batches,
          hasProcessingRecords,
          hasSales,
        };
      })
      .sort(
        (a, b) => new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime()
      );
  }

  async getById(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.purchase.findUnique({
        where: { id },
        include: {
          farmer: true,
          batch: true,
          muttaiItems: { orderBy: { muttaiNo: 'asc' } },
          batches: true,
        },
      });
    }

    const store = dbManager.getRawStore();
    const purchase = store.purchases.find((p) => p.id === id);
    if (!purchase) return null;

    const farmer = store.farmers.find((f) => f.id === purchase.farmerId);
    const batch = purchase.batchId
      ? store.batches.find((b) => b.id === purchase.batchId) || null
      : null;
    const batches = store.batches.filter(
      (b) => b.purchaseId === id || b.id === purchase.batchId
    );
    const muttaiItems = (store.purchaseMuttaiItems || [])
      .filter((m) => m.purchaseId === id)
      .sort((a, b) => a.muttaiNo - b.muttaiNo);

    return { ...purchase, farmer, batch, muttaiItems, batches };
  }

  async create(data: {
    farmerId: string;
    batchId?: string;
    purchaseDate: string;
    muttaiWeights?: MuttaiWeightInput[];
    clothWeightPerMuttai?: number;
    tobaccoQuantity?: number;
    quantityUnit?: string;
    ratePerUnit?: number;
    raasiRatePerUnit?: number;
    kurusuRatePerUnit?: number;
    transportCost?: number;
    truckRent?: number;
    labourCost?: number;
    otherExpenses?: number;
    amountPaid?: number;
    paymentStatus?: string;
    warehouseLocation?: string;
    notes?: string;
  }) {
    // Independently validate & compute muttai tare deductions + net weights on backend (never trust client-sent totals)
    const fallbackQty = Number(data.tobaccoQuantity);
    const normalizedMuttai =
      data.muttaiWeights !== undefined
        ? normalizeMuttaiWeights(data.muttaiWeights, data.clothWeightPerMuttai)
        : Number.isFinite(fallbackQty) && fallbackQty > 0
        ? {
            items: [
              {
                muttaiNo: 1,
                muttaiType: 'RAASI' as MuttaiType,
                weightKg: round2(fallbackQty),
                grossWeightKg: round2(fallbackQty),
                clothWeightKg: 0,
                netWeightKg: round2(fallbackQty),
              },
            ],
            muttaiCount: 1,
            grossWeight: round2(fallbackQty),
            clothWeightPerMuttai: 0,
            totalClothDeduction: 0,
            totalNetQuantity: round2(fallbackQty),
            raasiMuttaiCount: 1,
            raasiNetWeightKg: round2(fallbackQty),
            kurusuMuttaiCount: 0,
            kurusuNetWeightKg: 0,
          }
        : (() => {
            throw new Error('At least one muttai weight entry is required.');
          })();
    const tobaccoQuantity = normalizedMuttai.totalNetQuantity;
    const muttaiCount = normalizedMuttai.muttaiCount;
    const grossWeight = normalizedMuttai.grossWeight;
    const clothWeightPerMuttai = normalizedMuttai.clothWeightPerMuttai;
    const totalClothDeduction = normalizedMuttai.totalClothDeduction;
    const raasiMuttaiCount = normalizedMuttai.raasiMuttaiCount;
    const raasiNetWeightKg = normalizedMuttai.raasiNetWeightKg;
    const kurusuMuttaiCount = normalizedMuttai.kurusuMuttaiCount;
    const kurusuNetWeightKg = normalizedMuttai.kurusuNetWeightKg;

    const pricing = computeGradePricing({
      tobaccoQuantity,
      raasiNetWeightKg,
      kurusuNetWeightKg,
      raasiRateInput: data.raasiRatePerUnit,
      kurusuRateInput: data.kurusuRatePerUnit,
      fallbackRateInput: data.ratePerUnit,
    });
    const {
      raasiRatePerUnit,
      kurusuRatePerUnit,
      raasiAmount,
      kurusuAmount,
      purchaseAmount,
      ratePerUnit,
    } = pricing;

    const transportCost = round2(Math.max(0, Number(data.transportCost || 0)));
    const truckRent = round2(Math.max(0, Number(data.truckRent || 0)));
    const labourCost = round2(Math.max(0, Number(data.labourCost || 0)));
    const otherExpenses = round2(Math.max(0, Number(data.otherExpenses || 0)));
    const amountPaid = round2(Math.max(0, Number(data.amountPaid || 0)));

    const totalPurchaseCost = round2(
      purchaseAmount + transportCost + truckRent + labourCost + otherExpenses
    );
    // Remaining farmer payment is based strictly on leaf purchaseAmount (excludes truck rent, labour, and other expenses)
    const remainingPayment = Math.max(0, round2(purchaseAmount - amountPaid));

    let paymentStatus = data.paymentStatus;
    if (!paymentStatus) {
      if (amountPaid >= purchaseAmount) paymentStatus = 'PAID';
      else if (amountPaid > 0) paymentStatus = 'PARTIAL';
      else paymentStatus = 'PENDING';
    }

    const quantityUnit = data.quantityUnit || 'Kg';
    const targetBatchId = data.batchId?.trim() || '';
    const year = new Date().getFullYear();
    const purPrefix = `PUR-${year}-`;
    const batPrefix = `BAT-${year}-`;

    let purchaseNumber: string;
    let newBatchNumber: string;
    if (dbManager.isUsingPrisma()) {
      const [existingPurchases, existingBatches] = await Promise.all([
        prisma.purchase.findMany({
          where: { purchaseNumber: { startsWith: purPrefix } },
          select: { purchaseNumber: true },
        }),
        prisma.batch.findMany({
          where: { batchNumber: { startsWith: batPrefix } },
          select: { batchNumber: true },
        }),
      ]);
      purchaseNumber = nextPrefixedCode(
        purPrefix,
        existingPurchases.map((p) => p.purchaseNumber)
      );
      newBatchNumber = nextPrefixedCode(
        batPrefix,
        existingBatches.map((b) => b.batchNumber)
      );
    } else {
      const store = dbManager.getRawStore();
      purchaseNumber = nextPrefixedCode(
        purPrefix,
        store.purchases.map((p) => p.purchaseNumber || '')
      );
      newBatchNumber = nextPrefixedCode(
        batPrefix,
        store.batches.map((b) => b.batchNumber || '')
      );
    }

    if (dbManager.isUsingPrisma()) {
      const farmer = await prisma.farmer.findUnique({ where: { id: data.farmerId } });
      if (!farmer) throw new Error('Farmer not found');

      return prisma.$transaction(async (tx) => {
        let resolvedBatch: any = null;
        if (targetBatchId) {
          resolvedBatch = await tx.batch.findUnique({
            where: { id: targetBatchId },
            include: { purchases: { select: { farmerName: true } } },
          });
          if (!resolvedBatch) throw new Error('Selected Shared Batch was not found.');
          if (resolvedBatch.isArchived) {
            throw new Error(`Batch ${resolvedBatch.batchNumber} is archived and cannot accept purchases.`);
          }
          if (resolvedBatch.isCompleted) {
            throw new Error(`Batch ${resolvedBatch.batchNumber} is already completed and closed for new purchases.`);
          }

          const isFreshEmptyBatch =
            Number(resolvedBatch.initialQuantity || 0) === 0 &&
            (resolvedBatch.purchases || []).length === 0;
          const allFarmerNames = isFreshEmptyBatch
            ? [farmer.name]
            : [
                resolvedBatch.farmerName,
                ...(resolvedBatch.purchases || []).map((p: any) => p.farmerName),
                farmer.name,
              ];
          resolvedBatch = await tx.batch.update({
            where: { id: resolvedBatch.id },
            data: {
              farmerName: formatSharedFarmerSummary(allFarmerNames),
              ...(resolvedBatch.processingStatus === 'Batch Created'
                ? { processingStatus: 'Stored in Warehouse' }
                : {}),
              initialQuantity: round2((Number(resolvedBatch.initialQuantity) || 0) + tobaccoQuantity),
              currentQuantity: round2((Number(resolvedBatch.currentQuantity) || 0) + tobaccoQuantity),
            },
          });
        } else {
          resolvedBatch = await tx.batch.create({
            data: {
              batchNumber: newBatchNumber,
              farmerName: farmer.name,
              purchaseDate: new Date(data.purchaseDate),
              initialQuantity: tobaccoQuantity,
              currentQuantity: tobaccoQuantity,
              quantityUnit,
              processingStatus: 'Stored in Warehouse',
              warehouseLocation: data.warehouseLocation || 'Warehouse-A',
              isCompleted: false,
              notes: data.notes || `Shared batch opened with purchase ${purchaseNumber}`,
            },
          });
        }

        const purchase = await tx.purchase.create({
          data: {
            purchaseNumber,
            farmerId: data.farmerId,
            farmerName: farmer.name,
            batchId: resolvedBatch.id,
            batchNumber: resolvedBatch.batchNumber,
            purchaseDate: new Date(data.purchaseDate),
            tobaccoQuantity,
            muttaiCount,
            grossWeight,
            clothWeightPerMuttai,
            totalClothDeduction,
            raasiMuttaiCount,
            raasiNetWeightKg,
            raasiRatePerUnit,
            raasiAmount,
            kurusuMuttaiCount,
            kurusuNetWeightKg,
            kurusuRatePerUnit,
            kurusuAmount,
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

        await tx.purchaseMuttaiItem.createMany({
          data: normalizedMuttai.items.map((item) => ({
            purchaseId: purchase.id,
            muttaiNo: item.muttaiNo,
            muttaiType: item.muttaiType,
            weightKg: item.weightKg,
            grossWeightKg: item.grossWeightKg,
            clothWeightKg: item.clothWeightKg,
            netWeightKg: item.netWeightKg,
          })),
        });

        await tx.batchEvent.create({
          data: {
            batchId: resolvedBatch.id,
            eventType: 'PURCHASE_RECEIPT',
            toStatus: resolvedBatch.processingStatus,
            quantityChanged: tobaccoQuantity,
            description: `${targetBatchId ? 'Attached purchase' : 'Initial stock'} ${purchaseNumber}: +${tobaccoQuantity} ${quantityUnit} (${muttaiCount} muttai) from farmer ${farmer.name}`,
          },
        });

        await tx.expense.create({
          data: {
            expenseNumber: `EXP-PUR-${purchase.purchaseNumber}`,
            expenseDate: new Date(data.purchaseDate),
            category: 'Farmer Purchases',
            amount: totalPurchaseCost,
            description: `Tobacco Purchase ${purchaseNumber} (${resolvedBatch.batchNumber}) - ${tobaccoQuantity} ${quantityUnit} from ${farmer.name}`,
            batchId: resolvedBatch.id,
            relatedBatchNumber: resolvedBatch.batchNumber,
            isAutoGenerated: true,
            sourceModule: 'PURCHASES',
            sourceReferenceId: purchase.id,
          },
        });

        return tx.purchase.findUniqueOrThrow({
          where: { id: purchase.id },
          include: {
            farmer: true,
            batch: true,
            muttaiItems: { orderBy: { muttaiNo: 'asc' } },
            batches: true,
          },
        });
      });
    }

    const store = dbManager.getRawStore();
    const farmer = store.farmers.find((f) => f.id === data.farmerId);
    if (!farmer) throw new Error('Farmer not found');

    const purchaseId = dbManager.generateId();
    const nowIso = new Date().toISOString();

    let resolvedBatch: any;
    if (targetBatchId) {
      const bIdx = store.batches.findIndex((b) => b.id === targetBatchId);
      if (bIdx === -1) throw new Error('Selected Shared Batch was not found.');
      resolvedBatch = store.batches[bIdx];
      if (resolvedBatch.isArchived) {
        throw new Error(`Batch ${resolvedBatch.batchNumber} is archived and cannot accept purchases.`);
      }
      if (resolvedBatch.isCompleted) {
        throw new Error(`Batch ${resolvedBatch.batchNumber} is already completed and closed for new purchases.`);
      }
      const existingNames = store.purchases
        .filter((p) => p.batchId === resolvedBatch.id)
        .map((p) => p.farmerName);
      const isFreshEmpty =
        Number(resolvedBatch.initialQuantity || 0) === 0 && existingNames.length === 0;
      resolvedBatch.farmerName = formatSharedFarmerSummary(
        isFreshEmpty
          ? [farmer.name]
          : [resolvedBatch.farmerName, ...existingNames, farmer.name]
      );
      if (resolvedBatch.processingStatus === 'Batch Created') {
        resolvedBatch.processingStatus = 'Stored in Warehouse';
      }
      resolvedBatch.initialQuantity = round2((Number(resolvedBatch.initialQuantity) || 0) + tobaccoQuantity);
      resolvedBatch.currentQuantity = round2((Number(resolvedBatch.currentQuantity) || 0) + tobaccoQuantity);
      resolvedBatch.updatedAt = nowIso;
    } else {
      const batchId = dbManager.generateId();
      resolvedBatch = {
        id: batchId,
        batchNumber: newBatchNumber,
        purchaseId: null,
        farmerName: farmer.name,
        purchaseDate: data.purchaseDate,
        initialQuantity: tobaccoQuantity,
        currentQuantity: tobaccoQuantity,
        quantityUnit,
        processingStatus: 'Stored in Warehouse',
        warehouseLocation: data.warehouseLocation || 'Warehouse-A',
        isCompleted: false,
        notes: data.notes || `Shared batch opened with purchase ${purchaseNumber}`,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      store.batches.push(resolvedBatch);
    }

    const newPurchase = {
      id: purchaseId,
      purchaseNumber,
      farmerId: data.farmerId,
      farmerName: farmer.name,
      batchId: resolvedBatch.id,
      batchNumber: resolvedBatch.batchNumber,
      purchaseDate: data.purchaseDate,
      tobaccoQuantity,
      muttaiCount,
      grossWeight,
      clothWeightPerMuttai,
      totalClothDeduction,
      raasiMuttaiCount,
      raasiNetWeightKg,
      raasiRatePerUnit,
      raasiAmount,
      kurusuMuttaiCount,
      kurusuNetWeightKg,
      kurusuRatePerUnit,
      kurusuAmount,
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
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.purchases.push(newPurchase);

    const createdMuttaiItems = normalizedMuttai.items.map((item) => {
      const row = {
        id: dbManager.generateId(),
        purchaseId,
        muttaiNo: item.muttaiNo,
        muttaiType: item.muttaiType,
        weightKg: item.weightKg,
        grossWeightKg: item.grossWeightKg,
        clothWeightKg: item.clothWeightKg,
        netWeightKg: item.netWeightKg,
        createdAt: nowIso,
      };
      store.purchaseMuttaiItems.push(row);
      return row;
    });

    // Event
    store.batchEvents.push({
      id: dbManager.generateId(),
      batchId: resolvedBatch.id,
      eventType: 'PURCHASE_RECEIPT',
      toStatus: resolvedBatch.processingStatus,
      quantityChanged: tobaccoQuantity,
      description: `${targetBatchId ? 'Attached purchase' : 'Initial stock'} ${purchaseNumber}: +${tobaccoQuantity} ${quantityUnit} (${muttaiCount} muttai) from farmer ${farmer.name}`,
      recordedBy: 'System',
      createdAt: nowIso,
    });

    // Auto-log expense
    store.expenses.push({
      id: dbManager.generateId(),
      expenseNumber: `EXP-PUR-${purchaseNumber}`,
      expenseDate: data.purchaseDate,
      category: 'Farmer Purchases',
      amount: totalPurchaseCost,
      description: `Tobacco Purchase ${purchaseNumber} (${resolvedBatch.batchNumber}) - ${tobaccoQuantity} ${quantityUnit} from ${farmer.name}`,
      batchId: resolvedBatch.id,
      relatedBatchNumber: resolvedBatch.batchNumber,
      paymentMethod: 'CASH',
      isAutoGenerated: true,
      sourceModule: 'PURCHASES',
      sourceReferenceId: purchaseId,
      notes: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    dbManager.persist();
    return {
      ...newPurchase,
      farmer,
      batch: resolvedBatch,
      muttaiItems: createdMuttaiItems,
      batches: [resolvedBatch],
    };
  }

  async update(id: string, data: any) {
    if (dbManager.isUsingPrisma()) {
      return await prisma.$transaction(async (tx) => {
        const existing = await tx.purchase.findUnique({
          where: { id },
          include: { muttaiItems: { orderBy: { muttaiNo: 'asc' } } },
        });
        if (!existing) throw new Error('Purchase not found');

        const farmerId = data.farmerId ?? existing.farmerId;
        let farmerName = existing.farmerName;
        if (data.farmerId && data.farmerId !== existing.farmerId) {
          const farmer = await tx.farmer.findUnique({ where: { id: data.farmerId } });
          if (!farmer) throw new Error('Farmer not found');
          farmerName = farmer.name;
        }

        const resolvedClothInput =
          data.clothWeightPerMuttai !== undefined
            ? data.clothWeightPerMuttai
            : existing.clothWeightPerMuttai ?? DEFAULT_CLOTH_WEIGHT_PER_MUTTAI;

        let normalizedMuttai: ReturnType<typeof normalizeMuttaiWeights> | null = null;
        if (data.muttaiWeights !== undefined) {
          normalizedMuttai = normalizeMuttaiWeights(data.muttaiWeights, resolvedClothInput);
        } else if (
          data.clothWeightPerMuttai !== undefined &&
          Array.isArray(existing.muttaiItems) &&
          existing.muttaiItems.length > 0
        ) {
          normalizedMuttai = normalizeMuttaiWeights(
            existing.muttaiItems.map((m) => ({
              muttaiType: (m as any).muttaiType || 'RAASI',
              grossWeightKg: m.grossWeightKg > 0 ? m.grossWeightKg : m.weightKg,
            })),
            resolvedClothInput
          );
        }

        const muttaiCount = normalizedMuttai
          ? normalizedMuttai.muttaiCount
          : existing.muttaiCount ?? 0;
        const grossWeight = normalizedMuttai
          ? normalizedMuttai.grossWeight
          : existing.grossWeight ?? existing.tobaccoQuantity;
        const clothWeightPerMuttai = normalizedMuttai
          ? normalizedMuttai.clothWeightPerMuttai
          : existing.clothWeightPerMuttai ?? DEFAULT_CLOTH_WEIGHT_PER_MUTTAI;
        const totalClothDeduction = normalizedMuttai
          ? normalizedMuttai.totalClothDeduction
          : existing.totalClothDeduction ?? 0;
        const raasiMuttaiCount = normalizedMuttai
          ? normalizedMuttai.raasiMuttaiCount
          : (existing as any).raasiMuttaiCount ?? muttaiCount;
        const raasiNetWeightKg = normalizedMuttai
          ? normalizedMuttai.raasiNetWeightKg
          : (existing as any).raasiNetWeightKg ?? existing.tobaccoQuantity;
        const kurusuMuttaiCount = normalizedMuttai
          ? normalizedMuttai.kurusuMuttaiCount
          : (existing as any).kurusuMuttaiCount ?? 0;
        const kurusuNetWeightKg = normalizedMuttai
          ? normalizedMuttai.kurusuNetWeightKg
          : (existing as any).kurusuNetWeightKg ?? 0;
        const tobaccoQuantity = normalizedMuttai
          ? normalizedMuttai.totalNetQuantity
          : data.tobaccoQuantity !== undefined
          ? round2(Number(data.tobaccoQuantity))
          : existing.tobaccoQuantity;
        const fallbackRateInput =
          data.ratePerUnit !== undefined ? Number(data.ratePerUnit) : existing.ratePerUnit;
        const pricing = computeGradePricing({
          tobaccoQuantity,
          raasiNetWeightKg,
          kurusuNetWeightKg,
          raasiRateInput:
            data.raasiRatePerUnit !== undefined
              ? Number(data.raasiRatePerUnit)
              : data.ratePerUnit !== undefined
              ? Number(data.ratePerUnit)
              : (existing as any).raasiRatePerUnit > 0
              ? (existing as any).raasiRatePerUnit
              : existing.ratePerUnit,
          kurusuRateInput:
            data.kurusuRatePerUnit !== undefined
              ? Number(data.kurusuRatePerUnit)
              : data.ratePerUnit !== undefined
              ? Number(data.ratePerUnit)
              : (existing as any).kurusuRatePerUnit > 0
              ? (existing as any).kurusuRatePerUnit
              : existing.ratePerUnit,
          fallbackRateInput,
        });
        const {
          raasiRatePerUnit,
          kurusuRatePerUnit,
          raasiAmount,
          kurusuAmount,
          purchaseAmount,
          ratePerUnit,
        } = pricing;
        const quantityUnit = data.quantityUnit ?? existing.quantityUnit;
        const transportCost = round2(
          Math.max(
            0,
            data.transportCost !== undefined ? Number(data.transportCost) : existing.transportCost
          )
        );
        const truckRent = round2(
          Math.max(0, data.truckRent !== undefined ? Number(data.truckRent) : existing.truckRent)
        );
        const labourCost = round2(
          Math.max(0, data.labourCost !== undefined ? Number(data.labourCost) : existing.labourCost)
        );
        const otherExpenses = round2(
          Math.max(
            0,
            data.otherExpenses !== undefined ? Number(data.otherExpenses) : existing.otherExpenses
          )
        );
        const amountPaid = round2(
          Math.max(0, data.amountPaid !== undefined ? Number(data.amountPaid) : existing.amountPaid)
        );

        const totalPurchaseCost = round2(
          purchaseAmount + transportCost + truckRent + labourCost + otherExpenses
        );
        const remainingPayment = Math.max(0, round2(purchaseAmount - amountPaid));

        let paymentStatus = data.paymentStatus;
        if (
          !paymentStatus ||
          normalizedMuttai !== null ||
          data.tobaccoQuantity !== undefined ||
          data.ratePerUnit !== undefined ||
          data.raasiRatePerUnit !== undefined ||
          data.kurusuRatePerUnit !== undefined ||
          data.amountPaid !== undefined
        ) {
          if (amountPaid >= purchaseAmount) paymentStatus = 'PAID';
          else if (amountPaid > 0) paymentStatus = 'PARTIAL';
          else paymentStatus = 'PENDING';
        }

        const purchaseDate = data.purchaseDate ? new Date(data.purchaseDate) : existing.purchaseDate;

        // Sync linked source/shared batch if quantity/farmer/location/date changed
        const qtyDelta = round2(tobaccoQuantity - existing.tobaccoQuantity);
        const linkedLegacy = await tx.batch.findMany({ where: { purchaseId: id } });
        const sharedBatch = existing.batchId
          ? await tx.batch.findUnique({ where: { id: existing.batchId } })
          : null;
        const linkedBatches = Array.from(
          new Map(
            [...linkedLegacy, ...(sharedBatch ? [sharedBatch] : [])].map((b) => [b.id, b])
          ).values()
        );

        for (const batch of linkedBatches) {
          if (batch.isCompleted && (qtyDelta !== 0 || data.warehouseLocation !== undefined)) {
            throw new Error(
              `Batch ${batch.batchNumber} is completed and locked for quantity or warehouse changes.`
            );
          }
          const nextCurrentQty = round2(batch.currentQuantity + qtyDelta);
          if (nextCurrentQty < 0) {
            throw new Error(
              `Cannot reduce quantity below ${existing.tobaccoQuantity - batch.currentQuantity} ${batch.quantityUnit} because stock from ${batch.batchNumber} has already been allocated or sold.`
            );
          }
          const siblingPurchases = await tx.purchase.findMany({
            where: { batchId: batch.id },
            select: { id: true, farmerName: true },
          });
          const mergedNames = siblingPurchases.length > 0
            ? siblingPurchases.map((p) => (p.id === id ? farmerName : p.farmerName))
            : [farmerName];
          await tx.batch.update({
            where: { id: batch.id },
            data: {
              farmerName: formatSharedFarmerSummary(mergedNames),
              ...(siblingPurchases.length <= 1 ? { purchaseDate, quantityUnit } : {}),
              initialQuantity: Math.max(0, round2(batch.initialQuantity + qtyDelta)),
              currentQuantity: nextCurrentQty,
              ...(data.warehouseLocation !== undefined
                ? { warehouseLocation: data.warehouseLocation }
                : {}),
            },
          });
        }

        if (normalizedMuttai) {
          await tx.purchaseMuttaiItem.deleteMany({ where: { purchaseId: id } });
          await tx.purchaseMuttaiItem.createMany({
            data: normalizedMuttai.items.map((item) => ({
              purchaseId: id,
              muttaiNo: item.muttaiNo,
              muttaiType: item.muttaiType,
              weightKg: item.weightKg,
              grossWeightKg: item.grossWeightKg,
              clothWeightKg: item.clothWeightKg,
              netWeightKg: item.netWeightKg,
            })),
          });
        }

        await tx.purchase.update({
          where: { id },
          data: {
            farmerId,
            farmerName,
            purchaseDate,
            tobaccoQuantity,
            muttaiCount,
            grossWeight,
            clothWeightPerMuttai,
            totalClothDeduction,
            raasiMuttaiCount,
            raasiNetWeightKg,
            raasiRatePerUnit,
            raasiAmount,
            kurusuMuttaiCount,
            kurusuNetWeightKg,
            kurusuRatePerUnit,
            kurusuAmount,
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
            description: `Tobacco Purchase ${existing.purchaseNumber} - ${tobaccoQuantity} ${quantityUnit}${
              muttaiCount > 0 ? ` (${muttaiCount} muttai)` : ''
            } from ${farmerName}`,
          },
        });

        return tx.purchase.findUniqueOrThrow({
          where: { id },
          include: {
            farmer: true,
            muttaiItems: { orderBy: { muttaiNo: 'asc' } },
            batches: true,
          },
        });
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

    const resolvedClothInput =
      data.clothWeightPerMuttai !== undefined
        ? data.clothWeightPerMuttai
        : existing.clothWeightPerMuttai ?? DEFAULT_CLOTH_WEIGHT_PER_MUTTAI;

    const existingStoreItems = (store.purchaseMuttaiItems || [])
      .filter((m) => m.purchaseId === id)
      .sort((a, b) => a.muttaiNo - b.muttaiNo);

    let normalizedMuttai: ReturnType<typeof normalizeMuttaiWeights> | null = null;
    if (data.muttaiWeights !== undefined) {
      normalizedMuttai = normalizeMuttaiWeights(data.muttaiWeights, resolvedClothInput);
    } else if (data.clothWeightPerMuttai !== undefined && existingStoreItems.length > 0) {
      normalizedMuttai = normalizeMuttaiWeights(
        existingStoreItems.map((m) => ({
          muttaiType: m.muttaiType || 'RAASI',
          grossWeightKg: m.grossWeightKg > 0 ? m.grossWeightKg : m.weightKg,
        })),
        resolvedClothInput
      );
    }

    const muttaiCount = normalizedMuttai
      ? normalizedMuttai.muttaiCount
      : existing.muttaiCount ?? 0;
    const grossWeight = normalizedMuttai
      ? normalizedMuttai.grossWeight
      : existing.grossWeight ?? existing.tobaccoQuantity;
    const clothWeightPerMuttai = normalizedMuttai
      ? normalizedMuttai.clothWeightPerMuttai
      : existing.clothWeightPerMuttai ?? DEFAULT_CLOTH_WEIGHT_PER_MUTTAI;
    const totalClothDeduction = normalizedMuttai
      ? normalizedMuttai.totalClothDeduction
      : existing.totalClothDeduction ?? 0;
    const raasiMuttaiCount = normalizedMuttai
      ? normalizedMuttai.raasiMuttaiCount
      : existing.raasiMuttaiCount ?? muttaiCount;
    const raasiNetWeightKg = normalizedMuttai
      ? normalizedMuttai.raasiNetWeightKg
      : existing.raasiNetWeightKg ?? existing.tobaccoQuantity;
    const kurusuMuttaiCount = normalizedMuttai
      ? normalizedMuttai.kurusuMuttaiCount
      : existing.kurusuMuttaiCount ?? 0;
    const kurusuNetWeightKg = normalizedMuttai
      ? normalizedMuttai.kurusuNetWeightKg
      : existing.kurusuNetWeightKg ?? 0;
    const tobaccoQuantity = normalizedMuttai
      ? normalizedMuttai.totalNetQuantity
      : data.tobaccoQuantity !== undefined
      ? round2(Number(data.tobaccoQuantity))
      : existing.tobaccoQuantity;
    const fallbackRateInput =
      data.ratePerUnit !== undefined ? Number(data.ratePerUnit) : existing.ratePerUnit;
    const pricing = computeGradePricing({
      tobaccoQuantity,
      raasiNetWeightKg,
      kurusuNetWeightKg,
      raasiRateInput:
        data.raasiRatePerUnit !== undefined
          ? Number(data.raasiRatePerUnit)
          : data.ratePerUnit !== undefined
          ? Number(data.ratePerUnit)
          : existing.raasiRatePerUnit > 0
          ? existing.raasiRatePerUnit
          : existing.ratePerUnit,
      kurusuRateInput:
        data.kurusuRatePerUnit !== undefined
          ? Number(data.kurusuRatePerUnit)
          : data.ratePerUnit !== undefined
          ? Number(data.ratePerUnit)
          : existing.kurusuRatePerUnit > 0
          ? existing.kurusuRatePerUnit
          : existing.ratePerUnit,
      fallbackRateInput,
    });
    const {
      raasiRatePerUnit,
      kurusuRatePerUnit,
      raasiAmount,
      kurusuAmount,
      purchaseAmount,
      ratePerUnit,
    } = pricing;
    const quantityUnit = data.quantityUnit ?? existing.quantityUnit;
    const transportCost = round2(
      Math.max(
        0,
        data.transportCost !== undefined ? Number(data.transportCost) : existing.transportCost || 0
      )
    );
    const truckRent = round2(
      Math.max(0, data.truckRent !== undefined ? Number(data.truckRent) : existing.truckRent || 0)
    );
    const labourCost = round2(
      Math.max(0, data.labourCost !== undefined ? Number(data.labourCost) : existing.labourCost || 0)
    );
    const otherExpenses = round2(
      Math.max(
        0,
        data.otherExpenses !== undefined ? Number(data.otherExpenses) : existing.otherExpenses || 0
      )
    );
    const amountPaid = round2(
      Math.max(0, data.amountPaid !== undefined ? Number(data.amountPaid) : existing.amountPaid || 0)
    );

    const totalPurchaseCost = round2(
      purchaseAmount + transportCost + truckRent + labourCost + otherExpenses
    );
    const remainingPayment = Math.max(0, round2(purchaseAmount - amountPaid));

    let paymentStatus = data.paymentStatus;
    if (
      !paymentStatus ||
      normalizedMuttai !== null ||
      data.tobaccoQuantity !== undefined ||
      data.ratePerUnit !== undefined ||
      data.raasiRatePerUnit !== undefined ||
      data.kurusuRatePerUnit !== undefined ||
      data.amountPaid !== undefined
    ) {
      if (amountPaid >= purchaseAmount) paymentStatus = 'PAID';
      else if (amountPaid > 0) paymentStatus = 'PARTIAL';
      else paymentStatus = 'PENDING';
    }

    const purchaseDate = data.purchaseDate ?? existing.purchaseDate;
    const qtyDelta = round2(tobaccoQuantity - existing.tobaccoQuantity);
    const linkedBatches = store.batches.filter(
      (b) => b.purchaseId === id || (existing.batchId && b.id === existing.batchId)
    );
    for (const batch of linkedBatches) {
      if (batch.isCompleted && (qtyDelta !== 0 || data.warehouseLocation !== undefined)) {
        throw new Error(
          `Batch ${batch.batchNumber} is completed and locked for quantity or warehouse changes.`
        );
      }
      const nextCurrentQty = round2(batch.currentQuantity + qtyDelta);
      if (nextCurrentQty < 0) {
        throw new Error(
          `Cannot reduce quantity below ${existing.tobaccoQuantity - batch.currentQuantity} ${batch.quantityUnit} because stock from ${batch.batchNumber} has already been allocated or sold.`
        );
      }
      const siblingNames = store.purchases
        .filter((p) => p.batchId === batch.id)
        .map((p) => (p.id === id ? farmerName : p.farmerName));
      batch.farmerName = formatSharedFarmerSummary(
        siblingNames.length > 0 ? siblingNames : [farmerName]
      );
      if (siblingNames.length <= 1) {
        batch.purchaseDate = purchaseDate;
        batch.quantityUnit = quantityUnit;
      }
      batch.initialQuantity = Math.max(0, round2(batch.initialQuantity + qtyDelta));
      batch.currentQuantity = nextCurrentQty;
      if (data.warehouseLocation !== undefined) {
        batch.warehouseLocation = data.warehouseLocation;
      }
      batch.updatedAt = new Date().toISOString();
    }

    if (normalizedMuttai) {
      store.purchaseMuttaiItems = (store.purchaseMuttaiItems || []).filter(
        (m) => m.purchaseId !== id
      );
      const nowIso = new Date().toISOString();
      for (const item of normalizedMuttai.items) {
        store.purchaseMuttaiItems.push({
          id: dbManager.generateId(),
          purchaseId: id,
          muttaiNo: item.muttaiNo,
          muttaiType: item.muttaiType,
          weightKg: item.weightKg,
          grossWeightKg: item.grossWeightKg,
          clothWeightKg: item.clothWeightKg,
          netWeightKg: item.netWeightKg,
          createdAt: nowIso,
        });
      }
    }

    store.purchases[idx] = {
      ...existing,
      farmerId,
      farmerName,
      purchaseDate,
      tobaccoQuantity,
      muttaiCount,
      grossWeight,
      clothWeightPerMuttai,
      totalClothDeduction,
      raasiMuttaiCount,
      raasiNetWeightKg,
      raasiRatePerUnit,
      raasiAmount,
      kurusuMuttaiCount,
      kurusuNetWeightKg,
      kurusuRatePerUnit,
      kurusuAmount,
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
      exp.description = `Tobacco Purchase ${existing.purchaseNumber} - ${tobaccoQuantity} ${quantityUnit}${
        muttaiCount > 0 ? ` (${muttaiCount} muttai)` : ''
      } from ${farmerName}`;
      exp.updatedAt = new Date().toISOString();
    }

    dbManager.persist();
    const muttaiItems = (store.purchaseMuttaiItems || [])
      .filter((m) => m.purchaseId === id)
      .sort((a, b) => a.muttaiNo - b.muttaiNo);
    const batches = store.batches.filter((b) => b.purchaseId === id);
    return { ...store.purchases[idx], muttaiItems, batches };
  }

  async archive(id: string, data?: { reason?: string; recordedBy?: string }) {
    const reason =
      data?.reason?.trim() || 'Archived purchase and linked batch (processing history preserved)';
    const recordedBy = data?.recordedBy || 'Admin';

    if (dbManager.isUsingPrisma()) {
      const purchase = await prisma.purchase.findUnique({
        where: { id },
        include: { batches: true, batch: true },
      });
      if (!purchase) throw new Error('Purchase not found');
      if (purchase.isArchived) {
        throw new Error(`Purchase ${purchase.purchaseNumber} is already archived.`);
      }

      const linkedBatches = Array.from(
        new Map(
          [...(purchase.batches || []), ...(purchase.batch ? [purchase.batch] : [])].map((b) => [
            b.id,
            b,
          ])
        ).values()
      );

      return prisma.$transaction(async (tx) => {
        const updatedPurchase = await tx.purchase.update({
          where: { id },
          data: {
            isArchived: true,
            archivedAt: new Date(),
            archiveReason: reason,
          },
        });

        for (const b of linkedBatches) {
          if (!b.isArchived) {
            const activeOtherPurchases = await tx.purchase.count({
              where: {
                batchId: b.id,
                id: { not: id },
                OR: [{ isArchived: false }, { isArchived: null }, { isArchived: { isSet: false } }],
              },
            });
            if (activeOtherPurchases === 0) {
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

    const linkedBatches = store.batches.filter(
      (x) => x.purchaseId === id || (purchase.batchId && x.id === purchase.batchId)
    );
    for (const b of linkedBatches) {
      if (!b.isArchived) {
        const activeOtherPurchases = store.purchases.filter(
          (p) => p.batchId === b.id && p.id !== id && !p.isArchived
        ).length;
        if (activeOtherPurchases === 0) {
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
    }

    dbManager.persist();
    return store.purchases[idx];
  }

  async delete(id: string, options?: { force?: boolean }) {
    const force = Boolean(options?.force);

    if (dbManager.isUsingPrisma()) {
      const purchase = await prisma.purchase.findUnique({
        where: { id },
        include: { batches: true, batch: true },
      });
      if (!purchase) throw new Error('Purchase not found');

      const linkedBatches = Array.from(
        new Map(
          [...(purchase.batches || []), ...(purchase.batch ? [purchase.batch] : [])].map((b) => [
            b.id,
            b,
          ])
        ).values()
      );
      if (!force) {
        for (const b of linkedBatches) {
          if (b.isCompleted) {
            throw new BatchConflictError(
              `Batch ${b.batchNumber} has been marked complete and cannot have purchases deleted.`
            );
          }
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
      }

      return prisma.$transaction(async (tx) => {
        const batchesToDelete: string[] = [];
        for (const b of linkedBatches) {
          const otherPurchases = await tx.purchase.findMany({
            where: {
              id: { not: id },
              OR: [
                { batchId: b.id },
                ...(b.purchaseId && b.purchaseId !== id ? [{ id: b.purchaseId }] : []),
              ],
            },
            select: { id: true, farmerName: true },
          });
          if (otherPurchases.length > 0) {
            await tx.batch.update({
              where: { id: b.id },
              data: {
                ...(b.purchaseId === id ? { purchaseId: otherPurchases[0].id } : {}),
                farmerName: formatSharedFarmerSummary(otherPurchases.map((p) => p.farmerName)),
                initialQuantity: Math.max(0, round2(b.initialQuantity - purchase.tobaccoQuantity)),
                currentQuantity: Math.max(0, round2(b.currentQuantity - purchase.tobaccoQuantity)),
              },
            });
            await tx.batchEvent.create({
              data: {
                batchId: b.id,
                eventType: 'QUANTITY_ADJUSTMENT',
                quantityChanged: -purchase.tobaccoQuantity,
                description: `Removed purchase ${purchase.purchaseNumber} (-${purchase.tobaccoQuantity} ${purchase.quantityUnit}) from shared batch ${b.batchNumber}`,
              },
            });
          } else {
            if (b.purchaseId === id) {
              await tx.batch.update({
                where: { id: b.id },
                data: { purchaseId: null },
              });
            }
            batchesToDelete.push(b.id);
          }
        }

        await tx.purchaseMuttaiItem.deleteMany({ where: { purchaseId: id } });
        await tx.expense.deleteMany({
          where: { sourceModule: 'PURCHASES', sourceReferenceId: id },
        });
        const deletedPurchase = await tx.purchase.delete({ where: { id } });

        for (const batchIdToRemove of batchesToDelete) {
          const affectedItems = await tx.processingBatchItem.findMany({
            where: { sourceBatchId: batchIdToRemove },
            select: { processingBatchId: true },
          });
          const affectedPbIds = Array.from(new Set(affectedItems.map((i) => i.processingBatchId)));
          await tx.processingBatchItem.deleteMany({ where: { sourceBatchId: batchIdToRemove } });

          for (const pbId of affectedPbIds) {
            const remainingItems = await tx.processingBatchItem.findMany({
              where: { processingBatchId: pbId },
              select: { allocatedQuantity: true },
            });
            if (remainingItems.length === 0) {
              await tx.processingRecord.deleteMany({ where: { processingBatchId: pbId } });
              await tx.processingBatch.delete({ where: { id: pbId } });
            } else {
              const remainingQty = round2(
                remainingItems.reduce((s, item) => s + (Number(item.allocatedQuantity) || 0), 0)
              );
              await tx.processingBatch.update({
                where: { id: pbId },
                data: { totalQuantity: remainingQty },
              });
            }
          }

          await tx.processingRecord.updateMany({ where: { batchId: batchIdToRemove }, data: { batchId: null } });
          await tx.sale.updateMany({ where: { batchId: batchIdToRemove }, data: { batchId: null } });
          await tx.workerWorkLog.updateMany({ where: { batchId: batchIdToRemove }, data: { batchId: null } });
          await tx.expense.updateMany({ where: { batchId: batchIdToRemove }, data: { batchId: null } });
          await tx.batchEvent.deleteMany({ where: { batchId: batchIdToRemove } });
          await tx.batch.delete({ where: { id: batchIdToRemove } });
        }

        return deletedPurchase;
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.purchases.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Purchase not found');
    const purchase = store.purchases[idx];

    const linkedBatches = store.batches.filter(
      (b) => b.purchaseId === id || (purchase.batchId && b.id === purchase.batchId)
    );
    if (!force) {
      for (const b of linkedBatches) {
        if (b.isCompleted) {
          throw new BatchConflictError(
            `Batch ${b.batchNumber} has been marked complete and cannot have purchases deleted.`
          );
        }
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
    }

    const deleted = store.purchases.splice(idx, 1)[0];
    for (const b of linkedBatches) {
      const others = store.purchases.filter((p) => p.batchId === b.id || p.id === b.purchaseId);
      if (others.length > 0) {
        if (b.purchaseId === id) {
          b.purchaseId = others[0].id;
        }
        b.farmerName = formatSharedFarmerSummary(others.map((p) => p.farmerName));
        b.initialQuantity = Math.max(0, round2(b.initialQuantity - deleted.tobaccoQuantity));
        b.currentQuantity = Math.max(0, round2(b.currentQuantity - deleted.tobaccoQuantity));
      } else {
        store.batches = store.batches.filter((x) => x.id !== b.id);
        store.batchEvents = store.batchEvents.filter((e) => e.batchId !== b.id);
        const affectedPbIds = Array.from(
          new Set(
            (store.processingBatchItems || [])
              .filter((i) => i.sourceBatchId === b.id)
              .map((i) => i.processingBatchId)
          )
        );
        store.processingBatchItems = (store.processingBatchItems || []).filter(
          (i) => i.sourceBatchId !== b.id
        );
        for (const pbId of affectedPbIds) {
          const remainingItems = (store.processingBatchItems || []).filter(
            (i) => i.processingBatchId === pbId
          );
          if (remainingItems.length === 0) {
            store.processingBatches = (store.processingBatches || []).filter((pb) => pb.id !== pbId);
            store.processingRecords = (store.processingRecords || []).filter(
              (r) => r.processingBatchId !== pbId
            );
          } else {
            const pbTarget = (store.processingBatches || []).find((pb) => pb.id === pbId);
            if (pbTarget) {
              pbTarget.totalQuantity = round2(
                remainingItems.reduce((s, item) => s + (Number(item.allocatedQuantity) || 0), 0)
              );
            }
          }
        }
        (store.processingRecords || []).forEach((r) => {
          if (r.batchId === b.id) r.batchId = undefined as any;
        });
        (store.sales || []).forEach((s) => {
          if (s.batchId === b.id) s.batchId = undefined as any;
        });
        (store.workerWorkLogs || []).forEach((w) => {
          if (w.batchId === b.id) w.batchId = undefined as any;
        });
        (store.expenses || []).forEach((e) => {
          if (e.batchId === b.id) e.batchId = undefined as any;
        });
      }
    }
    store.purchaseMuttaiItems = (store.purchaseMuttaiItems || []).filter(
      (m) => m.purchaseId !== id
    );
    store.expenses = store.expenses.filter((e) => e.sourceReferenceId !== id);
    dbManager.persist();
    return deleted;
  }
}

export const purchaseService = new PurchaseService();
