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
const nut = { id: 'admin-ingredient', name: 'Admin ingredient', pricePerGram: 20, bulkDensity: 0.5 } as IngredientDefinition;

describe('Admin catalog', () => {
  beforeEach(() => storage.clear());
  it('starts without seeded products, ingredients, jars or recipes', () => {
    assert.deepEqual(CatalogManager.getProducts(), []);
    assert.deepEqual(CatalogManager.getNuts(), []);
    assert.deepEqual(CatalogManager.getJars(), []);
    assert.deepEqual(CatalogManager.getPrefilledRecipes(), []);
  });
  it('preserves admin records and notifies subscribers', () => {
    let updates = 0;
    const unsubscribe = CatalogManager.subscribe(() => updates++);
    CatalogManager.upsertNut(nut);
    assert.equal(CatalogManager.getNuts()[0].id, nut.id);
    assert.equal(updates, 1);
    unsubscribe();
  });
  it('keeps an explicitly emptied catalog empty', () => {
    CatalogManager.upsertNut(nut);
    CatalogManager.deleteNut(nut.id);
    assert.deepEqual(CatalogManager.getNuts(), []);
  });
});

describe('Catalog pricing and packaging', () => {
  it('uses admin prices and density', () => {
    const result = calculateJarPrice({ basePrice: 100, usableVolumeMl: 400 }, { [nut.id]: 100 }, [nut]);
    assert.equal(result.totalPrice, 2100);
    assert.equal(result.totalVolumeMl, 200);
    assert.equal(result.fillPercent, 50);
  });
  it('does not fall back to static ingredients', () => {
    const result = calculateJarPrice({ basePrice: 100 }, { pistachio: 100 });
    assert.deepEqual(result.breakdown, []);
    assert.equal(result.totalPrice, 100);
  });
  it('ignores unknown and non-positive ingredients in pricing', () => {
    const result = calculateJarPrice({ basePrice: 100 }, { [nut.id]: -1, unknown: 100 }, [nut]);
    assert.deepEqual(result.breakdown, []);
  });
  it('detects packaging overflow using volume', () => {
    const fill = calculatePackagingFillState({ usableVolumeMl: 150 }, { [nut.id]: 100 }, [nut]);
    assert.equal(fill.totalVolumeMl, 200);
    assert.equal(fill.isFull, true);
    assert.equal(fill.remainingVolumeMl, 0);
  });
});

describe('Builder rendering', () => {
  beforeEach(() => { storage.clear(); storage.set('jaarmo_lang', 'en'); });
  const render = () => renderToStaticMarkup(createElement(LanguageProvider, { children: createElement(EasyJarCustomizer, { onBackToSite: () => {} }) }));
  it('shows an empty state instead of a fabricated product', () => {
    const html = render();
    assert.match(html, /The builder is not ready yet/);
    assert.doesNotMatch(html, /Artisanal Essential Reserve|Default Packaging/);
  });
  it('renders admin packaging without seeded recipes or preselected ingredients', () => {
    CatalogManager.saveNuts([nut]);
    CatalogManager.saveJars([{ id: 'admin-package', name: 'Admin package', basePrice: 100, capacityGrams: 200, usableVolumeMl: 400, tagline: '', description: '' }]);
    const html = render();
    assert.match(html, /Admin package/);
    assert.match(html, /Admin ingredient/);
    assert.doesNotMatch(html, /Artisanal Essential Reserve|Royal Persian Reserve/);
  });
});

describe('Admin language', () => {
  const props = { leads: [], onBackToSite: () => {}, onDeleteLead: () => {}, onAddManualLead: () => {} };
  for (const [lang, title, direction] of [['fa', 'مدیریت جارمو', 'rtl'], ['ar', 'إدارة جارمو', 'rtl'], ['en', 'Jaarmo Admin', 'ltr']]) {
    it('uses the shared ' + lang + ' language for dashboard and login', () => {
      storage.clear();
      storage.set('jaarmo_lang', lang);
      Object.assign(globalThis, { sessionStorage: { getItem: () => 'true' } });
      const render = () => renderToStaticMarkup(createElement(LanguageProvider, { children: createElement(AdminPortal, props) }));
      const html = render();
      assert.ok(html.includes(title));
      assert.ok(html.includes('dir="' + direction + '"'));
      assert.doesNotMatch(html, /Products Folder Manifest/);
      Object.assign(globalThis, { sessionStorage: { getItem: () => null } });
      assert.ok(render().includes(translate('admin.admin.portal', lang as 'fa' | 'ar' | 'en')));
    });
  }
  it('translates settings labels without changing asset paths', () => {
    assert.equal(translate('language.manager', 'fa'), 'مدیریت زبان‌ها');
    assert.equal(translate('language.manager', 'ar'), 'إدارة اللغات');
    assert.equal(translate('public/images/hero-bg.png', 'fa'), 'public/images/hero-bg.png');
  });
});

