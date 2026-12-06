import { ShowroomSection } from '../src/components/ShowroomSection';
import { CatalogShop } from '../src/components/jar-builder/CatalogShop';
import { ADMIN_TABS, resolveRoute } from '../src/services/routes';
import { setSnapshot, getShared, legacyData, refreshShared } from '../src/services/sharedData';
import { orderFilters, orderFilterValue } from '../src/services/orderFilters';
import { migrateRecord, localizeRecord, catalogBase } from '../src/language/catalog';
import { saveResource, getLanguageSettings, saveLanguageSettings } from '../src/language/store';
import { LocalizedEditor } from '../src/components/LocalizedEditor';
import { LanguageManager } from '../src/components/LanguageManager';
import { AdminPortal } from '../src/components/AdminPortal';
import { translate } from '../src/language/store';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EasyJarCustomizer } from '../src/components/jar-builder/EasyJarCustomizer';
import { LanguageProvider } from '../src/language/translations';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CatalogManager } from '../src/services/catalogManager';
import { calculateJarPrice, calculatePackagingFillState } from '../src/components/jar-builder/models/ingredients';
import type { IngredientDefinition } from '../src/types/builder';

const storage = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) },
  window: new EventTarget(),
});
let serverDocuments: Record<string,{value:unknown;revision:number}>;
beforeEach(() => {
  serverDocuments=Object.fromEntries(Object.entries({products:[],nuts:[],jars:[],recipes:[],categories:[],languages:{defaultLanguage:'fa',enabled:['fa','en','ar']},resources:{}}).map(([key,value])=>[key,{value,revision:0}]));
  setSnapshot(structuredClone(serverDocuments));
  Object.assign(globalThis,{fetch:async (url:string,init:RequestInit={})=>{
    const key=url.split('/').pop()!;
    if(init.method==='PUT'){const body=JSON.parse(init.body as string);if(body.revision!==serverDocuments[key].revision)return new Response('{}',{status:409});serverDocuments[key]={value:body.value,revision:body.revision+1};return new Response(JSON.stringify(serverDocuments[key]));}
    return new Response(JSON.stringify(serverDocuments));
  }});
});
const nut = { id: 'admin-ingredient', name: 'Admin ingredient', pricePerGram: 20, bulkDensity: 0.5 } as IngredientDefinition;

describe('Admin catalog', () => {
  beforeEach(() => storage.clear());
  it('starts without seeded products, ingredients, jars or recipes', async () => {
    assert.deepEqual(CatalogManager.getProducts(), []);
    assert.deepEqual(CatalogManager.getNuts(), []);
    assert.deepEqual(CatalogManager.getJars(), []);
    assert.deepEqual(CatalogManager.getPrefilledRecipes(), []);
  });
  it('preserves admin records and notifies subscribers', async () => {
    let updates = 0;
    const unsubscribe = CatalogManager.subscribe(() => updates++);
    await CatalogManager.upsertNut(nut);
    assert.equal(CatalogManager.getNuts()[0].id, nut.id);
    assert.equal(updates, 1);
    unsubscribe();
  });
  it('keeps an explicitly emptied catalog empty', async () => {
    await CatalogManager.upsertNut(nut);
    await CatalogManager.deleteNut(nut.id);
    assert.deepEqual(CatalogManager.getNuts(), []);
  });
  it('rejects stale writes and keeps the latest confirmed server data', async () => {
    serverDocuments.nuts={value:[nut],revision:1};
    await assert.rejects(CatalogManager.saveNuts([]), /conflict/);
    // Refresh after conflict supplies the authoritative state rather than overwriting it.
    await new Promise(resolve=>setTimeout(resolve,0));
    assert.equal(CatalogManager.getNuts()[0].id,nut.id);
  });
  it('does not regress confirmed data when an earlier poll finishes late', async () => {
    setSnapshot({...structuredClone(serverDocuments),nuts:{value:[nut],revision:1}});
    await refreshShared();
    assert.equal(CatalogManager.getNuts()[0].id,nut.id);
  });
});

