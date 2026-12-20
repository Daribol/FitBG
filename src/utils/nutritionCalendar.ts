import type { FoodLog, MealType } from '../types/fitness';
import { getDateKeyOffset } from './nutritionCalculator';
import {
  type CalorieDayStatus,
  classifyCalorieStatus,
  getShortWeekdayBg,
} from './nutritionStats';

const BG_DAYS_FULL = [
  'Неделя',
  'Понеделник',
  'Вторник',
  'Сряда',
  'Четвъртък',
  'Петък',
  'Събота',
] as const;

const BG_MONTHS_FULL = [
  'януари',
  'февруари',
  'март',
  'април',
  'май',
  'юни',
  'юли',
  'август',
  'септември',
  'октомври',
  'ноември',
  'декември',
] as const;

export interface CalendarChipDay {
  offset: number;
  dateKey: string;
  weekdayShort: string;
  dayNumber: number;
  isToday: boolean;
  isSelected: boolean;
  calories: number;
  hasLogs: boolean;
  dotStatus: CalorieDayStatus;
}

export function getCalendarWindowBounds(selectedOffset: number): {
  startOffset: number;
  endOffset: number;
} {
  const clamped = Math.min(0, Math.round(selectedOffset));
  const pageIndex = Math.floor(-clamped / 7);
  const endOffset = pageIndex === 0 ? 0 : -pageIndex * 7;
  const startOffset = endOffset - 6;
  return { startOffset, endOffset };
}

export function formatDateFullBg(dateKey: string, todayKey?: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d, 12, 0, 0);
  const dayName = BG_DAYS_FULL[date.getDay()] ?? '';
  const monthName = BG_MONTHS_FULL[date.getMonth()] ?? '';
  const todayYear = todayKey ? Number(todayKey.split('-')[0]) : y;
  const yearSuffix = todayYear && y !== todayYear ? ` ${y}` : '';
  return `${dayName}, ${d} ${monthName}${yearSuffix}`;
}

export function formatSelectedDateHeaderBg(
  selectedOffset: number,
  todayKey: string
): {
  dateKey: string;
  primary: string;
  secondary: string;
} {
  const safeOffset = Math.min(0, Math.round(selectedOffset));
  const dateKey = getDateKeyOffset(safeOffset, todayKey);
  const fullBg = formatDateFullBg(dateKey, todayKey);

  if (safeOffset === 0) {
    return { dateKey, primary: 'Днес', secondary: fullBg };
  }
  if (safeOffset === -1) {
    return { dateKey, primary: 'Вчера', secondary: fullBg };
  }
  return {
    dateKey,
    primary: fullBg,
    secondary: `Преди ${Math.abs(safeOffset)} дни`,
  };
}

export function buildCalendarWindowDays(
  foodLogs: FoodLog[],
  todayKey: string,
  selectedOffset: number,
  calorieGoal: number
): CalendarChipDay[] {
  const safeOffset = Math.min(0, Math.round(selectedOffset));
  const { startOffset, endOffset } = getCalendarWindowBounds(safeOffset);

  const byDate = new Map<string, { calories: number; count: number }>();
  for (const log of foodLogs) {
    if (!log?.date) continue;
    const prev = byDate.get(log.date) ?? { calories: 0, count: 0 };
    prev.calories += Number.isFinite(log.calories) ? log.calories : 0;
    prev.count += 1;
    byDate.set(log.date, prev);
  }

  const chips: CalendarChipDay[] = [];
  for (let offset = startOffset; offset <= endOffset; offset += 1) {
    const dateKey = getDateKeyOffset(offset, todayKey);
    const parts = dateKey.split('-');
    const dayNumber = Number(parts[2]) || 1;
    const agg = byDate.get(dateKey);
    const calories = Math.max(0, Math.round(agg?.calories ?? 0));
    const hasLogs = (agg?.count ?? 0) > 0;

    chips.push({
      offset,
      dateKey,
      weekdayShort: getShortWeekdayBg(dateKey),
      dayNumber,
      isToday: offset === 0,
      isSelected: offset === safeOffset,
      calories,
      hasLogs,
      dotStatus: classifyCalorieStatus(calories, calorieGoal, hasLogs),
    });
  }

  return chips;
}

export function cloneFoodLogsToDate(
  sourceLogs: FoodLog[],
  targetDateKey: string,
  nowMs: number,
  mealFilter?: MealType
): FoodLog[] {
  const filtered = mealFilter
    ? sourceLogs.filter((item) => item.meal === mealFilter)
    : sourceLogs;

  return filtered.map((item, idx) => {
    const rand = Math.random().toString(36).slice(2, 7);
    return {
      ...item,
      id: `food-${nowMs}-${idx}-${rand}`,
      date: targetDateKey,
      ingredients: item.ingredients
        ? item.ingredients.map((ing) => ({ ...ing }))
        : undefined,
      updatedAt: nowMs + idx,
    };
  });
}
