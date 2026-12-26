import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import prisma from './prisma.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.resolve(__dirname, '../../data/dev_db.json');

// Interface definition matching Prisma schema models
export interface IDataStore {
  users: any[];
  userSessions: any[];
  farmers: any[];
  purchases: any[];
  purchaseMuttaiItems: any[];
  batches: any[];
  batchEvents: any[];
  processingBatches: any[];
  processingBatchItems: any[];
  processingRecords: any[];
  workers: any[];
  workTypes: any[];
  workerWorkLogs: any[];
  workerAdvances: any[];
  weeklySalaries: any[];
  karuppattiPurchases: any[];
  sales: any[];
  expenses: any[];
  settings: any;
}

const DEFAULT_SETTINGS = {
  id: 'setting_default_1',
  businessName: 'J&V AGRO INDUSTRIES',
  tagline: 'Rooted in Tradition. Built on Trust.',
  address: 'Tobacco Market Complex, Main Road, Tamil Nadu, India',
  contactNumber: '+91 98765 43210',
  email: 'contact@jvagro.com',
  currency: 'INR',
  currencySymbol: '₹',
  dateFormat: 'DD/MM/YYYY',
  defaultMalePudiRate: 5.0,
  defaultFemaleDailyWage: 380.0,
  payrollWeekStartDay: 'MONDAY',
  processingRates: JSON.stringify({
    Urikkaradhu: 4.5,
    Perikkaradhu: 5.0,
    'Pudi Kattudhal': 5.0,
    'Ambram Pottu Maathudhal': 6.0,
    'Muttai Kattudhal': 7.0,
    'Muttai Maathudhal': 5.5,
  }),
  expenseCategories: [
    'Farmer Purchases',
    'Transportation',
    'Truck Rent',
    'Warehouse Expenses',
    'Processing Labour',
    'Worker Salaries',
    'Karuppatti Purchases',
    'Packaging Material',
    'Electricity & Utilities',
    'Maintenance',
    'Other Expenses',
  ],
  updatedAt: new Date().toISOString(),
};

class DBManager {
  private usePrisma: boolean = false;
  private memoryStore: IDataStore = {
    users: [],
    userSessions: [],
    farmers: [],
    purchases: [],
    purchaseMuttaiItems: [],
    batches: [],
    batchEvents: [],
    processingBatches: [],
    processingBatchItems: [],
    processingRecords: [],
    workers: [],
    workTypes: [],
    workerWorkLogs: [],
    workerAdvances: [],
    weeklySalaries: [],
    karuppattiPurchases: [],
    sales: [],
    expenses: [],
    settings: { ...DEFAULT_SETTINGS },
  };

  constructor() {
    this.initFileStore();
  }

  private initFileStore() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        this.memoryStore = JSON.parse(raw);
        if (!Array.isArray(this.memoryStore.userSessions)) {
          this.memoryStore.userSessions = [];
        }
        if (!Array.isArray(this.memoryStore.workTypes)) {
          this.memoryStore.workTypes = [];
        }
        if (!Array.isArray(this.memoryStore.purchaseMuttaiItems)) {
          this.memoryStore.purchaseMuttaiItems = [];
        }
        if (!Array.isArray(this.memoryStore.processingBatches)) {
          this.memoryStore.processingBatches = [];
        }
        if (!Array.isArray(this.memoryStore.processingBatchItems)) {
          this.memoryStore.processingBatchItems = [];
        }
        if (!this.memoryStore.settings) {
          this.memoryStore.settings = { ...DEFAULT_SETTINGS };
        }
      } else {
        this.persist();
      }
    } catch (err) {
      console.warn('Could not load local db file, using in-memory store:', err);
    }
  }

  public persist() {
    try {
      const dir = path.dirname(DATA_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.memoryStore, null, 2), 'utf-8');
    } catch (err) {
      console.warn('Failed to write to db file:', err);
    }
  }

  public async checkPrismaConnection(): Promise<boolean> {
    try {
      if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('securepassword')) {
        this.usePrisma = false;
        return false;
      }
      await prisma.$connect();
      // Verify actual network/Atlas reachability (prisma.$connect alone is lazy)
      await Promise.race([
        prisma.user.findFirst({ select: { id: true } }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('MongoDB Atlas connection check timed out')), 6000)
        ),
      ]);
      this.usePrisma = true;
      console.log('✅ Connected successfully to MongoDB Atlas via Prisma ORM');
      return true;
    } catch (err) {
      console.warn('⚠️ MongoDB Atlas not reachable; running on local ACID data store:', (err as Error).message);
      this.usePrisma = false;
      await prisma.$disconnect().catch(() => {});
      return false;
    }
  }

  public isUsingPrisma(): boolean {
    return this.usePrisma;
  }

  public getRawStore(): IDataStore {
    return this.memoryStore;
  }

  public generateId(): string {
    const timestamp = Math.floor(new Date().getTime() / 1000).toString(16);
    const machineId = Math.floor(Math.random() * 16777215)
      .toString(16)
      .padStart(6, '0');
    const procId = Math.floor(Math.random() * 65535)
      .toString(16)
      .padStart(4, '0');
    const counter = Math.floor(Math.random() * 16777215)
      .toString(16)
      .padStart(6, '0');
    return `${timestamp}${machineId}${procId}${counter}`.toLowerCase().slice(0, 24);
  }
}

export const dbManager = new DBManager();
export default dbManager;