describe('Catalog pricing and packaging', () => {
  it('uses admin prices and density', async () => {
    const result = calculateJarPrice({ basePrice: 100, usableVolumeMl: 400 }, { [nut.id]: 100 }, [nut]);
    assert.equal(result.totalPrice, 2100);
    assert.equal(result.totalVolumeMl, 200);
    assert.equal(result.fillPercent, 50);
  });
  it('does not fall back to static ingredients', async () => {
    const result = calculateJarPrice({ basePrice: 100 }, { pistachio: 100 });
    assert.deepEqual(result.breakdown, []);
    assert.equal(result.totalPrice, 100);
  });
  it('ignores unknown and non-positive ingredients in pricing', async () => {
    const result = calculateJarPrice({ basePrice: 100 }, { [nut.id]: -1, unknown: 100 }, [nut]);
    assert.deepEqual(result.breakdown, []);
  });
  it('detects packaging overflow using volume', async () => {
    const fill = calculatePackagingFillState({ usableVolumeMl: 150 }, { [nut.id]: 100 }, [nut]);
    assert.equal(fill.totalVolumeMl, 200);
    assert.equal(fill.isFull, true);
    assert.equal(fill.remainingVolumeMl, 0);
  });
});

describe('Builder rendering', () => {
  beforeEach(() => { storage.clear(); storage.set('jaarmo_lang', 'en'); });
  const render = () => renderToStaticMarkup(createElement(LanguageProvider, { children: createElement(EasyJarCustomizer, { onBackToSite: () => {} }) }));
  it('offers Mix without displaying fabricated packaging', async () => {
    const html = render();
    assert.match(html, /Jaarmo Mix/);
    assert.doesNotMatch(html, /Artisanal Essential Reserve|Default Packaging/);
  });
  it('keeps packaging and nuts hidden until Mix is selected in every language', async () => {
    await CatalogManager.saveNuts([{ ...nut, name: 'بادام هندی خام', defaultLanguage: 'fa', translations: { fa: {name: 'بادام هندی خام'} } }]);
    await CatalogManager.saveJars([{ id: 'packaging', name: 'کوچک', defaultLanguage: 'fa', translations: {fa: {name: 'کوچک'}}, basePrice: 95000, capacityGrams: 350, usableVolumeMl: 340, tagline: '', description: '' }]);
    for (const lang of ['fa','en','ar']) {
      storage.set('jaarmo_lang', lang);
      const html = render();
      assert.doesNotMatch(html, /بادام هندی خام/);
      assert.doesNotMatch(html, /کوچک/);
      assert.doesNotMatch(html, /The builder is not ready yet/);
    }
  });
  it('starts with products and Mix without the old category section', async () => {
    await CatalogManager.saveNuts([nut]);
    await CatalogManager.saveJars([{ id: 'admin-package', name: 'Admin package', basePrice: 100, capacityGrams: 200, usableVolumeMl: 400, tagline: '', description: '' }]);
    const html = render();
    assert.doesNotMatch(html, /Admin package/);
    assert.doesNotMatch(html, /Admin ingredient/);
    assert.match(html, /Jaarmo Mix/);
    assert.doesNotMatch(html, /Jaarmo Mixed|collectionTitle|دسته‌بندی شیشه‌های جارمو/);
    assert.doesNotMatch(html, /Artisanal Essential Reserve|Royal Persian Reserve/);
  });
});

describe('Admin language', () => {
  const props = { leads: [], onBackToSite: () => {}, onDeleteLead: () => {}, onAddManualLead: () => {} };
  for (const [lang, direction] of [['fa', 'rtl'], ['ar', 'rtl'], ['en', 'ltr']]) {
    it('uses the shared ' + lang + ' language for login and ignores browser authentication flags', async () => {
      storage.clear();
      storage.set('jaarmo_lang', lang);
      Object.assign(globalThis, { sessionStorage: { getItem: () => 'true' } });
      const render = () => renderToStaticMarkup(createElement(LanguageProvider, { children: createElement(AdminPortal, props) }));
      const html = render();
      assert.ok(html.includes(translate('admin.admin.portal', lang as 'fa' | 'ar' | 'en')));
      assert.ok(html.includes('dir="' + direction + '"'));
      assert.doesNotMatch(html, /Products Folder Manifest/);
      Object.assign(globalThis, { sessionStorage: { getItem: () => null } });
      assert.ok(render().includes(translate('admin.admin.portal', lang as 'fa' | 'ar' | 'en')));
    });
  }
  it('translates settings labels without changing asset paths', async () => {
    assert.equal(translate('language.manager', 'fa'), 'مدیریت زبان‌ها');
    assert.equal(translate('language.manager', 'ar'), 'إدارة اللغات');
    assert.equal(translate('public/images/hero-bg.png', 'fa'), 'public/images/hero-bg.png');
  });
});

