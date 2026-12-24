import type {
  DailyActivity,
  FitnessGoal,
  FoodLog,
  WeightEntry,
  WorkoutSession,
} from '../types/fitness';
import { formatDateKeyShortBg, getDateKeyOffset } from './nutritionCalculator';
import { getSessionSetCount, getSessionVolume } from './workoutStats';

export type WeeklyComparisonMode = 'rolling7' | 'calendarWeek';

export interface PeriodMetrics {
  startDate: string;
  endDate: string;
  rangeLabelBg: string;
  elapsedDays: number;
  workoutsCount: number;
  workoutSets: number;
  workoutMinutes: number;
  workoutVolumeKg: number;
  nutritionLoggedDays: number;
  avgCalories: number;
  avgProteinG: number;
  totalSteps: number;
  avgSteps: number;
  waterLoggedDays: number;
  avgWaterMl: number;
  avgWeightKg: number | null;
}

export interface WeeklyComparisonReport {
  mode: WeeklyComparisonMode;
  current: PeriodMetrics;
  previous: PeriodMetrics;
  deltas: {
    workoutsCount: number;
    workoutVolumeKg: number;
    workoutVolumePct: number | null;
    avgCalories: number | null;
    avgProteinG: number | null;
    avgSteps: number;
    avgWaterMl: number | null;
    avgWeightKg: number | null;
  };
  insightBg: string;
}

export interface WeeklyReportInput {
  mode: WeeklyComparisonMode;
  todayKey: string;
  goal: FitnessGoal;
  calorieGoal: number;
  proteinGoalG: number;
  foodLogs: FoodLog[];
  workoutSessions: WorkoutSession[];
  dailyActivities: Record<string, DailyActivity>;
  weightLogs: WeightEntry[];
}

/** Returns offset <= 0 to Monday of the week containing `todayKey` (Monday = 0, Sunday = -6). */
export function getMondayOffsetForDate(todayKey: string): number {
  const [y, m, d] = todayKey.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const date = new Date(y, m - 1, d, 12, 0, 0);
  const jsDay = date.getDay(); // 0 = Sun, 1 = Mon .. 6 = Sat
  if (jsDay === 1) return 0;
  return jsDay === 0 ? -6 : -(jsDay - 1);
}

export function getComparisonDateRanges(
  mode: WeeklyComparisonMode,
  todayKey: string
): {
  currentStart: string;
  currentEnd: string;
  currentElapsedDays: number;
  prevStart: string;
  prevEnd: string;
  prevElapsedDays: number;
} {
  if (mode === 'calendarWeek') {
    const mondayOffset = getMondayOffsetForDate(todayKey);
    const currentStart = getDateKeyOffset(mondayOffset, todayKey);
    const currentEnd = todayKey;
    const currentElapsedDays = Math.max(1, 1 - mondayOffset);
    const prevStart = getDateKeyOffset(mondayOffset - 7, todayKey);
    const prevEnd = getDateKeyOffset(mondayOffset - 1, todayKey);
    return {
      currentStart,
      currentEnd,
      currentElapsedDays,
      prevStart,
      prevEnd,
      prevElapsedDays: 7,
    };
  }

  // Rolling 7 days: [today - 6 .. today] vs [today - 13 .. today - 7]
  return {
    currentStart: getDateKeyOffset(-6, todayKey),
    currentEnd: todayKey,
    currentElapsedDays: 7,
    prevStart: getDateKeyOffset(-13, todayKey),
    prevEnd: getDateKeyOffset(-7, todayKey),
    prevElapsedDays: 7,
  };
}

