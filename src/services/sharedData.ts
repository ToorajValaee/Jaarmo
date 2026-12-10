import { migrateRecord } from '../language/catalog';
import type { LeadSubmission } from '../types';

type Entry = { value: unknown; revision: number };
type Snapshot = Record<string, Entry>;
const initial = () => Object.fromEntries(Object.entries({ products: [], nuts: [], jars: [], recipes: [], categories: [], gallery: [], gallerySettings: {rows:5}, socials: {}, appearance: { heroBackgroundUrl: '', heroMobileBackgroundUrl: '', heroBackgroundOpacity: 65, heroBackgroundFit: 'cover', heroTextEnabled: true, logoUrl: '' }, languages: { defaultLanguage: 'fa', enabled: ['fa','en','ar'] }, resources: {} }).map(([key,value])=>[key,{value,revision:0}]));
let snapshot: Snapshot = initial();
let writeQueue = Promise.resolve();
const event = 'jaarmo_shared_updated';
export function setSnapshot(value: Snapshot) { snapshot = value; window.dispatchEvent(new Event(event)); }
export function getShared<T>(key: string): T { return snapshot[key]?.value as T; }
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...init });
  if (!response.ok) {
    const error = Object.assign(new Error(response.status === 409 ? 'conflict' : response.status === 401 ? 'unauthorized' : 'save_failed'), { status: response.status });
    throw error;
  }
  return response.json();
}
export async function refreshShared() {
  const incoming = await api<Snapshot>('/api/state');
  // A poll that started before a save must not roll the confirmed state backwards.
  for (const [key,entry] of Object.entries(snapshot)) if(incoming[key] && incoming[key].revision < entry.revision) incoming[key]=entry;
  setSnapshot(incoming);
}
export function subscribeShared(callback: () => void) { window.addEventListener(event,callback); return () => window.removeEventListener(event,callback); }
export function saveShared(key: string, value: unknown): Promise<void> {
  const revision = snapshot[key]?.revision ?? 0;
  // Serialize writes in this browser and reject conflicting revisions from other browsers.
  const task = writeQueue.then(async () => {
    const entry = await api<Entry>('/api/state/' + key, { method: 'PUT', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ value, revision }) });
    snapshot = { ...snapshot, [key]: entry }; window.dispatchEvent(new Event(event));
  });
  writeQueue = task.catch(async () => { try { await refreshShared(); } catch { /* Keep the last confirmed server state. */ } });
  return task;
}
export async function createLead(lead: LeadSubmission) {
  const path=['custom_jar','prefilled_jar','single_nut_jar'].includes(lead.orderType || '')?'/api/orders':'/api/inquiries';
  return api<LeadSubmission>(path, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(lead) });
}
export async function fetchLeads() {
  const [orders,inquiries]=await Promise.all([api<LeadSubmission[]>('/api/orders'),api<LeadSubmission[]>('/api/inquiries')]);
  return [...orders,...inquiries].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));
}
export async function deleteLead(id: string) { await api('/api/leads/'+encodeURIComponent(id),{method:'DELETE',headers:{'Content-Type':'application/json'}}); }
export async function uploadImage(file: Blob) { return (await api<{url:string}>('/api/uploads',{method:'POST',headers:{'Content-Type':file.type},body:file})).url; }
export async function uploadCustomerLabelImage(file: Blob) { return (await api<{key:string}>('/api/customer/label-image',{method:'POST',headers:{'Content-Type':file.type},body:file})).key; }
const legacyKeys: Record<string,string> = { products:'jaarmo_catalog_products_v2', nuts:'jaarmo_catalog_nuts_v2', jars:'jaarmo_catalog_jars_v2', recipes:'jaarmo_catalog_recipes_v2', categories:'jaarmo_catalog_categories_v2', languages:'jaarmo_languages', resources:'jaarmo_resource_overrides' };
export function legacyData() {
  const documents: Record<string,unknown> = {};
  for (const [key,storageKey] of Object.entries(legacyKeys)) {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const value = JSON.parse(raw);
      if(key==='languages') {
        const defaultLanguage=['fa','en','ar'].includes(value.defaultLanguage)?value.defaultLanguage:'fa';
        documents[key]={defaultLanguage,enabled:[...new Set([...(Array.isArray(value.enabled)?value.enabled.filter((code:string)=>['fa','en','ar'].includes(code)):['fa','en','ar']),defaultLanguage])]};
      } else documents[key]=Array.isArray(value) && key!=='categories' ? value.map(migrateRecord) : value;
    }
  }
  const leads = JSON.parse(localStorage.getItem('jaarmo_leads') || '[]') as LeadSubmission[];
  return {documents,leads};
}
export function hasLegacyData() {
  try { const data=legacyData(); return Object.values(data.documents).some(v=>Array.isArray(v)?v.length:Boolean(v && Object.keys(v).length)) || data.leads.length>0; } catch { return false; }
}
export async function importLegacyData() {
  let id=localStorage.getItem('jaarmo_import_id');
  if(!id) { id=crypto.randomUUID(); localStorage.setItem('jaarmo_import_id',id); }
  await api('/api/import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,...legacyData()})});
  await refreshShared();
  // Original local records remain intact as a backup.
}
