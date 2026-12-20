import type {
  DailyActivity,
  FoodLog,
  WeightEntry,
  WorkoutSession,
} from '../types/fitness';
import { formatDateKeyShortBg, getDateKeyOffset } from './nutritionCalculator';
import { getShortWeekdayBg } from './nutritionStats';

export const MIN_ACTIVE_WATER_ML = 500;
export const MIN_ACTIVE_STEPS = 3000;

export function calculateDailyWaterGoalMl(weightKg: number): number {
  const safeWeight = Number.isFinite(weightKg) && weightKg > 0 ? weightKg : 75;
  return Math.max(1500, Math.round((safeWeight * 35) / 100) * 100);
}

export interface StreakDayChip {
  date: string;
  shortLabel: string;
  isToday: boolean;
  isActive: boolean;
  hasMeal: boolean;
  hasWorkout: boolean;
  hitWaterGoal: boolean;
  hitStepGoal: boolean;
}

export interface ConsistencyStreakSummary {
  currentStreak: number;
  longestStreak: number;
  todayActive: boolean;
  activeDaysLast7: number;
  workoutsLast7: number;
  waterGoalDaysLast7: number;
  stepGoalDaysLast7: number;
  last7Days: StreakDayChip[];
}

export interface StreakComputationInput {
  todayKey: string;
  foodLogs: FoodLog[];
  workoutSessions: WorkoutSession[];
  dailyActivities: Record<string, DailyActivity>;
  weightLogs?: WeightEntry[];
  stepGoal: number;
  waterGoalMl: number;
}

export function computeConsistencyStreaks(
  input: StreakComputationInput
): ConsistencyStreakSummary {
  const {
    todayKey,
    foodLogs,
    workoutSessions,
    dailyActivities,
    weightLogs = [],
    stepGoal,
    waterGoalMl,
  } = input;

  const mealDates = new Set<string>();
  for (const log of foodLogs) {
    if (log?.date) mealDates.add(log.date);
  }

  const workoutDates = new Set<string>();
  for (const session of workoutSessions) {
    if (session?.date) workoutDates.add(session.date);
  }

  const weightDates = new Set<string>();
  for (const entry of weightLogs) {
    if (entry?.date) weightDates.add(entry.date);
  }

  const allActiveDatesSet = new Set<string>();
  for (const d of mealDates) {
    if (d <= todayKey) allActiveDatesSet.add(d);
  }
  for (const d of workoutDates) {
    if (d <= todayKey) allActiveDatesSet.add(d);
  }
  for (const d of weightDates) {
    if (d <= todayKey) allActiveDatesSet.add(d);
  }
  for (const [dateKey, act] of Object.entries(dailyActivities)) {
    if (!act || dateKey > todayKey) continue;
    if (
      (act.waterMl ?? 0) >= MIN_ACTIVE_WATER_ML ||
      (act.steps ?? 0) >= MIN_ACTIVE_STEPS
    ) {
      allActiveDatesSet.add(dateKey);
    }
  }

  const sortedActiveDates = Array.from(allActiveDatesSet).sort((a, b) =>
    a.localeCompare(b)
  );

  // Longest consecutive streak across all recorded history
  let longestStreak = 0;
  let running = 0;
  let prevDate: string | null = null;

  for (const dateKey of sortedActiveDates) {
    if (prevDate && getDateKeyOffset(1, prevDate) === dateKey) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevDate = dateKey;
  }

  // Morning-safe current streak: counts from today if active, otherwise from yesterday
  const todayActive = allActiveDatesSet.has(todayKey);
  const yesterdayKey = getDateKeyOffset(-1, todayKey);
  let currentStreak = 0;

  if (todayActive || allActiveDatesSet.has(yesterdayKey)) {
    let cursorOffset = todayActive ? 0 : -1;
    while (allActiveDatesSet.has(getDateKeyOffset(cursorOffset, todayKey))) {
      currentStreak += 1;
      cursorOffset -= 1;
    }
  }

  const safeStepGoal = Math.max(1000, stepGoal);
  const safeWaterGoal = Math.max(1000, waterGoalMl);

  const last7Days: StreakDayChip[] = [];
  let activeDaysLast7 = 0;
  let workoutsLast7 = 0;
  let waterGoalDaysLast7 = 0;
  let stepGoalDaysLast7 = 0;

  for (let offset = -6; offset <= 0; offset += 1) {
    const date = getDateKeyOffset(offset, todayKey);
    const act = dailyActivities[date];
    const hasMeal = mealDates.has(date);
    const hasWorkout = workoutDates.has(date);
    const dayStepGoal =
      offset === 0 ? safeStepGoal : act?.stepGoal ?? safeStepGoal;
    const hitStepGoal = (act?.steps ?? 0) >= dayStepGoal;
    const hitWaterGoal = (act?.waterMl ?? 0) >= safeWaterGoal;
    const isActive = allActiveDatesSet.has(date);

    if (isActive) activeDaysLast7 += 1;
    if (hasWorkout) workoutsLast7 += 1;
    if (hitWaterGoal) waterGoalDaysLast7 += 1;
    if (hitStepGoal) stepGoalDaysLast7 += 1;

    last7Days.push({
      date,
      shortLabel: offset === 0 ? 'Днес' : getShortWeekdayBg(date),
      isToday: offset === 0,
      isActive,
      hasMeal,
      hasWorkout,
      hitWaterGoal,
      hitStepGoal,
    });
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    todayActive,
    activeDaysLast7,
    workoutsLast7,
    waterGoalDaysLast7,
    stepGoalDaysLast7,
    last7Days,
  };
}