function aggregatePeriodMetrics(
  startDate: string,
  endDate: string,
  elapsedDays: number,
  input: Pick<
    WeeklyReportInput,
    'foodLogs' | 'workoutSessions' | 'dailyActivities' | 'weightLogs'
  >
): PeriodMetrics {
  const inRange = (d: string) => d >= startDate && d <= endDate;

  let workoutsCount = 0;
  let workoutSets = 0;
  let workoutMinutes = 0;
  let workoutVolumeKg = 0;

  for (const session of input.workoutSessions) {
    if (!session?.date || !inRange(session.date)) continue;
    workoutsCount += 1;
    workoutSets += getSessionSetCount(session);
    workoutMinutes += session.durationMin ?? 0;
    workoutVolumeKg += getSessionVolume(session);
  }

  const nutritionByDate = new Map<string, { calories: number; proteinG: number }>();
  for (const log of input.foodLogs) {
    if (!log?.date || !inRange(log.date)) continue;
    const prev = nutritionByDate.get(log.date) ?? { calories: 0, proteinG: 0 };
    prev.calories += Number.isFinite(log.calories) ? log.calories : 0;
    prev.proteinG += Number.isFinite(log.proteinG) ? log.proteinG : 0;
    nutritionByDate.set(log.date, prev);
  }

  const nutritionLoggedDays = nutritionByDate.size;
  let sumCal = 0;
  let sumProt = 0;
  for (const val of nutritionByDate.values()) {
    sumCal += val.calories;
    sumProt += val.proteinG;
  }

  const avgCalories =
    nutritionLoggedDays > 0 ? Math.round(sumCal / nutritionLoggedDays) : 0;
  const avgProteinG =
    nutritionLoggedDays > 0 ? Math.round(sumProt / nutritionLoggedDays) : 0;

  let totalSteps = 0;
  let waterLoggedDays = 0;
  let sumWater = 0;

  for (const [dateKey, act] of Object.entries(input.dailyActivities)) {
    if (!act || !inRange(dateKey)) continue;
    totalSteps += Math.max(0, act.steps ?? 0);
    if ((act.waterMl ?? 0) > 0) {
      waterLoggedDays += 1;
      sumWater += act.waterMl;
    }
  }

  const safeElapsed = Math.max(1, elapsedDays);
  const avgSteps = Math.round(totalSteps / safeElapsed);
  const avgWaterMl =
    waterLoggedDays > 0 ? Math.round(sumWater / waterLoggedDays) : 0;

  let weightSum = 0;
  let weightCount = 0;
  for (const entry of input.weightLogs) {
    if (!entry?.date || !inRange(entry.date)) continue;
    if (Number.isFinite(entry.weightKg) && entry.weightKg > 0) {
      weightSum += entry.weightKg;
      weightCount += 1;
    }
  }
  const avgWeightKg =
    weightCount > 0 ? Math.round((weightSum / weightCount) * 10) / 10 : null;

  const rangeLabelBg =
    startDate === endDate
      ? formatDateKeyShortBg(startDate)
      : `${formatDateKeyShortBg(startDate)} – ${formatDateKeyShortBg(endDate)}`;

  return {
    startDate,
    endDate,
    rangeLabelBg,
    elapsedDays: safeElapsed,
    workoutsCount,
    workoutSets,
    workoutMinutes: Math.round(workoutMinutes),
    workoutVolumeKg: Math.round(workoutVolumeKg),
    nutritionLoggedDays,
    avgCalories,
    avgProteinG,
    totalSteps: Math.round(totalSteps),
    avgSteps,
    waterLoggedDays,
    avgWaterMl,
    avgWeightKg,
  };
}

function buildWeeklyInsightBg(
  current: PeriodMetrics,
  previous: PeriodMetrics,
  deltas: WeeklyComparisonReport['deltas'],
  goal: FitnessGoal,
  proteinGoalG: number
): string {
  const parts: string[] = [];

  if (current.workoutsCount > 0) {
    if (deltas.workoutVolumePct !== null && deltas.workoutVolumePct >= 5) {
      parts.push(
        `Силовият ти обем нарасна с +${deltas.workoutVolumePct}% спрямо предходния период.`
      );
    } else if (deltas.workoutsCount > 0) {
      parts.push(
        `Записа ${current.workoutsCount} тренировки (+${deltas.workoutsCount} повече от предния период).`
      );
    } else {
      parts.push(
        `Завърши ${current.workoutsCount} ${current.workoutsCount === 1 ? 'тренировка' : 'тренировки'} с общ обем ${current.workoutVolumeKg.toLocaleString('bg-BG')} кг.`
      );
    }
  } else {
    parts.push('Все още няма записана тренировка за текущия период.');
  }

  if (deltas.avgWeightKg !== null) {
    const sign = deltas.avgWeightKg > 0 ? '+' : '';
    if (goal === 'lose' && deltas.avgWeightKg < 0) {
      parts.push(
        `Средното тегло се движи отлично (${deltas.avgWeightKg} кг) към целта за отслабване.`
      );
    } else if (goal === 'gain' && deltas.avgWeightKg > 0) {
      parts.push(
        `Средното тегло се покачва контролирано (${sign}${deltas.avgWeightKg} кг).`
      );
    } else if (Math.abs(deltas.avgWeightKg) >= 0.1) {
      parts.push(`Средна промяна в теглото: ${sign}${deltas.avgWeightKg} кг.`);
    }
  } else if (
    current.nutritionLoggedDays > 0 &&
    current.avgProteinG >= proteinGoalG * 0.95
  ) {
    parts.push(
      `Отличен среден прием на протеин (${current.avgProteinG} г/ден)!`
    );
  }

  return parts.join(' ');
}