describe('Localized resources and catalog migration', () => {
  beforeEach(() => { storage.clear(); storage.set('jaarmo_lang', 'en'); });
  it('uses stable resource keys, supports overrides and shows missing keys', async () => {
    assert.equal(translate('product.name', 'en'), 'Name');
    await saveResource('product.name', 'ar', 'اسم خاص');
    assert.equal(translate('product.name', 'ar'), 'اسم خاص');
    await saveResource('product.name', 'ar', '');
    assert.equal(translate('product.name', 'ar'), 'product.name');
    await saveResource('product.name', 'ar', null);
    assert.equal(translate('product.name', 'ar'), 'الاسم');
    assert.equal(translate('unknown.key', 'fa'), 'unknown.key');
    assert.equal(translate('builder.orderRecipe', 'en', { name: 'Harvest' }), 'Order Harvest');
  });
  it('migrates legacy fields once and preserves prices, images and IDs', async () => {
    const old = { id: 'legacy', name: 'Almond', persianName: 'بادام', description: 'Fresh', persianDescription: 'تازه', price: 123, imageUrl: '/my.png' };
    const migrated = migrateRecord(old);
    assert.equal(migrated.defaultLanguage, 'en');
    assert.equal(migrated.translations?.fa?.name, 'بادام');
    assert.equal(localizeRecord(migrated, 'fa').name, 'بادام');
    assert.equal(localizeRecord(migrated, 'ar').name, 'Almond');
    assert.equal(localizeRecord(migrated, 'ar').description, 'Fresh');
    assert.equal(migrated.price, old.price);
    assert.equal(migrated.imageUrl, old.imageUrl);
    assert.deepEqual(migrateRecord(migrated), migrated);
    assert.equal(migrated.persianName, undefined);
  });
  it('falls back per field and preserves translations during edits', async () => {
    const record = catalogBase({ defaultLanguage: 'fa' as const, translations: { fa: { name: 'بادام', description: 'تازه' }, ar: { name: 'لوز', description: '' } } });
    assert.equal(localizeRecord(record, 'ar').name, 'لوز');
    assert.equal(localizeRecord(record, 'ar').description, 'تازه');
    assert.equal(localizeRecord(record, 'en').name, 'بادام');
    const updated = catalogBase({ ...record, translations: { ...record.translations, ar: { name: 'لوز جديد' } } });
    assert.equal(updated.translations.fa?.name, 'بادام');
    assert.equal(updated.name, 'بادام');
  });
  it('imports legacy catalog fields without modifying the browser backup', async () => {
    const original=JSON.stringify([{id:'x',name:'Old',persianName:'قدیمی',price:50}]);
    storage.set('jaarmo_catalog_products_v2',original);
    await CatalogManager.saveProducts(legacyData().documents.products as any);
    assert.equal(CatalogManager.getProducts()[0].translations?.fa?.name,'قدیمی');
    assert.equal(getShared<any[]>('products')[0].price,50);
    assert.equal(storage.get('jaarmo_catalog_products_v2'),original);
  });
  it('keeps the default language enabled and retains disabled language resources', async () => {
    await saveLanguageSettings({ defaultLanguage: 'fa', enabled: ['en'] });
    assert.deepEqual([...getLanguageSettings().enabled].sort(), ['en', 'fa']);
    await saveResource('product.name', 'ar', 'محفوظ');
    assert.equal(translate('product.name', 'ar'), 'محفوظ');
  });
  it('uses language tabs with neutral field labels and no mandatory English/Persian fields', async () => {
    const html = renderToStaticMarkup(createElement(LanguageProvider, { children: createElement(LocalizedEditor, {
      value: { defaultLanguage: 'en', translations: { en: { name: 'Almond' } } }, onChange: () => {}, fields: ['name', 'description'],
    }) }));
    assert.match(html, /role="tablist"/);
    assert.match(html, /العربية/);
    assert.match(html, /Name/);
    assert.doesNotMatch(html, /English Name|Persian Name/);
  });
  it('shows searchable resource keys in the language manager', async () => {
    const html = renderToStaticMarkup(createElement(LanguageProvider, { children: createElement(LanguageManager) }));
    assert.match(html, /Language Manager/);
    assert.match(html, /product.name/);
    assert.match(html, /Search resource keys/);
  });
  it('does not show the dashboard based on a browser authentication flag', async () => {
    Object.assign(globalThis, { sessionStorage: { getItem: () => 'true' } });
    const html = renderToStaticMarkup(createElement(LanguageProvider, { children: createElement(AdminPortal, {
      leads: [], onBackToSite: () => {}, onDeleteLead: () => {}, onAddManualLead: () => {},
    }) }));
    assert.doesNotMatch(html, /Jaarmo Daily|Jaarmo Active|Jaarmo Break|Brand &amp; Settings/);
    assert.match(html, /Admin Portal/);
    assert.doesNotMatch(html, /Language Manager|All orders|\.env|placeholder="admin"/);
  });
});

