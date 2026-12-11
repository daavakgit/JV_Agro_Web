import dbManager from '../lib/db.js';
import prisma from '../lib/prisma.js';

export interface BusinessSettingsData {
  id?: string;
  businessName: string;
  tagline: string;
  address: string;
  contactNumber: string;
  email: string;
  currency: string;
  currencySymbol: string;
  dateFormat: string;
  defaultMalePudiRate: number;
  defaultFemaleDailyWage: number;
  payrollWeekStartDay: string;
  processingRates: Record<string, number>;
  expenseCategories: string[];
}

const DEFAULT_SETTINGS: BusinessSettingsData = {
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
  processingRates: {
    Urikkaradhu: 4.5,
    Perikkaradhu: 5.0,
    'Pudi Katra': 5.0,
    Karupatti: 5.5,
    Ambram: 6.0,
    'Muttai Kattudhal': 7.0,
    'Pudi Kattudhal': 5.0,
    'Ambram Pottu Maathudhal': 6.0,
    'Muttai Maathudhal': 5.5,
  },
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
};

export class SettingService {
  async get(): Promise<BusinessSettingsData> {
    if (dbManager.isUsingPrisma()) {
      let record = await prisma.businessSetting.findFirst();
      if (!record) {
        record = await prisma.businessSetting.create({
          data: {
            businessName: DEFAULT_SETTINGS.businessName,
            tagline: DEFAULT_SETTINGS.tagline,
            address: DEFAULT_SETTINGS.address,
            contactNumber: DEFAULT_SETTINGS.contactNumber,
            email: DEFAULT_SETTINGS.email,
            currency: DEFAULT_SETTINGS.currency,
            currencySymbol: DEFAULT_SETTINGS.currencySymbol,
            dateFormat: DEFAULT_SETTINGS.dateFormat,
            defaultMalePudiRate: DEFAULT_SETTINGS.defaultMalePudiRate,
            defaultFemaleDailyWage: DEFAULT_SETTINGS.defaultFemaleDailyWage,
            processingRates: JSON.stringify(DEFAULT_SETTINGS.processingRates),
            expenseCategories: DEFAULT_SETTINGS.expenseCategories,
          },
        });
      }

      let parsedRates: Record<string, number> = {};
      try {
        parsedRates =
          typeof record.processingRates === 'string'
            ? JSON.parse(record.processingRates)
            : record.processingRates;
      } catch (e) {
        parsedRates = DEFAULT_SETTINGS.processingRates;
      }

      return {
        id: record.id,
        businessName: record.businessName,
        tagline: record.tagline,
        address: record.address,
        contactNumber: record.contactNumber,
        email: record.email,
        currency: record.currency,
        currencySymbol: record.currencySymbol,
        dateFormat: record.dateFormat,
        defaultMalePudiRate: record.defaultMalePudiRate,
        defaultFemaleDailyWage: record.defaultFemaleDailyWage,
        payrollWeekStartDay: record.payrollWeekStartDay || 'MONDAY',
        processingRates: parsedRates,
        expenseCategories: record.expenseCategories,
      };
    }

    const store = dbManager.getRawStore();
    if (!store.settings) {
      store.settings = { ...DEFAULT_SETTINGS, id: 'setting_default_1' };
      dbManager.persist();
    }

    let parsedRates: Record<string, number> = {};
    try {
      parsedRates =
        typeof store.settings.processingRates === 'string'
          ? JSON.parse(store.settings.processingRates)
          : store.settings.processingRates || DEFAULT_SETTINGS.processingRates;
    } catch {
      parsedRates = DEFAULT_SETTINGS.processingRates;
    }

    return {
      ...store.settings,
      payrollWeekStartDay: store.settings.payrollWeekStartDay || 'MONDAY',
      processingRates: parsedRates,
    };
  }

  async update(data: Partial<BusinessSettingsData>): Promise<BusinessSettingsData> {
    const stringifiedRates = data.processingRates
      ? JSON.stringify(data.processingRates)
      : undefined;

    if (dbManager.isUsingPrisma()) {
      let record = await prisma.businessSetting.findFirst();
      if (!record) {
        await this.get();
        record = await prisma.businessSetting.findFirst();
      }

      if (record) {
        await prisma.businessSetting.update({
          where: { id: record.id },
          data: {
            ...(data.businessName ? { businessName: data.businessName } : {}),
            ...(data.tagline ? { tagline: data.tagline } : {}),
            ...(data.address ? { address: data.address } : {}),
            ...(data.contactNumber ? { contactNumber: data.contactNumber } : {}),
            ...(data.email ? { email: data.email } : {}),
            ...(data.currency ? { currency: data.currency } : {}),
            ...(data.currencySymbol ? { currencySymbol: data.currencySymbol } : {}),
            ...(data.dateFormat ? { dateFormat: data.dateFormat } : {}),
            ...(data.defaultMalePudiRate !== undefined
              ? { defaultMalePudiRate: Number(data.defaultMalePudiRate) }
              : {}),
            ...(data.defaultFemaleDailyWage !== undefined
              ? { defaultFemaleDailyWage: Number(data.defaultFemaleDailyWage) }
              : {}),
            ...(data.payrollWeekStartDay ? { payrollWeekStartDay: data.payrollWeekStartDay } : {}),
            ...(stringifiedRates ? { processingRates: stringifiedRates } : {}),
            ...(data.expenseCategories ? { expenseCategories: data.expenseCategories } : {}),
          },
        });
      }

      return this.get();
    }

    const store = dbManager.getRawStore();
    store.settings = {
      ...store.settings,
      ...data,
      processingRates: stringifiedRates || store.settings.processingRates,
      updatedAt: new Date().toISOString(),
    };
    dbManager.persist();
    return this.get();
  }
}

export const settingService = new SettingService();