export function computeWeeklyComparisonReport(
  input: WeeklyReportInput
): WeeklyComparisonReport {
  const ranges = getComparisonDateRanges(input.mode, input.todayKey);

  const current = aggregatePeriodMetrics(
    ranges.currentStart,
    ranges.currentEnd,
    ranges.currentElapsedDays,
    input
  );
  const previous = aggregatePeriodMetrics(
    ranges.prevStart,
    ranges.prevEnd,
    ranges.prevElapsedDays,
    input
  );

  const workoutVolumeDiff = current.workoutVolumeKg - previous.workoutVolumeKg;
  const workoutVolumePct =
    previous.workoutVolumeKg > 0
      ? Math.round((workoutVolumeDiff / previous.workoutVolumeKg) * 100)
      : null;

  const avgCaloriesDelta =
    current.nutritionLoggedDays > 0 && previous.nutritionLoggedDays > 0
      ? current.avgCalories - previous.avgCalories
      : null;

  const avgProteinDelta =
    current.nutritionLoggedDays > 0 && previous.nutritionLoggedDays > 0
      ? current.avgProteinG - previous.avgProteinG
      : null;

  const avgWaterDelta =
    current.waterLoggedDays > 0 && previous.waterLoggedDays > 0
      ? current.avgWaterMl - previous.avgWaterMl
      : null;

  const avgWeightDelta =
    current.avgWeightKg !== null && previous.avgWeightKg !== null
      ? Math.round((current.avgWeightKg - previous.avgWeightKg) * 10) / 10
      : null;

  const deltas: WeeklyComparisonReport['deltas'] = {
    workoutsCount: current.workoutsCount - previous.workoutsCount,
    workoutVolumeKg: workoutVolumeDiff,
    workoutVolumePct,
    avgCalories: avgCaloriesDelta,
    avgProteinG: avgProteinDelta,
    avgSteps: current.avgSteps - previous.avgSteps,
    avgWaterMl: avgWaterDelta,
    avgWeightKg: avgWeightDelta,
  };

  const insightBg = buildWeeklyInsightBg(
    current,
    previous,
    deltas,
    input.goal,
    input.proteinGoalG
  );

  return {
    mode: input.mode,
    current,
    previous,
    deltas,
    insightBg,
  };
}

export function formatShareableWeeklyReportBg(
  report: WeeklyComparisonReport,
  athleteName?: string
): string {
  const cur = report.current;
  const d = report.deltas;
  const title =
    report.mode === 'rolling7'
      ? `FitBG Седмичен отчет (${cur.rangeLabelBg})`
      : `FitBG Отчет за седмицата (${cur.rangeLabelBg})`;

  const fmtSigned = (n: number, unit: string) =>
    `${n > 0 ? '+' : ''}${n}${unit}`;

  const lines: string[] = [
    `📊 ${title}${athleteName ? ` — ${athleteName}` : ''}`,
    `🏋️ Тренировки: ${cur.workoutsCount} (${fmtSigned(d.workoutsCount, '')}) · Обем: ${cur.workoutVolumeKg.toLocaleString('bg-BG')} кг${d.workoutVolumePct !== null ? ` (${fmtSigned(d.workoutVolumePct, '%')})` : ''}`,
    `👟 Крачки: ср. ${cur.avgSteps.toLocaleString('bg-BG')}/ден (${fmtSigned(d.avgSteps, '')})`,
  ];

  if (cur.nutritionLoggedDays > 0) {
    lines.push(
      `🍽️ Хранене: ср. ${cur.avgCalories} kcal · Протеин ${cur.avgProteinG} г/ден`
    );
  }
  if (cur.waterLoggedDays > 0) {
    lines.push(
      `💧 Вода: ср. ${(cur.avgWaterMl / 1000).toFixed(2)} л/ден`
    );
  }
  if (cur.avgWeightKg !== null) {
    lines.push(
      `⚖️ Ср. тегло: ${cur.avgWeightKg} кг${d.avgWeightKg !== null ? ` (${fmtSigned(d.avgWeightKg, ' кг')})` : ''}`
    );
  }
  lines.push(`💡 ${report.insightBg}`);

  return lines.join('\n');
}
