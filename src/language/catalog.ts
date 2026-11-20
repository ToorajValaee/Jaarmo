import type { Language } from './translations';
export type LocalizedFields = Partial<Record<'name' | 'description' | 'subtitle' | 'tagline' | 'origin' | 'ingredients' | 'weight', string | string[]>>;
export interface LocalizedRecord {
  defaultLanguage?: Language;
  translations?: Partial<Record<Language, LocalizedFields>>;
}
export const CATALOG_FIELDS = ['name', 'description', 'subtitle', 'tagline', 'origin', 'ingredients', 'weight'] as const;
// A migration is idempotent: once translations exist, empty translations stay empty.
export function migrateRecord<T extends LocalizedRecord & { name: string; persianName?: string; description?: string; persianDescription?: string }>(record: T): T & LocalizedRecord {
  if (record.translations) return record;
  const base: LocalizedFields = {};
  for (const field of CATALOG_FIELDS) {
    const value = (record as Record<string, unknown>)[field];
    if (typeof value === 'string' || Array.isArray(value)) base[field] = value as string | string[];
  }
  const fa: LocalizedFields = {};
  if (record.persianName) fa.name = record.persianName;
  if (record.persianDescription) fa.description = record.persianDescription;
  const { persianName: _name, persianDescription: _description, ...rest } = record;
  return { ...rest, defaultLanguage: 'en', translations: { en: base, fa } } as T;
}
export function catalogValue(record: LocalizedRecord | undefined, field: keyof LocalizedFields, lang: Language): string | string[] {
  if (!record) return '';
  const value = record.translations?.[lang]?.[field];
  if (Array.isArray(value) ? value.length : typeof value === 'string' && value.trim()) return value!;
  const fallback = record.translations?.[record.defaultLanguage || 'en']?.[field];
  return fallback ?? '';
}
export function localizeRecord<T extends LocalizedRecord & { name: string; description?: string }>(record: T, lang: Language): T {
  const migrated = migrateRecord(record);
  const result = { ...migrated } as Record<string, unknown>;
  for (const field of CATALOG_FIELDS) {
    if (field in record || Object.values(migrated.translations || {}).some(v => field in v)) {
      result[field] = catalogValue(migrated, field, lang);
    }
  }
  return result as unknown as T;
}
export function catalogBase<T extends LocalizedRecord>(record: T): T & { name: string; description: string; subtitle: string; tagline: string; origin: string; weight: string; ingredients: string[] } {
  const result = { ...record } as Record<string, unknown>;
  for (const field of CATALOG_FIELDS) result[field] = record.translations?.[record.defaultLanguage || 'fa']?.[field] ?? (field === 'ingredients' ? [] : '');
  return result as unknown as T & { name: string; description: string; subtitle: string; tagline: string; origin: string; weight: string; ingredients: string[] };
}
