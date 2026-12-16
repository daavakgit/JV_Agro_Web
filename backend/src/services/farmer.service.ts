import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';
import { purchaseService } from './purchase.service.js';

export class FarmerService {
  async getAll(query?: { search?: string; village?: string }) {
    if (dbManager.isUsingPrisma()) {
      const where: any = {};
      if (query?.village) {
        where.village = { equals: query.village, mode: 'insensitive' };
      }
      if (query?.search) {
        where.OR = [
          { name: { contains: query.search, mode: 'insensitive' } },
          { phone: { contains: query.search, mode: 'insensitive' } },
          { village: { contains: query.search, mode: 'insensitive' } },
        ];
      }

      const farmers = await prisma.farmer.findMany({
        where,
        include: { purchases: true },
        orderBy: { createdAt: 'desc' },
      });

      return farmers.map((farmer) => this.formatFarmerWithStats(farmer));
    }

    const store = dbManager.getRawStore();
    let list = [...store.farmers];

    if (query?.village) {
      list = list.filter((f) => f.village.toLowerCase() === query.village!.toLowerCase());
    }

    if (query?.search) {
      const q = query.search.toLowerCase();
      list = list.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.phone.toLowerCase().includes(q) ||
          f.village.toLowerCase().includes(q)
      );
    }

    return list.map((farmer) => {
      const purchases = store.purchases.filter((p) => p.farmerId === farmer.id);
      return this.formatFarmerWithStats({ ...farmer, purchases });
    });
  }

  async getById(id: string) {
    if (dbManager.isUsingPrisma()) {
      const farmer = await prisma.farmer.findUnique({
        where: { id },
        include: {
          purchases: {
            orderBy: { purchaseDate: 'desc' },
          },
        },
      });
      return farmer ? this.formatFarmerWithStats(farmer) : null;
    }

    const store = dbManager.getRawStore();
    const farmer = store.farmers.find((f) => f.id === id);
    if (!farmer) return null;

    const purchases = store.purchases
      .filter((p) => p.farmerId === id)
      .sort((a, b) => new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime());

    return this.formatFarmerWithStats({ ...farmer, purchases });
  }

  async create(data: {
    name: string;
    phone: string;
    village: string;
    address?: string;
    notes?: string;
    registrationDate?: string;
  }) {
    if (dbManager.isUsingPrisma()) {
      return prisma.farmer.create({
        data: {
          name: data.name.trim(),
          phone: data.phone.trim(),
          village: data.village.trim(),
          address: data.address?.trim() || null,
          notes: data.notes?.trim() || null,
          registrationDate: data.registrationDate ? new Date(data.registrationDate) : new Date(),
        },
      });
    }

    const store = dbManager.getRawStore();
    const newFarmer = {
      id: dbManager.generateId(),
      name: data.name.trim(),
      phone: data.phone.trim(),
      village: data.village.trim(),
      address: data.address?.trim() || '',
      notes: data.notes?.trim() || '',
      registrationDate: data.registrationDate || new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.farmers.push(newFarmer);
    dbManager.persist();
    return newFarmer;
  }

  async update(
    id: string,
    data: {
      name?: string;
      phone?: string;
      village?: string;
      address?: string;
      notes?: string;
    }
  ) {
    if (dbManager.isUsingPrisma()) {
      return prisma.farmer.update({
        where: { id },
        data: {
          ...(data.name ? { name: data.name.trim() } : {}),
          ...(data.phone ? { phone: data.phone.trim() } : {}),
          ...(data.village ? { village: data.village.trim() } : {}),
          ...(data.address !== undefined ? { address: data.address.trim() } : {}),
          ...(data.notes !== undefined ? { notes: data.notes.trim() } : {}),
        },
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.farmers.findIndex((f) => f.id === id);
    if (idx === -1) throw new Error('Farmer not found');

    store.farmers[idx] = {
      ...store.farmers[idx],
      ...(data.name ? { name: data.name.trim() } : {}),
      ...(data.phone ? { phone: data.phone.trim() } : {}),
      ...(data.village ? { village: data.village.trim() } : {}),
      ...(data.address !== undefined ? { address: data.address.trim() } : {}),
      ...(data.notes !== undefined ? { notes: data.notes.trim() } : {}),
      updatedAt: new Date().toISOString(),
    };
    dbManager.persist();
    return store.farmers[idx];
  }

  async delete(id: string) {
    if (dbManager.isUsingPrisma()) {
      const farmer = await prisma.farmer.findUnique({
        where: { id },
        include: { purchases: { select: { id: true } } },
      });
      if (!farmer) throw new Error('Farmer not found');

      for (const p of farmer.purchases) {
        await purchaseService.delete(p.id, { force: true });
      }
      return prisma.farmer.delete({ where: { id } });
    }
    const store = dbManager.getRawStore();
    const farmer = store.farmers.find((f) => f.id === id);
    if (!farmer) throw new Error('Farmer not found');
    const purchaseIds = store.purchases.filter((p) => p.farmerId === id).map((p) => p.id);
    for (const pid of purchaseIds) {
      await purchaseService.delete(pid, { force: true });
    }
    const idx = store.farmers.findIndex((f) => f.id === id);
    const deleted = store.farmers.splice(idx, 1)[0];
    dbManager.persist();
    return deleted;
  }

  private formatFarmerWithStats(farmer: any) {
    const purchases = farmer.purchases || [];
    const totalPurchaseQuantity = purchases.reduce(
      (sum: number, p: any) => sum + (Number(p.tobaccoQuantity) || 0),
      0
    );
    const totalPurchaseAmount = purchases.reduce(
      (sum: number, p: any) => sum + (Number(p.purchaseAmount) || 0),
      0
    );
    const totalAmountPaid = purchases.reduce(
      (sum: number, p: any) => sum + (Number(p.amountPaid) || 0),
      0
    );
    const pendingPayment = Math.max(0, totalPurchaseAmount - totalAmountPaid);

    return {
      id: farmer.id,
      name: farmer.name,
      phone: farmer.phone,
      village: farmer.village,
      address: farmer.address,
      notes: farmer.notes,
      registrationDate: farmer.registrationDate,
      totalPurchaseQuantity,
      totalPurchaseAmount,
      totalAmountPaid,
      pendingPayment,
      purchasesCount: purchases.length,
      purchases,
      createdAt: farmer.createdAt,
      updatedAt: farmer.updatedAt,
    };
  }
}

export const farmerService = new FarmerService();
