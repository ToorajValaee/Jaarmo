import { getShared, saveShared, subscribeShared } from '../services/sharedData';
import resources from './resources.json';
import type { Language } from './translations';
const CODES: Language[] = ['fa', 'en', 'ar'];
export const RESOURCE_KEYS = [...new Set(Object.values(resources).flatMap(Object.keys))].sort();
export type LanguageSettings = { defaultLanguage: Language; enabled: Language[] };
function read<T>(key: string, fallback: T): T {
  return getShared<T>(key === 'jaarmo_languages' ? 'languages' : 'resources') || fallback;
}
export function getLanguageSettings(): LanguageSettings {
  const saved = read<Partial<LanguageSettings>>('jaarmo_languages', {});
  const defaultLanguage = CODES.includes(saved.defaultLanguage!) ? saved.defaultLanguage! : 'fa';
  const enabled = CODES.filter(code => Array.isArray(saved.enabled) ? saved.enabled.includes(code) : true);
  return { defaultLanguage, enabled: [...new Set([...enabled, defaultLanguage])] };
}
export async function saveLanguageSettings(settings: LanguageSettings) {
  await saveShared('languages', { ...settings, enabled: [...new Set([...settings.enabled, settings.defaultLanguage])] });
}
export function getResource(key: string, lang: Language): string {
  const overrides = read<Partial<Record<Language, Record<string, string>>>>('jaarmo_resource_overrides', {});
  const value = overrides[lang]?.[key] ?? (resources[lang] as Record<string, string>)[key];
  return typeof value === 'string' ? value : '';
}
export function translate(key: string, lang: Language, params: Record<string, string | number> = {}): string {
  const text = getResource(key, lang).trim() || key;
  return text.replace(/\{(\w+)\}/g, (token, name) => params[name] === undefined ? token : String(params[name]));
}
export async function saveResource(key: string, lang: Language, value: string | null) {
  const overrides = read<Partial<Record<Language, Record<string, string>>>>('jaarmo_resource_overrides', {});
  const values = { ...overrides[lang] };
  if (value === null) delete values[key]; else values[key] = value;
  await saveShared('resources', { ...overrides, [lang]: values });
}
export const subscribeLanguages = subscribeShared;
