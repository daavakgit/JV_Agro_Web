import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import { RateCalculationType } from '../types/index.js';

export const DEFAULT_PROCESSING_WORK_TYPES: Array<{
  name: string;
  description: string;
  rateCalculationType: RateCalculationType;
}> = [
  {
    name: 'Urikkaradhu',
    description: 'Default tobacco leaf stripping and initial sorting stage',
    rateCalculationType: 'CUSTOM',
  },
  {
    name: 'Perikkaradhu',
    description: 'Default leaf grading and spreading stage',
    rateCalculationType: 'CUSTOM',
  },
  {
    name: 'Pudi Kattudhal',
    description: 'Default tobacco pudi bundling work',
    rateCalculationType: 'CUSTOM',
  },
  {
    name: 'Ambram Pottu Maathudhal',
    description: 'Default Ambram jaggery mixture processing stage',
    rateCalculationType: 'CUSTOM',
  },
  {
    name: 'Muttai Kattudhal',
    description: 'Default final muttai bale packing stage',
    rateCalculationType: 'CUSTOM',
  },
  {
    name: 'Muttai Maathudhal',
    description: 'Default muttai shifting and curing rotation stage',
    rateCalculationType: 'CUSTOM',
  },
];

export class WorkTypeService {
  async ensureDefaultWorkTypes(): Promise<void> {
    if (dbManager.isUsingPrisma()) {
      const existing = await prisma.workType.findMany({
        select: { name: true },
      });
      const existingLower = new Set(existing.map((w) => w.name.toLowerCase()));

      for (const def of DEFAULT_PROCESSING_WORK_TYPES) {
        if (!existingLower.has(def.name.toLowerCase())) {
          await prisma.workType.create({
            data: {
              name: def.name,
              description: def.description,
              defaultRate: null,
              rateCalculationType: def.rateCalculationType,
              isDefault: true,
              isActive: true,
            },
          });
        }
      }
      return;
    }

    const store = dbManager.getRawStore();
    if (!Array.isArray(store.workTypes)) {
      store.workTypes = [];
    }

    let changed = false;
    const existingLower = new Set(store.workTypes.map((w) => w.name.toLowerCase()));
    const now = new Date().toISOString();

    for (const def of DEFAULT_PROCESSING_WORK_TYPES) {
      if (!existingLower.has(def.name.toLowerCase())) {
        store.workTypes.push({
          id: dbManager.generateId(),
          name: def.name,
          description: def.description,
          defaultRate: null,
          rateCalculationType: def.rateCalculationType,
          isDefault: true,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
        changed = true;
      }
    }

    if (changed) {
      dbManager.persist();
    }
  }

  private async getUsageCount(workTypeId: string, workTypeName: string): Promise<number> {
    const lowerName = workTypeName.toLowerCase();
    if (dbManager.isUsingPrisma()) {
      const logs = await prisma.workerWorkLog.findMany({
        select: { workTypeId: true, workType: true },
      });
      return logs.filter(
        (l) => l.workTypeId === workTypeId || l.workType.toLowerCase() === lowerName
      ).length;
    }

    const store = dbManager.getRawStore();
    return store.workerWorkLogs.filter(
      (l) => l.workTypeId === workTypeId || l.workType.toLowerCase() === lowerName
    ).length;
  }

  async getAll(query?: { activeOnly?: boolean }) {
    await this.ensureDefaultWorkTypes();

    if (dbManager.isUsingPrisma()) {
      const [workTypes, logs] = await Promise.all([
        prisma.workType.findMany({
          where: query?.activeOnly ? { isActive: true } : undefined,
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
        }),
        prisma.workerWorkLog.findMany({
          select: { workTypeId: true, workType: true },
        }),
      ]);

      return workTypes.map((wt) => {
        const lower = wt.name.toLowerCase();
        const usageCount = logs.filter(
          (l) => l.workTypeId === wt.id || l.workType.toLowerCase() === lower
        ).length;
        return { ...wt, usageCount };
      });
    }

    const store = dbManager.getRawStore();
    let list = [...store.workTypes];
    if (query?.activeOnly) {
      list = list.filter((wt) => wt.isActive !== false);
    }

    list.sort((a, b) => {
      if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    return list.map((wt) => {
      const lower = wt.name.toLowerCase();
      const usageCount = store.workerWorkLogs.filter(
        (l) => l.workTypeId === wt.id || l.workType.toLowerCase() === lower
      ).length;
      return { ...wt, usageCount };
    });
  }

  async getById(id: string) {
    await this.ensureDefaultWorkTypes();
    if (dbManager.isUsingPrisma()) {
      const wt = await prisma.workType.findUnique({ where: { id } });
      if (!wt) return null;
      const usageCount = await this.getUsageCount(wt.id, wt.name);
      return { ...wt, usageCount };
    }

    const store = dbManager.getRawStore();
    const wt = store.workTypes.find((w) => w.id === id);
    if (!wt) return null;
    const usageCount = await this.getUsageCount(wt.id, wt.name);
    return { ...wt, usageCount };
  }

  async create(data: {
    name: string;
    description?: string | null;
    defaultRate?: number | null;
    rateCalculationType?: RateCalculationType;
  }) {
    await this.ensureDefaultWorkTypes();
    const name = data.name.trim();
    if (!name) throw new Error('Work Type Name is required');

    const defaultRate =
      data.defaultRate !== undefined && data.defaultRate !== null && !isNaN(Number(data.defaultRate))
        ? Number(data.defaultRate)
        : null;
    if (defaultRate !== null && defaultRate < 0) {
      throw new Error('Default Rate cannot be negative');
    }

    const rateCalculationType: RateCalculationType = data.rateCalculationType || 'CUSTOM';
    const description = data.description?.trim() || null;

    if (dbManager.isUsingPrisma()) {
      const all = await prisma.workType.findMany({ select: { name: true } });
      if (all.some((w) => w.name.toLowerCase() === name.toLowerCase())) {
        throw new Error(`Work Type "${name}" already exists.`);
      }

      const created = await prisma.workType.create({
        data: {
          name,
          description,
          defaultRate,
          rateCalculationType,
          isDefault: false,
          isActive: true,
        },
      });
      return { ...created, usageCount: 0 };
    }

    const store = dbManager.getRawStore();
    if (store.workTypes.some((w) => w.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`Work Type "${name}" already exists.`);
    }

    const now = new Date().toISOString();
    const created = {
      id: dbManager.generateId(),
      name,
      description: description || '',
      defaultRate,
      rateCalculationType,
      isDefault: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    store.workTypes.push(created);
    dbManager.persist();
    return { ...created, usageCount: 0 };
  }

  async update(
    id: string,
    data: {
      name?: string;
      description?: string | null;
      defaultRate?: number | null;
      rateCalculationType?: RateCalculationType;
      isActive?: boolean;
    }
  ) {
    await this.ensureDefaultWorkTypes();
    const existing = await this.getById(id);
    if (!existing) throw new Error('Work Type not found');
    if (existing.isDefault) {
      throw new Error('Default processing work types cannot be modified or deactivated.');
    }

    const nextName = data.name !== undefined ? data.name.trim() : existing.name;
    if (!nextName) throw new Error('Work Type Name cannot be empty');

    const nextDefaultRate =
      data.defaultRate !== undefined
        ? data.defaultRate === null
          ? null
          : Number(data.defaultRate)
        : existing.defaultRate;

    if (nextDefaultRate !== null && nextDefaultRate < 0) {
      throw new Error('Default Rate cannot be negative');
    }

    if (dbManager.isUsingPrisma()) {
      const all = await prisma.workType.findMany({ select: { id: true, name: true } });
      if (all.some((w) => w.id !== id && w.name.toLowerCase() === nextName.toLowerCase())) {
        throw new Error(`Work Type "${nextName}" already exists.`);
      }

      const updated = await prisma.workType.update({
        where: { id },
        data: {
          name: nextName,
          ...(data.description !== undefined ? { description: data.description?.trim() || null } : {}),
          ...(data.defaultRate !== undefined ? { defaultRate: nextDefaultRate } : {}),
          ...(data.rateCalculationType ? { rateCalculationType: data.rateCalculationType } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
      });
      const usageCount = await this.getUsageCount(updated.id, updated.name);
      return { ...updated, usageCount };
    }

    const store = dbManager.getRawStore();
    if (
      store.workTypes.some(
        (w) => w.id !== id && w.name.toLowerCase() === nextName.toLowerCase()
      )
    ) {
      throw new Error(`Work Type "${nextName}" already exists.`);
    }

    const idx = store.workTypes.findIndex((w) => w.id === id);
    store.workTypes[idx] = {
      ...store.workTypes[idx],
      name: nextName,
      ...(data.description !== undefined ? { description: data.description?.trim() || '' } : {}),
      ...(data.defaultRate !== undefined ? { defaultRate: nextDefaultRate } : {}),
      ...(data.rateCalculationType ? { rateCalculationType: data.rateCalculationType } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      updatedAt: new Date().toISOString(),
    };
    dbManager.persist();
    const usageCount = await this.getUsageCount(id, store.workTypes[idx].name);
    return { ...store.workTypes[idx], usageCount };
  }

  async setActiveStatus(id: string, isActive: boolean) {
    return this.update(id, { isActive });
  }

  async delete(id: string) {
    await this.ensureDefaultWorkTypes();
    const existing = await this.getById(id);
    if (!existing) throw new Error('Work Type not found');
    if (existing.isDefault) {
      throw new Error('Default processing work types cannot be deleted.');
    }

    const usageCount = await this.getUsageCount(existing.id, existing.name);
    if (usageCount > 0) {
      throw new Error(
        `Cannot delete "${existing.name}" because it is already used in ${usageCount} existing work record(s). Please deactivate it instead.`
      );
    }

    if (dbManager.isUsingPrisma()) {
      return prisma.workType.delete({ where: { id } });
    }

    const store = dbManager.getRawStore();
    const idx = store.workTypes.findIndex((w) => w.id === id);
    if (idx === -1) throw new Error('Work Type not found');
    const deleted = store.workTypes.splice(idx, 1)[0];
    dbManager.persist();
    return deleted;
  }
}

export const workTypeService = new WorkTypeService();

