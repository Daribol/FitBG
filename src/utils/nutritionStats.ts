import type { FoodLog } from '../types/fitness';
import { formatDateKeyShortBg, getDateKeyOffset } from './nutritionCalculator';

export type NutritionChartMetric = 'calories' | 'protein';

export type CalorieDayStatus = 'empty' | 'under' | 'target' | 'over';

export type ProteinDayStatus = 'empty' | 'under' | 'achieved';

export interface DailyNutritionPoint {
  date: string; // YYYY-MM-DD
  shortDayLabel: string;
  dateLabelBg: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  mealsCount: number;
  hasLogs: boolean;
  calorieStatus: CalorieDayStatus;
  proteinStatus: ProteinDayStatus;
  calorieDelta: number;
  proteinDelta: number;
}

export interface SevenDayNutritionSummary {
  loggedDays: number;
  avgCalories: number;
  avgProteinG: number;
  avgCarbsG: number;
  avgFatsG: number;
  totalCalories: number;
  totalProteinG: number;
  avgCalorieDelta: number;
  calorieTargetDays: number;
  proteinGoalDays: number;
  macroSharePct: {
    protein: number;
    carbs: number;
    fats: number;
  };
}

export interface NutritionBarGeometryItem {
  date: string;
  value: number;
  x: number;
  y: number;
  width: number;
  height: number;
  slotX: number;
  slotWidth: number;
  centerX: number;
  shortDayLabel: string;
  hasLogs: boolean;
  calorieStatus: CalorieDayStatus;
  proteinStatus: ProteinDayStatus;
}

export interface NutritionBarChartGeometry {
  bars: NutritionBarGeometryItem[];
  goalY: number;
  baselineY: number;
  domainMax: number;
  plotLeft: number;
  plotRight: number;
  yTicks: { value: number; y: number; isGoal?: boolean }[];
}

const BG_SHORT_WEEKDAYS = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] as const;

export function getShortWeekdayBg(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d, 12, 0, 0);
  return BG_SHORT_WEEKDAYS[date.getDay()] ?? dateKey;
}

export function classifyCalorieStatus(
  calories: number,
  calorieGoal: number,
  hasLogs: boolean
): CalorieDayStatus {
  if (!hasLogs && calories <= 0) return 'empty';
  const safeGoal = Math.max(1, calorieGoal);
  const ratio = calories / safeGoal;
  if (ratio < 0.85) return 'under';
  if (ratio <= 1.08) return 'target';
  return 'over';
}

export function classifyProteinStatus(
  proteinG: number,
  proteinGoalG: number,
  hasLogs: boolean
): ProteinDayStatus {
  if (!hasLogs && proteinG <= 0) return 'empty';
  const safeGoal = Math.max(1, proteinGoalG);
  return proteinG >= safeGoal ? 'achieved' : 'under';
}

export function buildLast7DaysNutrition(
  foodLogs: FoodLog[],
  todayKey: string,
  calorieGoal: number,
  proteinGoalG: number
): DailyNutritionPoint[] {
  const safeCalGoal = Math.max(1, Math.round(calorieGoal));
  const safeProtGoal = Math.max(1, Math.round(proteinGoalG));

  const byDate = new Map<
    string,
    {
      calories: number;
      proteinG: number;
      carbsG: number;
      fatsG: number;
      mealsCount: number;
    }
  >();

  for (const log of foodLogs) {
    if (!log?.date) continue;
    const prev = byDate.get(log.date) ?? {
      calories: 0,
      proteinG: 0,
      carbsG: 0,
      fatsG: 0,
      mealsCount: 0,
    };
    prev.calories += Number.isFinite(log.calories) ? log.calories : 0;
    prev.proteinG += Number.isFinite(log.proteinG) ? log.proteinG : 0;
    prev.carbsG += Number.isFinite(log.carbsG) ? log.carbsG : 0;
    prev.fatsG += Number.isFinite(log.fatsG) ? log.fatsG : 0;
    prev.mealsCount += 1;
    byDate.set(log.date, prev);
  }

  const result: DailyNutritionPoint[] = [];

  for (let offset = -6; offset <= 0; offset += 1) {
    const date = getDateKeyOffset(offset, todayKey);
    const agg = byDate.get(date);
    const calories = Math.max(0, Math.round(agg?.calories ?? 0));
    const proteinG = Math.max(0, Math.round(agg?.proteinG ?? 0));
    const carbsG = Math.max(0, Math.round(agg?.carbsG ?? 0));
    const fatsG = Math.max(0, Math.round(agg?.fatsG ?? 0));
    const mealsCount = agg?.mealsCount ?? 0;
    const hasLogs = mealsCount > 0;

    const weekday = getShortWeekdayBg(date);
    const shortDayLabel = offset === 0 ? 'Днес' : weekday;
    const dateLabelBg =
      offset === 0
        ? 'Днес'
        : offset === -1
          ? `Вчера (${formatDateKeyShortBg(date)})`
          : `${weekday}, ${formatDateKeyShortBg(date)}`;

    result.push({
      date,
      shortDayLabel,
      dateLabelBg,
      calories,
      proteinG,
      carbsG,
      fatsG,
      mealsCount,
      hasLogs,
      calorieStatus: classifyCalorieStatus(calories, safeCalGoal, hasLogs),
      proteinStatus: classifyProteinStatus(proteinG, safeProtGoal, hasLogs),
      calorieDelta: calories - safeCalGoal,
      proteinDelta: proteinG - safeProtGoal,
    });
  }

  return result;
}

