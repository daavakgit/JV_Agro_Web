import bcrypt from 'bcryptjs';
import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';

export class UserService {
  async findById(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.user.findUnique({ where: { id } });
    }
    const store = dbManager.getRawStore();
    return store.users.find((u) => u.id === id) || null;
  }

  async findByEmailOrUsername(identifier: string) {
    const lower = identifier.trim().toLowerCase();
    if (dbManager.isUsingPrisma()) {
      return prisma.user.findFirst({
        where: {
          OR: [{ email: lower }, { username: lower }],
        },
      });
    }
    const store = dbManager.getRawStore();
    return (
      store.users.find(
        (u) =>
          u.email.toLowerCase() === lower || u.username.toLowerCase() === lower
      ) || null
    );
  }

  async getAll() {
    if (dbManager.isUsingPrisma()) {
      return prisma.user.findMany({
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          role: true,
          permissions: true,
          status: true,
          workerId: true,
          mustChangePassword: true,
          lastLogin: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    }
    const store = dbManager.getRawStore();
    return store.users.map(({ passwordHash, ...rest }) => rest);
  }

  async create(data: {
    name: string;
    username: string;
    email: string;
    password: string;
    role?: 'ADMIN' | 'STAFF' | 'WORKER';
    permissions?: string[];
    status?: 'ACTIVE' | 'INACTIVE';
    workerId?: string | null;
    mustChangePassword?: boolean;
  }) {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(data.password, salt);
    const role = data.role || 'STAFF';
    const permissions =
      data.permissions ||
      (role === 'ADMIN'
        ? [
            'farmers',
            'purchases',
            'inventory',
            'processing',
            'workers',
            'salaries',
            'karuppatti',
            'sales',
            'expenses',
            'reports',
            'settings',
            'users',
          ]
        : role === 'WORKER'
        ? []
        : [
            'farmers',
            'purchases',
            'inventory',
            'processing',
            'workers',
            'salaries',
            'karuppatti',
            'sales',
          ]);

    if (dbManager.isUsingPrisma()) {
      return prisma.user.create({
        data: {
          name: data.name,
          username: data.username.toLowerCase().trim(),
          email: data.email.toLowerCase().trim(),
          passwordHash,
          role,
          permissions,
          status: data.status || 'ACTIVE',
          workerId: data.workerId || null,
          mustChangePassword: Boolean(data.mustChangePassword),
        },
      });
    }

    const store = dbManager.getRawStore();
    const newUser = {
      id: dbManager.generateId(),
      name: data.name,
      username: data.username.toLowerCase().trim(),
      email: data.email.toLowerCase().trim(),
      passwordHash,
      role,
      permissions,
      status: data.status || 'ACTIVE',
      workerId: data.workerId || null,
      mustChangePassword: Boolean(data.mustChangePassword),
      lastLogin: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.users.push(newUser);
    dbManager.persist();
    const { passwordHash: _, ...result } = newUser;
    return result;
  }

  async update(
    id: string,
    data: {
      name?: string;
      email?: string;
      role?: 'ADMIN' | 'STAFF' | 'WORKER';
      permissions?: string[];
      status?: 'ACTIVE' | 'INACTIVE';
      password?: string;
      workerId?: string | null;
      mustChangePassword?: boolean;
      preferredLanguage?: 'en' | 'ta';
    }
  ) {
    let passwordHash: string | undefined;
    if (data.password && data.password.trim().length >= 6) {
      const salt = await bcrypt.genSalt(10);
      passwordHash = await bcrypt.hash(data.password, salt);
    }

    if (dbManager.isUsingPrisma()) {
      return prisma.user.update({
        where: { id },
        data: {
          ...(data.name ? { name: data.name } : {}),
          ...(data.email ? { email: data.email.toLowerCase().trim() } : {}),
          ...(data.role ? { role: data.role } : {}),
          ...(data.permissions ? { permissions: data.permissions } : {}),
          ...(data.status ? { status: data.status } : {}),
          ...(data.workerId !== undefined ? { workerId: data.workerId } : {}),
          ...(data.mustChangePassword !== undefined
            ? { mustChangePassword: data.mustChangePassword }
            : {}),
          ...(data.preferredLanguage ? { preferredLanguage: data.preferredLanguage } : {}),
          ...(passwordHash ? { passwordHash } : {}),
        },
      });
    }

    const store = dbManager.getRawStore();
    const idx = store.users.findIndex((u) => u.id === id);
    if (idx === -1) throw new Error('User not found');

    store.users[idx] = {
      ...store.users[idx],
      ...(data.name ? { name: data.name } : {}),
      ...(data.email ? { email: data.email.toLowerCase().trim() } : {}),
      ...(data.role ? { role: data.role } : {}),
      ...(data.permissions ? { permissions: data.permissions } : {}),
      ...(data.status ? { status: data.status } : {}),
      ...(data.workerId !== undefined ? { workerId: data.workerId } : {}),
      ...(data.mustChangePassword !== undefined
        ? { mustChangePassword: data.mustChangePassword }
        : {}),
      ...(data.preferredLanguage ? { preferredLanguage: data.preferredLanguage } : {}),
      ...(passwordHash ? { passwordHash } : {}),
      updatedAt: new Date().toISOString(),
    };
    dbManager.persist();
    const { passwordHash: _, ...result } = store.users[idx];
    return result;
  }

  async updateLastLogin(id: string) {
    if (dbManager.isUsingPrisma()) {
      await prisma.user.update({
        where: { id },
        data: { lastLogin: new Date() },
      });
      return;
    }
    const store = dbManager.getRawStore();
    const u = store.users.find((user) => user.id === id);
    if (u) {
      u.lastLogin = new Date().toISOString();
      dbManager.persist();
    }
  }

  async delete(id: string) {
    if (dbManager.isUsingPrisma()) {
      return prisma.user.delete({ where: { id } });
    }
    const store = dbManager.getRawStore();
    const idx = store.users.findIndex((u) => u.id === id);
    if (idx !== -1) {
      const deleted = store.users.splice(idx, 1)[0];
      dbManager.persist();
      return deleted;
    }
    throw new Error('User not found');
  }
}

export const userService = new UserService();