export interface DailyHydrationPoint {
  date: string;
  shortDayLabel: string;
  dateLabelBg: string;
  waterMl: number;
  goalMl: number;
  pct: number;
  achieved: boolean;
}

export interface HydrationSevenDaySummary {
  loggedDays: number;
  avgWaterMl: number;
  totalWaterMl: number;
  achievedDays: number;
}

export interface HydrationBarGeometryItem {
  date: string;
  waterMl: number;
  x: number;
  y: number;
  width: number;
  height: number;
  slotX: number;
  slotWidth: number;
  centerX: number;
  shortDayLabel: string;
  achieved: boolean;
}

export interface HydrationBarChartGeometry {
  bars: HydrationBarGeometryItem[];
  goalY: number;
  baselineY: number;
  domainMax: number;
  plotLeft: number;
  plotRight: number;
  yTicks: { valueMl: number; label: string; y: number; isGoal?: boolean }[];
}

export function buildLast7DaysHydration(
  dailyActivities: Record<string, DailyActivity>,
  todayKey: string,
  waterGoalMl: number
): DailyHydrationPoint[] {
  const safeGoal = Math.max(1000, Math.round(waterGoalMl));
  const points: DailyHydrationPoint[] = [];

  for (let offset = -6; offset <= 0; offset += 1) {
    const date = getDateKeyOffset(offset, todayKey);
    const waterMl = Math.max(0, Math.round(dailyActivities[date]?.waterMl ?? 0));
    const weekday = getShortWeekdayBg(date);
    const shortDayLabel = offset === 0 ? 'Днес' : weekday;
    const dateLabelBg =
      offset === 0
        ? 'Днес'
        : offset === -1
          ? `Вчера (${formatDateKeyShortBg(date)})`
          : `${weekday}, ${formatDateKeyShortBg(date)}`;

    points.push({
      date,
      shortDayLabel,
      dateLabelBg,
      waterMl,
      goalMl: safeGoal,
      pct: Math.round((waterMl / safeGoal) * 100),
      achieved: waterMl >= safeGoal,
    });
  }

  return points;
}

export function summarizeSevenDayHydration(
  days: DailyHydrationPoint[]
): HydrationSevenDaySummary {
  const logged = days.filter((d) => d.waterMl > 0);
  const loggedDays = logged.length;
  const totalWaterMl = logged.reduce((sum, d) => sum + d.waterMl, 0);
  const avgWaterMl = loggedDays > 0 ? Math.round(totalWaterMl / loggedDays) : 0;
  const achievedDays = days.filter((d) => d.achieved).length;

  return {
    loggedDays,
    avgWaterMl,
    totalWaterMl,
    achievedDays,
  };
}

export function formatWaterLitersBg(waterMl: number): string {
  const liters = Math.max(0, waterMl) / 1000;
  return `${liters.toFixed(liters % 1 === 0 ? 1 : 2).replace(/0$/, '')} л`;
}

export function computeHydrationBarGeometry(
  days: DailyHydrationPoint[],
  goalMl: number,
  width: number,
  height: number,
  padding = { top: 20, right: 10, bottom: 26, left: 40 }
): HydrationBarChartGeometry {
  const plotLeft = padding.left;
  const plotRight = Math.max(padding.left + 40, width - padding.right);
  const plotW = plotRight - plotLeft;
  const plotH = Math.max(40, height - padding.top - padding.bottom);
  const baselineY = Math.round((padding.top + plotH) * 10) / 10;

  const safeGoal = Math.max(1000, Math.round(goalMl));
  const peak = Math.max(0, ...days.map((d) => d.waterMl));
  const rawUpper = Math.max(safeGoal * 1.22, peak * 1.12);
  const domainMax = Math.max(500, Math.ceil(rawUpper / 250) * 250);

  const toY = (ml: number) => {
    const clamped = Math.max(0, Math.min(domainMax, ml));
    return padding.top + plotH * (1 - clamped / domainMax);
  };

  const goalY = Math.round(toY(safeGoal) * 10) / 10;
  const count = Math.max(1, days.length);
  const slotW = plotW / count;
  const barW = Math.min(26, Math.max(12, Math.round(slotW * 0.56)));

  const bars: HydrationBarGeometryItem[] = days.map((day, idx) => {
    const slotX = Math.round((plotLeft + slotW * idx) * 10) / 10;
    const centerX = Math.round((plotLeft + slotW * (idx + 0.5)) * 10) / 10;
    const x = Math.round((centerX - barW / 2) * 10) / 10;

    let barH = 4;
    if (day.waterMl > 0) {
      barH = Math.max(6, Math.round((baselineY - toY(day.waterMl)) * 10) / 10);
    }
    const y = Math.round((baselineY - barH) * 10) / 10;

    return {
      date: day.date,
      waterMl: day.waterMl,
      x,
      y,
      width: barW,
      height: barH,
      slotX,
      slotWidth: Math.round(slotW * 10) / 10,
      centerX,
      shortDayLabel: day.shortDayLabel,
      achieved: day.achieved,
    };
  });

  const topTickY = Math.round(toY(domainMax) * 10) / 10;
  const yTicks = [
    {
      valueMl: domainMax,
      label: `${(domainMax / 1000).toFixed(1)}л`,
      y: topTickY,
    },
    {
      valueMl: safeGoal,
      label: `${(safeGoal / 1000).toFixed(1)}л`,
      y: goalY,
      isGoal: true,
    },
    { valueMl: 0, label: '0', y: baselineY },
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
