import { Request } from 'express';

export type UserRole = 'ADMIN' | 'STAFF' | 'WORKER';

export type PermissionKey =
  | 'farmers'
  | 'purchases'
  | 'inventory'
  | 'processing'
  | 'workers'
  | 'salaries'
  | 'karuppatti'
  | 'sales'
  | 'expenses'
  | 'reports'
  | 'settings'
  | 'users';

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  permissions: string[];
  workerId?: string | null;
  mustChangePassword?: boolean;
  preferredLanguage?: 'en' | 'ta';
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  sessionId?: string;
  csrfToken?: string;
}

export type ProcessingStage =
  | 'Urikkaradhu'
  | 'Perikkaradhu'
  | 'Pudi Kattudhal'
  | 'Ambram Pottu Maathudhal'
  | 'Muttai Kattudhal'
  | 'Muttai Maathudhal';

export type InventoryStatus =
  | 'Purchased'
  | 'Stored in Warehouse'
  | 'Urikkaradhu'
  | 'Perikkaradhu'
  | 'Pudi Katturadhu'
  | 'Ambram Processing'
  | 'Muttai Kattudhal'
  | 'Ready for Sale'
  | 'Sold';

export type PaymentStatus = 'PAID' | 'PARTIAL' | 'PENDING';

export type RateCalculationType = 'PER_MANI' | 'PER_DAY' | 'PER_COUNT' | 'CUSTOM';
