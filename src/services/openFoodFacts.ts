import { roundMacro } from '../data/foods';
import type { FoodItem } from '../types/fitness';

export type OpenFoodFactsResult =
  | { status: 'found'; item: FoodItem }
  | { status: 'not_found'; barcode: string }
  | { status: 'error'; barcode: string; messageBg: string };

interface OffNutriments {
  'energy-kcal_100g'?: number | string;
  'energy-kcal_value'?: number | string;
  'energy-kcal'?: number | string;
  'energy-kj_100g'?: number | string;
  energy_100g?: number | string;
  proteins_100g?: number | string;
  proteins?: number | string;
  carbohydrates_100g?: number | string;
  carbohydrates?: number | string;
  fat_100g?: number | string;
  fat?: number | string;
}

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_bg?: string;
  generic_name?: string;
  generic_name_bg?: string;
  brands?: string;
  serving_quantity?: number | string;
  nutriments?: OffNutriments;
}

interface OffApiResponse {
  status?: number;
  status_verbose?: string;
  product?: OffProduct;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().replace(',', '.');
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function normalizeBarcode(raw: string): string {
  return raw.replace(/\s+/g, '').trim();
}

export async function fetchOpenFoodFactsProduct(
  rawBarcode: string
): Promise<OpenFoodFactsResult> {
  const barcode = normalizeBarcode(rawBarcode);
  if (!barcode) {
    return {
      status: 'error',
      barcode,
      messageBg: 'Невалиден баркод.',
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
      barcode
    )}.json`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (response.status === 404) {
      return { status: 'not_found', barcode };
    }

    if (!response.ok) {
      return {
        status: 'error',
        barcode,
        messageBg: 'Сървърът на Open Food Facts временно не отговаря.',
      };
    }

    const data = (await response.json()) as OffApiResponse;
    if (data.status === 0 || !data.product) {
      return { status: 'not_found', barcode };
    }

    const product = data.product;
    const rawName =
      product.product_name_bg?.trim() ||
      product.product_name?.trim() ||
      product.generic_name_bg?.trim() ||
      product.generic_name?.trim() ||
      '';

    if (!rawName) {
      return { status: 'not_found', barcode };
    }

    const brand = product.brands?.split(',')[0]?.trim() || undefined;
    const nutriments = product.nutriments ?? {};

    const proteinPer100g = roundMacro(
      toFiniteNumber(nutriments.proteins_100g) ??
        toFiniteNumber(nutriments.proteins) ??
        0
    );
    const carbsPer100g = roundMacro(
      toFiniteNumber(nutriments.carbohydrates_100g) ??
        toFiniteNumber(nutriments.carbohydrates) ??
        0
    );
    const fatsPer100g = roundMacro(
      toFiniteNumber(nutriments.fat_100g) ??
        toFiniteNumber(nutriments.fat) ??
        0
    );

    const directKcal =
      toFiniteNumber(nutriments['energy-kcal_100g']) ??
      toFiniteNumber(nutriments['energy-kcal_value']) ??
      toFiniteNumber(nutriments['energy-kcal']);

    const kjValue =
      toFiniteNumber(nutriments['energy-kj_100g']) ??
      toFiniteNumber(nutriments.energy_100g);

    const macroFallbackKcal =
      proteinPer100g * 4 + carbsPer100g * 4 + fatsPer100g * 9;

    const caloriesPer100g = Math.max(
      0,
      Math.round(
        directKcal ?? (kjValue !== null ? kjValue / 4.184 : macroFallbackKcal)
      )
    );

    const servingQty = toFiniteNumber(product.serving_quantity);
    const defaultGrams =
      servingQty !== null && servingQty >= 10 && servingQty <= 1000
        ? Math.round(servingQty)
        : 100;

    const displayName =
      brand && !rawName.toLowerCase().includes(brand.toLowerCase())
        ? `${rawName} (${brand})`
        : rawName;

    return {
      status: 'found',
      item: {
        id: `off-${barcode}`,
        name: displayName,
        brand,
        barcode,
        caloriesPer100g,
        proteinPer100g,
        carbsPer100g,
        fatsPer100g,
        defaultGrams,
        isCustom: false,
      },
    };
  } catch {
    return {
      status: 'error',
      barcode,
      messageBg:
        'Няма връзка с интернет за проверка в Open Food Facts. Можеш да въведеш продукта ръчно.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
