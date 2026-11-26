import { roundMacro } from '../data/foods';
import type { FoodItem } from '../types/fitness';

/** One ingredient row of a combined meal (macros are stored per 100 g). */
export interface ComboIngredient {
  rowId: string;
  foodId: string;
  name: string;
  /** Raw text of the grams field so the user can type freely ("1", "12", "12,5"). */
  gramsText: string;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatsPer100g: number;
}

export interface ComboMacros {
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
}

export interface ComboTotals extends ComboMacros {
  ingredientCount: number;
  /** Whole-meal values per 100 g (what "Мои храни" stores). Null when total weight is 0. */
  per100g: {
    caloriesPer100g: number;
    proteinPer100g: number;
    carbsPer100g: number;
    fatsPer100g: number;
  } | null;
}

export const MAX_COMBO_INGREDIENT_GRAMS = 5000;
export const MAX_COMBO_NAME_LENGTH = 60;

/** Parses "12,5" / "12.5" safely; invalid, negative or absurd values become 0 / capped. */
export function parseGrams(text: string): number {
  const cleaned = text.replace(',', '.').trim();
  if (!cleaned) return 0;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(value, MAX_COMBO_INGREDIENT_GRAMS);
}

/** Macros of a single ingredient row, unrounded so totals do not accumulate rounding error. */
export function getIngredientMacros(ingredient: ComboIngredient): ComboMacros {
  const grams = parseGrams(ingredient.gramsText);
  const factor = grams / 100;
  return {
    grams,
    calories: ingredient.caloriesPer100g * factor,
    proteinG: ingredient.proteinPer100g * factor,
    carbsG: ingredient.carbsPer100g * factor,
    fatsG: ingredient.fatsPer100g * factor,
  };
}

/**
 * Total weight and macros of the whole combined meal.
 * Sums the unrounded per-ingredient values and rounds only once at the end.
 */
export function calculateComboTotals(ingredients: ComboIngredient[]): ComboTotals {
  let grams = 0;
  let calories = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatsG = 0;
  let counted = 0;

  for (const ingredient of ingredients) {
    const macros = getIngredientMacros(ingredient);
    if (macros.grams <= 0) continue;
    counted += 1;
    grams += macros.grams;
    calories += macros.calories;
    proteinG += macros.proteinG;
    carbsG += macros.carbsG;
    fatsG += macros.fatsG;
  }

  const per100g =
    grams > 0
      ? {
          caloriesPer100g: Math.round((calories * 100) / grams),
          proteinPer100g: roundMacro((proteinG * 100) / grams),
          carbsPer100g: roundMacro((carbsG * 100) / grams),
          fatsPer100g: roundMacro((fatsG * 100) / grams),
        }
      : null;

  return {
    ingredientCount: counted,
    grams: Math.round(grams),
    calories: Math.round(calories),
    proteinG: roundMacro(proteinG),
    carbsG: roundMacro(carbsG),
    fatsG: roundMacro(fatsG),
    per100g,
  };
}

/** Builds an ingredient row from a catalog / custom food, using its default portion. */
export function createIngredientFromFood(
  food: FoodItem,
  rowId: string
): ComboIngredient {
  return {
    rowId,
    foodId: food.id,
    name: food.name,
    gramsText: String(food.defaultGrams ?? 100),
    caloriesPer100g: food.caloriesPer100g,
    proteinPer100g: food.proteinPer100g,
    carbsPer100g: food.carbsPer100g,
    fatsPer100g: food.fatsPer100g,
  };
}

/** Short display name without the bracketed qualifier: "Овесени ядки (сурови)" → "Овесени ядки". */
function shortName(name: string): string {
  const withoutBrackets = name.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  return withoutBrackets || name.trim();
}

/** Auto-generated meal title, e.g. "Овесени ядки + Протеин на прах", capped to a safe length. */
export function buildComboName(
  ingredients: ComboIngredient[],
  customName: string
): string {
  const trimmed = customName.trim();
  if (trimmed) return trimmed.slice(0, MAX_COMBO_NAME_LENGTH);

  const names = ingredients
    .filter((item) => parseGrams(item.gramsText) > 0)
    .map((item) => shortName(item.name));

  if (names.length === 0) return 'Комбинирано хранене';

  const joined = names.join(' + ');
  if (joined.length <= MAX_COMBO_NAME_LENGTH) return joined;
  return `${joined.slice(0, MAX_COMBO_NAME_LENGTH - 1).trimEnd()}…`;
}
