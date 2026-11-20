import type { IngredientDefinition } from '../../../types/builder';

/**
 * Returns bulk density (g/ml) for a nut, defaulting to 0.60 g/ml if not set by admin.
 */
export function getNutBulkDensity(nut?: IngredientDefinition): number {
  if (nut && typeof nut.bulkDensity === 'number' && nut.bulkDensity > 0) {
    return nut.bulkDensity;
  }
  return 0.60;
}

/**
 * Calculates volume (in ml / cm³) required by a given weight (in grams) based on bulk density.
 */
export function calculateNutVolumeMl(grams: number, bulkDensity?: number): number {
  const density = bulkDensity && bulkDensity > 0 ? bulkDensity : 0.60;
  return grams / density;
}

/**
 * Calculates weight (in grams) that fits into a given volume (in ml) based on bulk density.
 */
export function calculateNutGramsFromVolume(volumeMl: number, bulkDensity?: number): number {
  const density = bulkDensity && bulkDensity > 0 ? bulkDensity : 0.60;
  return Math.round(volumeMl * density);
}

/**
 * Calculates total volume in ml occupied by an ingredients map.
 */
export function calculateMixVolumeMl(
  ingredients: Record<string, number>,
  nutsList: IngredientDefinition[] = []
): number {
  let totalVolumeMl = 0;
  for (const [nutId, grams] of Object.entries(ingredients)) {
    if (grams <= 0) continue;
    const nut = nutsList.find((n) => n.id === nutId);
    const density = getNutBulkDensity(nut);
    totalVolumeMl += grams / density;
  }
  return totalVolumeMl;
}

/**
 * Computes usable volume and fill state for any packaging/vessel.
 */
export function calculatePackagingFillState(
  packaging: { usableVolumeMl?: number; capacityGrams?: number } | undefined,
  ingredients: Record<string, number>,
  nutsList: IngredientDefinition[] = []
): {
  usableVolumeMl: number;
  totalVolumeMl: number;
  remainingVolumeMl: number;
  fillPercent: number;
  isFull: boolean;
  totalGrams: number;
} {
  // If usableVolumeMl is defined, use it directly. Otherwise estimate from capacityGrams / 0.6
  const usableVolumeMl = packaging?.usableVolumeMl && packaging.usableVolumeMl > 0
    ? packaging.usableVolumeMl
    : packaging?.capacityGrams
    ? Math.round(packaging.capacityGrams / 0.6)
    : 800;

  const totalVolumeMl = calculateMixVolumeMl(ingredients, nutsList);
  const remainingVolumeMl = Math.max(0, usableVolumeMl - totalVolumeMl);
  const fillPercent = Math.min(100, Math.round((totalVolumeMl / usableVolumeMl) * 100));
  const isFull = totalVolumeMl >= usableVolumeMl - 2; // within 2 ml tolerance
  const totalGrams = Object.values(ingredients).reduce((acc, g) => acc + (g || 0), 0);

  return {
    usableVolumeMl,
    totalVolumeMl,
    remainingVolumeMl,
    fillPercent,
    isFull,
    totalGrams
  };
}

// Business calculation: Authoritative price & volumetric calculator
export function calculateJarPrice(
  jar: { basePrice: number; usableVolumeMl?: number; capacityGrams?: number },
  ingredients: Record<string, number>,
  customNutsList: IngredientDefinition[] = []
): {
  basePrice: number;
  ingredientsPrice: number;
  totalPrice: number;
  totalGrams: number;
  totalVolumeMl: number;
  fillPercent: number;
  breakdown: { ingredientId: string; name: string; persianName?: string; grams: number; volumeMl: number; price: number }[];
} {
  let ingredientsPrice = 0;
  let totalGrams = 0;
  let totalVolumeMl = 0;
  const breakdown: { ingredientId: string; name: string; persianName?: string; grams: number; volumeMl: number; price: number }[] = [];
  const list = customNutsList;

  for (const [ingredientId, grams] of Object.entries(ingredients)) {
    if (grams <= 0) continue;
    const def = list.find((i) => i.id === ingredientId);
    if (!def) continue;

    const density = getNutBulkDensity(def);
    const volumeMl = grams / density;
    const itemPrice = grams * def.pricePerGram;
    ingredientsPrice += itemPrice;
    totalGrams += grams;
    totalVolumeMl += volumeMl;

    breakdown.push({
      ingredientId,
      name: def.name,
      persianName: def.persianName,
      grams,
      volumeMl: Math.round(volumeMl),
      price: itemPrice
    });
  }

  const usableVolumeMl = jar.usableVolumeMl && jar.usableVolumeMl > 0
    ? jar.usableVolumeMl
    : jar.capacityGrams
    ? Math.round(jar.capacityGrams / 0.6)
    : 800;

  const fillPercent = Math.min(100, Math.round((totalVolumeMl / usableVolumeMl) * 100));

  return {
    basePrice: jar.basePrice,
    ingredientsPrice,
    totalPrice: jar.basePrice + ingredientsPrice,
    totalGrams,
    totalVolumeMl: Math.round(totalVolumeMl),
    fillPercent,
    breakdown
  };
}
