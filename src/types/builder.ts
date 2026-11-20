import type { LocalizedRecord } from '../language/catalog';
export interface JarDimensions {
  radius: number; // in meters (e.g. 0.8 for visual 3D scale)
  height: number;
  wallThickness: number;
  openingRadius: number;
}

export interface JarDefinition extends LocalizedRecord {
  id: string;
  name: string;
  persianName?: string;
  tagline: string;
  usableVolumeMl: number; // Volume in milliliters / cm³ - used for true physical capacity calculation
  capacityGrams: number; // Nominal reference weight
  basePrice: number; // in Toman / IRR
  packagingType?: 'jar' | 'box' | 'pouch' | 'tin' | 'cylinder' | 'custom' | string;
  dimensions?: JarDimensions;
  description: string;
  imageUrl?: string;
}

export interface IngredientVisualConfig {
  color: string;
  roughness: number;
  metalness: number;
  scaleMin: number;
  scaleMax: number;
  restitution: number;
  friction: number;
  density: number; // relative weight factor
  piecesPer50g: number; // representative physics count per 50g
}

export interface IngredientDefinition extends LocalizedRecord {
  id: string;
  name: string;
  persianName?: string;
  pricePerGram: number; // in Toman / IRR
  incrementGrams: number;
  bulkDensity?: number; // Bulk density in g/ml (or g/cm³), e.g. 0.58 g/ml. Used for volume & packaging capacity calculations
  visual: IngredientVisualConfig;
  description: string;
  imageUrl?: string; // High-resolution photo or uploaded image
  category?: string; // Managed dynamically by Admin
  origin?: string;
}

export type JaarmoCollectionType = string;

export interface PrefilledRecipe extends LocalizedRecord {
  id: JaarmoCollectionType;
  name: string;
  persianName?: string;
  subtitle: string;
  tagline: string;
  description: string;
  persianDescription?: string;
  heroImage: string;
  accentColor: string;
  ratios: Record<string, number>; // ingredientId -> percentage (e.g. 0.3 for 30%)
  benefits: string[];
  pairing: string;
}