describe('Order filter data', () => {
  it('only creates options represented by real orders', async () => {
    const t = (key: string) => translate(key, 'en');
    assert.deepEqual(orderFilters([], t), [{ id: 'all', label: 'All orders' }]);
    const records = [{ orderType: 'custom_jar', variantInterest: 'Custom order' }, { orderType: 'custom_jar', variantInterest: 'Another order' }, { orderCategory: 'customer-defined', variantInterest: 'Harvest' }] as import('../src/types').LeadSubmission[];
    assert.deepEqual(orderFilters(records, t), [{ id: 'all', label: 'All orders' }, { id: 'custom_jar', label: 'Custom mix' }, { id: 'customer-defined', label: 'customer-defined' }]);
    assert.equal(orderFilterValue(records[0]), 'custom_jar');
  });
});

 describe('Admin routes', () => {
  it('retains each admin tab and supports legacy links', () => {
    for (const tab of ADMIN_TABS) {
      assert.equal(resolveRoute('/admin/' + tab), '/admin/' + tab);
      assert.equal(resolveRoute('/', '#/admin/' + tab), '/admin/' + tab);
    }
    assert.equal(resolveRoute('/admin'), '/admin/dashboard');
    assert.equal(resolveRoute('/admin/unknown'), '/admin/dashboard');
    assert.equal(resolveRoute('/admin/nuts/'), '/admin/nuts');
    assert.equal(resolveRoute('/', '#build'), '/build');
    assert.equal(resolveRoute('/build'), '/build');
    assert.equal(resolveRoute('/account'), '/account');
    assert.equal(resolveRoute('/gallery/'),'/gallery');
    for(const section of ['orders','payments','addresses']) assert.equal(resolveRoute('/account/'+section),'/account/'+section);
    assert.equal(resolveRoute('/account/unknown'),'/account');
  });
});

 describe('Showroom and catalog purchases',()=>{
  const product={id:'daily',name:'Daily jar',slug:'daily',price:1665000,ingredients:['Cashew','Fig'],subtitle:'',tagline:'',description:'',origin:'',weight:'340',accentColor:'#fff'};
  it('shows ingredients without showroom prices or image panels',async()=>{
    storage.set('jaarmo_lang','en');await CatalogManager.saveProducts([product]);
    const html=renderToStaticMarkup(createElement(ShowroomSection));
    assert.match(html,/Cashew · Fig/);assert.doesNotMatch(html,/1,665,000|1665000|shadow-inner|border-white/);
  });
  it('offers actual showroom products even without custom ingredients or packaging',async()=>{
    storage.set('jaarmo_lang','en');await CatalogManager.saveProducts([product,{...product,id:'break',name:'Break jar',price:0}]);
    const html=renderToStaticMarkup(createElement(LanguageProvider,{children:createElement(CatalogShop)}));
    assert.match(html,/Daily jar/);assert.match(html,/Buy this jar/);assert.match(html,/Currently unavailable/);
    const builder=renderToStaticMarkup(createElement(EasyJarCustomizer,{onBackToSite:()=>{}}));
    assert.match(builder,/Daily jar/);assert.doesNotMatch(builder,/Jaarmo Single/);
  });
});
