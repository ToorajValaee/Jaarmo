import { migrateRecord } from '../language/catalog';
import type { IngredientDefinition, JarDefinition, PrefilledRecipe } from '../types/builder';
import type { ProductVariant } from '../types';
import { getShared, saveShared, subscribeShared } from './sharedData';

export const CatalogManager = {
  getProducts(): ProductVariant[] { return (getShared<ProductVariant[]>('products') || []).map(record=>migrateRecord(record)); },
  async saveProducts(records: ProductVariant[]): Promise<void> { await saveShared('products',records); },
  async upsertProduct(record: ProductVariant): Promise<void> { const list=this.getProducts(); const index=list.findIndex(item=>item.id===record.id); if(index<0) list.push(record); else list[index]=record; await this.saveProducts(list); },
  async deleteProduct(id: string): Promise<void> { await this.saveProducts(this.getProducts().filter(item=>item.id!==id)); },
  getNuts(): IngredientDefinition[] { return (getShared<IngredientDefinition[]>('nuts') || []).map(record=>migrateRecord(record)); },
  async saveNuts(records: IngredientDefinition[]): Promise<void> { await saveShared('nuts',records); },
  async upsertNut(record: IngredientDefinition): Promise<void> { const list=this.getNuts(); const index=list.findIndex(item=>item.id===record.id); if(index<0) list.push(record); else list[index]=record; await this.saveNuts(list); },
  async deleteNut(id: string): Promise<void> { await this.saveNuts(this.getNuts().filter(item=>item.id!==id)); },
  getJars(): JarDefinition[] { return (getShared<JarDefinition[]>('jars') || []).map(record=>migrateRecord(record)); },
  async saveJars(records: JarDefinition[]): Promise<void> { await saveShared('jars',records); },
  async upsertJar(record: JarDefinition): Promise<void> { const list=this.getJars(); const index=list.findIndex(item=>item.id===record.id); if(index<0) list.push(record); else list[index]=record; await this.saveJars(list); },
  async deleteJar(id: string): Promise<void> { await this.saveJars(this.getJars().filter(item=>item.id!==id)); },
  getPrefilledRecipes(): PrefilledRecipe[] { return (getShared<PrefilledRecipe[]>('recipes') || []).map(record=>migrateRecord(record)); },
  async savePrefilledRecipes(records: PrefilledRecipe[]): Promise<void> { await saveShared('recipes',records); },
  async upsertPrefilledRecipe(record: PrefilledRecipe): Promise<void> { const list=this.getPrefilledRecipes(); const index=list.findIndex(item=>item.id===record.id); if(index<0) list.push(record); else list[index]=record; await this.savePrefilledRecipes(list); },
  async deletePrefilledRecipe(id: string): Promise<void> { await this.savePrefilledRecipes(this.getPrefilledRecipes().filter(item=>item.id!==id)); },
  getCategories(): string[] { return getShared<string[]>('categories') || []; },
  async saveCategories(value: string[]) { await saveShared('categories',value); },
  async addCategory(value: string) { const clean=value.trim(); if(clean && !this.getCategories().includes(clean)) await this.saveCategories([...this.getCategories(),clean]); },
  async deleteCategory(value: string) { await this.saveCategories(this.getCategories().filter(item=>item!==value)); },
  subscribe: subscribeShared,
};
