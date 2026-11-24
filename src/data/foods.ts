import type { FoodCategoryBg, FoodItem } from '../types/fitness';

export const FOOD_CATEGORIES_BG: FoodCategoryBg[] = [
  'Месо и риба',
  'Млечни и яйца',
  'Въглехидрати',
  'Плодове и зеленчуци',
  'Мазнини и ядки',
  'Добавки и други',
];

function food(
  id: string,
  name: string,
  category: FoodCategoryBg,
  caloriesPer100g: number,
  proteinPer100g: number,
  carbsPer100g: number,
  fatsPer100g: number,
  defaultGrams = 100
): FoodItem {
  return {
    id: `food-db-${id}`,
    name,
    category,
    caloriesPer100g,
    proteinPer100g,
    carbsPer100g,
    fatsPer100g,
    defaultGrams,
    isCustom: false,
  };
}

/**
 * Starter Bulgarian fitness food catalog (values per 100g).
 */
export const STARTER_FOODS_BG: FoodItem[] = [
  // Месо и риба
  food('chicken-breast-cooked', 'Пилешко филе (печено / грил)', 'Месо и риба', 165, 31, 0, 3.6, 180),
  food('chicken-breast-raw', 'Пилешко филе (сурово)', 'Месо и риба', 120, 22.5, 0, 2.6, 200),
  food('turkey-breast-cooked', 'Пуешко филе (печено)', 'Месо и риба', 135, 29, 0, 1.5, 180),
  food('beef-lean-cooked', 'Телешко месо / стек (печено)', 'Месо и риба', 205, 27, 0, 10.5, 180),
  food('pork-tenderloin', 'Свинско бонфиле (печено)', 'Месо и риба', 143, 26, 0, 3.5, 180),
  food('salmon-fillet', 'Сьомга филе (печена)', 'Месо и риба', 208, 20, 0, 13, 150),
  food('tuna-water', 'Риба тон (в собствен сос)', 'Месо и риба', 116, 25.5, 0, 1, 130),

  // Млечни и яйца
  food('eggs-whole', 'Яйца (цели, варени)', 'Млечни и яйца', 155, 12.6, 1.1, 10.6, 150),
  food('egg-whites', 'Яйчни белтъци', 'Млечни и яйца', 52, 11, 0.7, 0.2, 150),
  food('izvara-lowfat', 'Извара (нискомаслена)', 'Млечни и яйца', 86, 16, 3.2, 1, 200),
  food('skyr-natural', 'Скир натурален 0.2%', 'Млечни и яйца', 63, 11, 4, 0.2, 200),
  food('yogurt-2pct', 'Кисело мляко 2%', 'Млечни и яйца', 50, 3.6, 4.2, 2, 300),
  food('yogurt-36pct', 'Кисело мляко 3.6%', 'Млечни и яйца', 64, 3.4, 4.3, 3.6, 300),
  food('cottage-cheese', 'Котидж сирене (Cottage)', 'Млечни и яйца', 98, 11.5, 3.4, 4.3, 200),
  food('white-brined-cheese', 'Краве сирене (бяло саламурено)', 'Млечни и яйца', 264, 15, 1.5, 22, 80),
  food('kashkaval', 'Кашкавал (крави)', 'Млечни и яйца', 356, 25, 1.6, 28, 50),

  // Добавки и други
  food('whey-protein', 'Протеин на прах (Суроватъчен / Whey)', 'Добавки и други', 385, 78, 7, 5, 30),
  food('protein-bar', 'Протеинов бар (класически)', 'Добавки и други', 365, 32, 30, 12, 60),

  // Въглехидрати
  food('oats-rolled', 'Овесени ядки', 'Въглехидрати', 379, 13.2, 67.7, 6.5, 80),
  food('white-rice-cooked', 'Бял ориз (варен)', 'Въглехидрати', 130, 2.7, 28.2, 0.3, 200),
  food('brown-rice-cooked', 'Кафяв ориз (варен)', 'Въглехидрати', 123, 2.7, 25.6, 1, 200),
  food('basmati-rice-raw', 'Ориз басмати (суров)', 'Въглехидрати', 350, 8.5, 77, 0.8, 80),
  food('potato-boiled-baked', 'Картофи (варени / печени)', 'Въглехидрати', 87, 1.9, 20.1, 0.1, 250),
  food('sweet-potato-baked', 'Сладък картоф / Батат (печен)', 'Въглехидрати', 90, 2, 20.7, 0.2, 200),
  food('wholegrain-bread', 'Пълнозърнест хляб', 'Въглехидрати', 247, 11, 43, 3.4, 70),
  food('pasta-cooked', 'Паста / Макарони (варени)', 'Въглехидрати', 158, 5.8, 30.9, 0.9, 200),

  // Плодове и зеленчуци
  food('banana', 'Банан', 'Плодове и зеленчуци', 89, 1.1, 22.8, 0.3, 120),
  food('apple', 'Ябълка', 'Плодове и зеленчуци', 52, 0.3, 13.8, 0.2, 160),
  food('blueberries', 'Боровинки', 'Плодове и зеленчуци', 57, 0.7, 14.5, 0.3, 100),

  // Мазнини и ядки
  food('avocado', 'Авокадо', 'Мазнини и ядки', 160, 2, 8.5, 14.7, 100),
  food('olive-oil', 'Зехтин (екстра върджин)', 'Мазнини и ядки', 884, 0, 0, 100, 10),
  food('peanut-butter', 'Фъстъчено масло (100%)', 'Мазнини и ядки', 588, 25, 20, 50, 25),
  food('almonds-raw', 'Сурови бадеми', 'Мазнини и ядки', 579, 21.2, 21.6, 49.9, 30),
];

export interface CalculatedPortionMacros {
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
}

export function roundMacro(value: number): number {
  return Math.round(Math.max(0, value) * 10) / 10;
}

export function calculateMacrosForGrams(
  item: Pick<
    FoodItem,
    'caloriesPer100g' | 'proteinPer100g' | 'carbsPer100g' | 'fatsPer100g'
  >,
  grams: number
): CalculatedPortionMacros {
  const safeGrams = Math.max(0, Number.isFinite(grams) ? grams : 0);
  const factor = safeGrams / 100;
  return {
    grams: Math.round(safeGrams),
    calories: Math.round(Math.max(0, item.caloriesPer100g * factor)),
    proteinG: roundMacro(item.proteinPer100g * factor),
    carbsG: roundMacro(item.carbsPer100g * factor),
    fatsG: roundMacro(item.fatsPer100g * factor),
  };
}
