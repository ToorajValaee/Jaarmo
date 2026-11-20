import resources from './resources.json';
import type { Language } from './translations';
const EVENT = 'jaarmo_languages_updated';
const CODES: Language[] = ['fa', 'en', 'ar'];
export const RESOURCE_KEYS = [...new Set(Object.values(resources).flatMap(Object.keys))].sort();
export type LanguageSettings = { defaultLanguage: Language; enabled: Language[] };
function read<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); const parsed = value ? JSON.parse(value) : fallback; return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : fallback; } catch { return fallback; }
}
export function getLanguageSettings(): LanguageSettings {
  const saved = read<Partial<LanguageSettings>>('jaarmo_languages', {});
  const defaultLanguage = CODES.includes(saved.defaultLanguage!) ? saved.defaultLanguage! : 'fa';
  const enabled = CODES.filter(code => Array.isArray(saved.enabled) ? saved.enabled.includes(code) : true);
  return { defaultLanguage, enabled: [...new Set([...enabled, defaultLanguage])] };
}
export function saveLanguageSettings(settings: LanguageSettings) {
  localStorage.setItem('jaarmo_languages', JSON.stringify(settings));
  window.dispatchEvent(new Event(EVENT));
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
export function saveResource(key: string, lang: Language, value: string | null) {
  const overrides = read<Partial<Record<Language, Record<string, string>>>>('jaarmo_resource_overrides', {});
  const values = { ...overrides[lang] };
  if (value === null) delete values[key]; else values[key] = value;
  overrides[lang] = values;
  localStorage.setItem('jaarmo_resource_overrides', JSON.stringify(overrides));
  window.dispatchEvent(new Event(EVENT));
}
export function subscribeLanguages(callback: () => void) {
  window.addEventListener(EVENT, callback); window.addEventListener('storage', callback);
  return () => { window.removeEventListener(EVENT, callback); window.removeEventListener('storage', callback); };
}