describe('Localized resources and catalog migration', () => {
  beforeEach(() => { storage.clear(); storage.set('jaarmo_lang', 'en'); });
  it('uses stable resource keys, supports overrides and shows missing keys', () => {
    assert.equal(translate('product.name', 'en'), 'Name');
    saveResource('product.name', 'ar', 'اسم خاص');
    assert.equal(translate('product.name', 'ar'), 'اسم خاص');
    saveResource('product.name', 'ar', '');
    assert.equal(translate('product.name', 'ar'), 'product.name');
    saveResource('product.name', 'ar', null);
    assert.equal(translate('product.name', 'ar'), 'الاسم');
    assert.equal(translate('unknown.key', 'fa'), 'unknown.key');
    assert.equal(translate('builder.orderRecipe', 'en', { name: 'Harvest' }), 'Order Harvest');
  });
  it('migrates legacy fields once and preserves prices, images and IDs', () => {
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
  it('falls back per field and preserves translations during edits', () => {
    const record = catalogBase({ defaultLanguage: 'fa' as const, translations: { fa: { name: 'بادام', description: 'تازه' }, ar: { name: 'لوز', description: '' } } });
    assert.equal(localizeRecord(record, 'ar').name, 'لوز');
    assert.equal(localizeRecord(record, 'ar').description, 'تازه');
    assert.equal(localizeRecord(record, 'en').name, 'بادام');
    const updated = catalogBase({ ...record, translations: { ...record.translations, ar: { name: 'لوز جديد' } } });
    assert.equal(updated.translations.fa?.name, 'بادام');
    assert.equal(updated.name, 'بادام');
  });
  it('persists migrations without changing existing catalog storage keys', () => {
    storage.set('jaarmo_catalog_products_v2', JSON.stringify([{ id: 'x', name: 'Old', persianName: 'قدیمی', price: 50 }]));
    assert.equal(CatalogManager.getProducts()[0].translations?.fa?.name, 'قدیمی');
    assert.ok(JSON.parse(storage.get('jaarmo_catalog_products_v2')!)[0].translations);
    assert.equal(CatalogManager.getProducts()[0].price, 50);
  });
  it('keeps the default language enabled and retains disabled language resources', () => {
    saveLanguageSettings({ defaultLanguage: 'fa', enabled: ['en'] });
    assert.deepEqual(getLanguageSettings().enabled, ['en', 'fa']);
    saveResource('product.name', 'ar', 'محفوظ');
    assert.equal(translate('product.name', 'ar'), 'محفوظ');
  });
  it('uses language tabs with neutral field labels and no mandatory English/Persian fields', () => {
    const html = renderToStaticMarkup(createElement(LanguageProvider, { children: createElement(LocalizedEditor, {
      value: { defaultLanguage: 'en', translations: { en: { name: 'Almond' } } }, onChange: () => {}, fields: ['name', 'description'],
    }) }));
    assert.match(html, /role="tablist"/);
    assert.match(html, /العربية/);
    assert.match(html, /Name/);
    assert.doesNotMatch(html, /English Name|Persian Name/);
  });
  it('shows searchable resource keys in the language manager', () => {
    const html = renderToStaticMarkup(createElement(LanguageProvider, { children: createElement(LanguageManager) }));
    assert.match(html, /Language Manager/);
    assert.match(html, /product.name/);
    assert.match(html, /Search resource keys/);
  });
  it('does not invent collections in an empty admin', () => {
    Object.assign(globalThis, { sessionStorage: { getItem: () => 'true' } });
    const html = renderToStaticMarkup(createElement(LanguageProvider, { children: createElement(AdminPortal, {
      leads: [], onBackToSite: () => {}, onDeleteLead: () => {}, onAddManualLead: () => {},
    }) }));
    assert.doesNotMatch(html, /Jaarmo Daily|Jaarmo Active|Jaarmo Break|Brand &amp; Settings/);
    assert.match(html, /Language Manager/);
    assert.match(html, /All orders/);
  });
});

describe('Order filter data', () => {
  it('only creates options represented by real orders', () => {
    const t = (key: string) => translate(key, 'en');
    assert.deepEqual(orderFilters([], t), [{ id: 'all', label: 'All orders' }]);
    const records = [{ orderType: 'custom_jar', variantInterest: 'Custom order' }, { orderType: 'custom_jar', variantInterest: 'Another order' }, { orderCategory: 'customer-defined', variantInterest: 'Harvest' }] as import('../src/types').LeadSubmission[];
    assert.deepEqual(orderFilters(records, t), [{ id: 'all', label: 'All orders' }, { id: 'custom_jar', label: 'Custom mix' }, { id: 'customer-defined', label: 'customer-defined' }]);
    assert.equal(orderFilterValue(records[0]), 'custom_jar');
  });
});
