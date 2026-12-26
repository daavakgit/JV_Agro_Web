import { en, type TranslationDict } from './en';
import { ta } from './ta';

export type Language = 'en' | 'ta';

export const DICTIONARIES: Record<Language, TranslationDict> = {
  en,
  ta,
};

type NestedKeyOf<ObjectType extends object> = {
  [Key in keyof ObjectType & string]: ObjectType[Key] extends object
    ? `${Key}.${NestedKeyOf<ObjectType[Key]>}`
    : Key;
}[keyof ObjectType & string];

export type TranslationKey = NestedKeyOf<TranslationDict>;

function getByPath(obj: any, path: string): string | undefined {
  const parts = path.split('.');
  let curr = obj;
  for (const p of parts) {
    if (curr && typeof curr === 'object' && p in curr) {
      curr = curr[p];
    } else {
      return undefined;
    }
  }
  return typeof curr === 'string' ? curr : undefined;
}

export function translate(
  lang: Language,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  const raw =
    getByPath(DICTIONARIES[lang], key) ??
    getByPath(DICTIONARIES.en, key) ??
    key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, k) =>
    params[k] !== undefined ? String(params[k]) : `{${k}}`
  );
}

export function translateStatus(lang: Language, status?: string): string {
  const s = (status || '').toUpperCase();
  if (s === 'PAID') return translate(lang, 'common.paid');
  if (s === 'PARTIAL') return translate(lang, 'common.partial');
  if (s === 'PENDING' || s === 'PENDING_DEDUCTION') return translate(lang, 'common.pending');
  if (s === 'SETTLED') return translate(lang, 'common.settled');
  if (s === 'ACTIVE') return translate(lang, 'common.active');
  if (s === 'INACTIVE') return translate(lang, 'common.inactive');
  if (s === 'ARCHIVED') return translate(lang, 'common.archived');
  if (s === 'COMPLETED') return translate(lang, 'common.completed');
  if (s === 'IN_PROGRESS' || s === 'IN PROGRESS') return translate(lang, 'common.inProgress');
  if (s === 'CREATED') return translate(lang, 'common.created');
  return status || '-';
}

export function translateStage(lang: Language, stage?: string): string {
  const key = (stage || '').trim().toLowerCase();
  if (key === 'urikkaradhu') return translate(lang, 'stages.urikkaradhu');
  if (key === 'perikkaradhu') return translate(lang, 'stages.perikkaradhu');
  if (key === 'pudi katra' || key === 'pudi kattudhal') return translate(lang, 'stages.pudiKatra');
  if (key === 'karupatti' || key === 'karuppatti') return translate(lang, 'stages.karupatti');
  if (key === 'ambram' || key === 'ambram pottu maathudhal') return translate(lang, 'stages.ambram');
  if (key === 'muttai kattudhal') return translate(lang, 'stages.muttaiKattudhal');
  if (key === 'muttai maathudhal') return translate(lang, 'stages.muttaiMaathudhal');
  if (key === 'purchased') return translate(lang, 'stages.purchased');
  if (key === 'stored in warehouse') return translate(lang, 'stages.storedInWarehouse');
  if (key === 'ready for sale') return translate(lang, 'stages.readyForSale');
  if (key === 'sold') return translate(lang, 'stages.sold');
  if (key === 'batch created') return translate(lang, 'stages.batchCreated');
  return stage || '-';
}

export function translateMethod(lang: Language, method?: string): string {
  const m = (method || 'CASH').toUpperCase();
  if (m === 'UPI') return translate(lang, 'common.upi');
  if (m === 'BANK_TRANSFER' || m === 'BANK') return translate(lang, 'common.bankTransfer');
  if (m === 'CHEQUE') return translate(lang, 'common.cheque');
  return translate(lang, 'common.cash');
}

export function translateRole(lang: Language, role?: string): string {
  const r = (role || '').toUpperCase();
  if (r === 'ADMIN') return translate(lang, 'common.roleAdmin');
  if (r === 'WORKER') return translate(lang, 'common.roleWorker');
  return translate(lang, 'common.roleStaff');
}

export function translateWageType(lang: Language, wageType?: string): string {
  if (wageType === 'PUDI_COUNT') return translate(lang, 'common.pieceRate');
  if (wageType === 'DAILY_WAGE') return translate(lang, 'common.dailyWage');
  return translate(lang, 'common.customRate');
}

export function translateWorkerCategory(lang: Language, workerType?: string): string {
  const c = (workerType || '').toUpperCase();
  if (c === 'MALE') return translate(lang, 'common.male');
  if (c === 'FEMALE') return translate(lang, 'common.female');
  return translate(lang, 'common.other');
}

