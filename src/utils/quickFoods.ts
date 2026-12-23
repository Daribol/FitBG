import type { FoodItem, FoodLog, FoodLogIngredient } from '../types/fitness';

export const MAX_RECENT_FOODS = 12;

export interface RecentFoodEntry {
  key: string;
  name: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  source: FoodLog['source'];
  ingredients?: FoodLogIngredient[];
  lastDate: string;
  timesLogged: number;
}

export function normalizeFoodKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Unique foods from the log history, newest first. The most recent portion
 * (grams + macros) of each food is kept so it can be re-logged with 1 tap.
 */
export function buildRecentFoods(
  foodLogs: FoodLog[],
  limit: number = MAX_RECENT_FOODS
): RecentFoodEntry[] {
  const sorted = [...foodLogs]
    .filter((l) => l?.name && l.date)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
    });

  const byKey = new Map<string, RecentFoodEntry>();
  for (const log of sorted) {
    const key = normalizeFoodKey(log.name);
    if (!key) continue;
    const existing = byKey.get(key);
    if (existing) {
      existing.timesLogged += 1;
      continue;
    }
    byKey.set(key, {
      key,
      name: log.name.trim(),
      grams: log.grams,
      calories: Math.round(log.calories),
      proteinG: log.proteinG,
      carbsG: log.carbsG,
      fatsG: log.fatsG,
      source: log.source,
      ingredients: log.ingredients?.map((ing) => ({ ...ing })),
      lastDate: log.date,
      timesLogged: 1,
    });
  }

  return Array.from(byKey.values()).slice(0, Math.max(0, limit));
}

export function resolveFavoriteFoods(
  favoriteIds: string[],
  catalog: FoodItem[]
): FoodItem[] {
  const byId = new Map(catalog.map((f) => [f.id, f]));
  const result: FoodItem[] = [];
  for (const id of favoriteIds) {
    const item = byId.get(id);
    if (item) result.push(item);
  }
  return result;
}

export function toggleIdInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
}