export function summarizeSevenDayNutrition(
  days: DailyNutritionPoint[],
  calorieGoal: number
): SevenDayNutritionSummary {
  const safeCalGoal = Math.max(1, Math.round(calorieGoal));
  const logged = days.filter((d) => d.hasLogs);
  const loggedDays = logged.length;

  let totalCalories = 0;
  let totalProteinG = 0;
  let totalCarbsG = 0;
  let totalFatsG = 0;
  let calorieTargetDays = 0;
  let proteinGoalDays = 0;

  for (const day of days) {
    if (day.calorieStatus === 'target') calorieTargetDays += 1;
    if (day.proteinStatus === 'achieved') proteinGoalDays += 1;
  }

  for (const day of logged) {
    totalCalories += day.calories;
    totalProteinG += day.proteinG;
    totalCarbsG += day.carbsG;
    totalFatsG += day.fatsG;
  }

  const avgCalories = loggedDays > 0 ? Math.round(totalCalories / loggedDays) : 0;
  const avgProteinG = loggedDays > 0 ? Math.round(totalProteinG / loggedDays) : 0;
  const avgCarbsG = loggedDays > 0 ? Math.round(totalCarbsG / loggedDays) : 0;
  const avgFatsG = loggedDays > 0 ? Math.round(totalFatsG / loggedDays) : 0;
  const avgCalorieDelta = loggedDays > 0 ? avgCalories - safeCalGoal : 0;

  const macroKcal = totalProteinG * 4 + totalCarbsG * 4 + totalFatsG * 9;
  let macroSharePct = { protein: 0, carbs: 0, fats: 0 };
  if (macroKcal > 0) {
    const pPct = Math.round(((totalProteinG * 4) / macroKcal) * 100);
    const cPct = Math.round(((totalCarbsG * 4) / macroKcal) * 100);
    const fPct = Math.max(0, 100 - pPct - cPct);
    macroSharePct = { protein: pPct, carbs: cPct, fats: fPct };
  }

  return {
    loggedDays,
    avgCalories,
    avgProteinG,
    avgCarbsG,
    avgFatsG,
    totalCalories,
    totalProteinG,
    avgCalorieDelta,
    calorieTargetDays,
    proteinGoalDays,
    macroSharePct,
  };
}

export function computeNutritionBarGeometry(
  days: DailyNutritionPoint[],
  metric: NutritionChartMetric,
  goalValue: number,
  width: number,
  height: number,
  padding = { top: 20, right: 10, bottom: 26, left: 42 }
): NutritionBarChartGeometry {
  const plotLeft = padding.left;
  const plotRight = Math.max(padding.left + 40, width - padding.right);
  const plotW = plotRight - plotLeft;
  const plotH = Math.max(40, height - padding.top - padding.bottom);
  const baselineY = Math.round((padding.top + plotH) * 10) / 10;

  const safeGoal = Math.max(1, Math.round(goalValue));
  const values = days.map((d) => (metric === 'calories' ? d.calories : d.proteinG));
  const peak = Math.max(0, ...values);

  const rawUpper = Math.max(safeGoal * 1.22, peak * 1.12);
  const step = metric === 'calories' ? 100 : 10;
  const domainMax = Math.max(step, Math.ceil(rawUpper / step) * step);

  const toY = (val: number) => {
    const clamped = Math.max(0, Math.min(domainMax, val));
    return padding.top + plotH * (1 - clamped / domainMax);
  };

  const goalY = Math.round(toY(safeGoal) * 10) / 10;
  const count = Math.max(1, days.length);
  const slotW = plotW / count;
  const barW = Math.min(26, Math.max(12, Math.round(slotW * 0.56)));

  const bars: NutritionBarGeometryItem[] = days.map((day, idx) => {
    const value = metric === 'calories' ? day.calories : day.proteinG;
    const slotX = Math.round((plotLeft + slotW * idx) * 10) / 10;
    const centerX = Math.round((plotLeft + slotW * (idx + 0.5)) * 10) / 10;
    const x = Math.round((centerX - barW / 2) * 10) / 10;

    let barH = 4;
    if (value > 0) {
      barH = Math.max(6, Math.round((baselineY - toY(value)) * 10) / 10);
    }
    const y = Math.round((baselineY - barH) * 10) / 10;

    return {
      date: day.date,
      value,
      x,
      y,
      width: barW,
      height: barH,
      slotX,
      slotWidth: Math.round(slotW * 10) / 10,
      centerX,
      shortDayLabel: day.shortDayLabel,
      hasLogs: day.hasLogs,
      calorieStatus: day.calorieStatus,
      proteinStatus: day.proteinStatus,
    };
  });

  const topTickY = Math.round(toY(domainMax) * 10) / 10;
  const yTicks: { value: number; y: number; isGoal?: boolean }[] = [
    { value: domainMax, y: topTickY },
    { value: safeGoal, y: goalY, isGoal: true },
    { value: 0, y: baselineY },
  ];

  return {
    bars,
    goalY,
    baselineY,
    domainMax,
    plotLeft,
    plotRight,
    yTicks,
  };
}
