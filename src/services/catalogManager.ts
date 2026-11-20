import { migrateRecord } from '../language/catalog';
import type { IngredientDefinition, JarDefinition, PrefilledRecipe } from '../types/builder';
import type { ProductVariant } from '../types';

const PRODUCTS_STORAGE_KEY = 'jaarmo_catalog_products_v2';
const NUTS_STORAGE_KEY = 'jaarmo_catalog_nuts_v2';
const JARS_STORAGE_KEY = 'jaarmo_catalog_jars_v2';
const RECIPES_STORAGE_KEY = 'jaarmo_catalog_recipes_v2';
const CATALOG_UPDATED_EVENT = 'jaarmo_catalog_updated';

export const CatalogManager = {
  // ----------------------------------------------------
  // PRODUCTS & PACKAGES
  // ----------------------------------------------------
  getProducts(): ProductVariant[] {
    try {
      const saved = localStorage.getItem(PRODUCTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const migrated = parsed.map(record => migrateRecord(record));
          if (JSON.stringify(migrated) !== saved) {
            try { localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(migrated)); } catch { /* Keep records readable if storage is full. */ }
          }
          return migrated;
        }
      }
    } catch (e) {
      console.warn('Error reading products from storage:', e);
    }
    // Return empty array by default so production has 0 mock products until admin populates it
    return [];
  },

  saveProducts(products: ProductVariant[]): void {
    try {
      localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
      window.dispatchEvent(new Event(CATALOG_UPDATED_EVENT));
    } catch (e) {
      console.error('Error saving products:', e);
    }
  },

  upsertProduct(product: ProductVariant): void {
    const list = this.getProducts();
    const index = list.findIndex(p => p.id === product.id);
    if (index >= 0) {
      list[index] = product;
    } else {
      list.push(product);
    }
    this.saveProducts(list);
  },

  deleteProduct(id: string): void {
    const list = this.getProducts().filter(p => p.id !== id);
    this.saveProducts(list);
  },

  // ----------------------------------------------------
  // NUTS & INGREDIENTS
  // ----------------------------------------------------
  getNuts(): IngredientDefinition[] {
    try {
      const saved = localStorage.getItem(NUTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const migrated = parsed.map(record => migrateRecord(record));
          if (JSON.stringify(migrated) !== saved) {
            try { localStorage.setItem(NUTS_STORAGE_KEY, JSON.stringify(migrated)); } catch { /* Keep records readable if storage is full. */ }
          }
          return migrated;
        }
      }
    } catch (e) {
      console.warn('Error reading nuts from storage:', e);
    }
    // Return empty array by default so production has 0 mock nuts until admin populates it
    return [];
  },

  saveNuts(nuts: IngredientDefinition[]): void {
    try {
      localStorage.setItem(NUTS_STORAGE_KEY, JSON.stringify(nuts));
      window.dispatchEvent(new Event(CATALOG_UPDATED_EVENT));
    } catch (e) {
      console.error('Error saving nuts:', e);
    }
  },

  upsertNut(nut: IngredientDefinition): void {
    const list = this.getNuts();
    const index = list.findIndex(n => n.id === nut.id);
    if (index >= 0) {
      list[index] = nut;
    } else {
      list.push(nut);
    }
    this.saveNuts(list);
  },

  deleteNut(id: string): void {
    const list = this.getNuts().filter(n => n.id !== id);
    this.saveNuts(list);
  },


  // ----------------------------------------------------
  // ----------------------------------------------------
  // JAR VESSELS & PACKAGING
  // ----------------------------------------------------
  getJars(): JarDefinition[] {
    try {
      const saved = localStorage.getItem(JARS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const migrated = parsed.map(record => migrateRecord(record));
          if (JSON.stringify(migrated) !== saved) {
            try { localStorage.setItem(JARS_STORAGE_KEY, JSON.stringify(migrated)); } catch { /* Keep records readable if storage is full. */ }
          }
          return migrated;
        }
      }
    } catch (e) {
      console.warn('Error reading jars from storage:', e);
    }
    // In production, starts empty until entered by Admin
    return [];
  },

  saveJars(jars: JarDefinition[]): void {
    try {
      localStorage.setItem(JARS_STORAGE_KEY, JSON.stringify(jars));
      window.dispatchEvent(new Event(CATALOG_UPDATED_EVENT));
    } catch (e) {
      console.error('Error saving jars:', e);
    }
  },

  upsertJar(jar: JarDefinition): void {
    const list = this.getJars();
    const index = list.findIndex(j => j.id === jar.id);
    if (index >= 0) {
      list[index] = jar;
    } else {
      list.push(jar);
    }
    this.saveJars(list);
  },

  deleteJar(id: string): void {
    const list = this.getJars().filter(j => j.id !== id);
    this.saveJars(list);
  },

  // ----------------------------------------------------
  // NUT CATEGORIES MANAGEMENT
  // ----------------------------------------------------
  getCategories(): string[] {
    try {
      const saved = localStorage.getItem('jaarmo_catalog_categories_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Error reading categories from storage:', e);
    }
    return [];
  },

  saveCategories(categories: string[]): void {
    try {
      localStorage.setItem('jaarmo_catalog_categories_v2', JSON.stringify(categories));
      window.dispatchEvent(new Event(CATALOG_UPDATED_EVENT));
    } catch (e) {
      console.error('Error saving categories:', e);
    }
  },

  addCategory(category: string): void {
    const clean = category.trim();
    if (!clean) return;
    const list = this.getCategories();
    if (!list.includes(clean)) {
      list.push(clean);
      this.saveCategories(list);
    }
  },

  deleteCategory(category: string): void {
    const list = this.getCategories().filter(c => c !== category);
    this.saveCategories(list);
  },

  // ----------------------------------------------------
  // PREFILLED RECIPES
  // ----------------------------------------------------
  getPrefilledRecipes(): PrefilledRecipe[] {
    try {
      const saved = localStorage.getItem(RECIPES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const migrated = parsed.map(record => migrateRecord(record));
          if (JSON.stringify(migrated) !== saved) {
            try { localStorage.setItem(RECIPES_STORAGE_KEY, JSON.stringify(migrated)); } catch { /* Keep records readable if storage is full. */ }
          }
          return migrated;
        }
      }
    } catch (e) {
      console.warn('Error reading recipes from storage:', e);
    }
    return [];
  },

  savePrefilledRecipes(recipes: PrefilledRecipe[]): void {
    try {
      localStorage.setItem(RECIPES_STORAGE_KEY, JSON.stringify(recipes));
      window.dispatchEvent(new Event(CATALOG_UPDATED_EVENT));
    } catch (e) {
      console.error('Error saving recipes:', e);
    }
  },

  upsertPrefilledRecipe(recipe: PrefilledRecipe): void {
    const list = this.getPrefilledRecipes();
    const index = list.findIndex(r => r.id === recipe.id);
    if (index >= 0) {
      list[index] = recipe;
    } else {
      list.push(recipe);
    }
    this.savePrefilledRecipes(list);
  },

  deletePrefilledRecipe(id: string): void {
    const list = this.getPrefilledRecipes().filter(r => r.id !== id);
    this.savePrefilledRecipes(list);
  },

  // ----------------------------------------------------
  // REACTIVE SUBSCRIPTION
  // ----------------------------------------------------
  subscribe(callback: () => void): () => void {
    const handler = () => callback();
    window.addEventListener(CATALOG_UPDATED_EVENT, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(CATALOG_UPDATED_EVENT, handler);
      window.removeEventListener('storage', handler);
    };
  }
};
