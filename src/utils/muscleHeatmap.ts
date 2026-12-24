import { COLORS } from '../theme/colors';
import type { Exercise, MuscleKey, WorkoutSession } from '../types/fitness';
import { getDateKeyOffset } from './nutritionCalculator';
import { getMondayOffsetForDate } from './weeklyReport';

export type HeatmapRangeMode = '7d' | 'week' | '30d';

export type MuscleLoadTier = 'none' | 'low' | 'moderate' | 'optimal' | 'high';

export const ALL_MUSCLE_KEYS: MuscleKey[] = [
  'chest',
  'lats',
  'upper_back',
  'lower_back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
];

export interface MuscleWorkloadStats {
  key: MuscleKey;
  directSets: number;
  secondarySets: number;
  effectiveSets: number; // directSets + 0.5 * secondarySets
  directVolumeKg: number;
  tier: MuscleLoadTier;
  fillColor: string;
  strokeColor: string;
  tierLabelBg: string;
  lastTrainedDate: string | null;
  daysSinceTrained: number | null;
}

export interface MuscleHeatmapReport {
  range: HeatmapRangeMode;
  startDate: string;
  endDate: string;
  sessionsInRange: number;
  totalDirectSets: number;
  byMuscle: Record<MuscleKey, MuscleWorkloadStats>;
  rankedMuscles: MuscleWorkloadStats[];
  untrainedMuscles: MuscleKey[];
}

export function getHeatmapTierMeta(
  effectiveSets: number,
  range: HeatmapRangeMode
): {
  tier: MuscleLoadTier;
  fillColor: string;
  strokeColor: string;
  labelBg: string;
} {
  if (effectiveSets <= 0) {
    return {
      tier: 'none',
      fillColor: 'rgba(148, 163, 184, 0.11)',
      strokeColor: 'transparent',
      labelBg: 'Ненатоварен',
    };
  }

  const scale = range === '30d' ? 4 : 1;
  if (effectiveSets < 5 * scale) {
    return {
      tier: 'low',
      fillColor: 'rgba(56, 189, 248, 0.62)',
      strokeColor: COLORS.protein,
      labelBg: 'Леко (поддържащо)',
    };
  }
  if (effectiveSets < 10 * scale) {
    return {
      tier: 'moderate',
      fillColor: 'rgba(198, 255, 51, 0.82)',
      strokeColor: COLORS.accent,
      labelBg: 'Умерено',
    };
  }
  if (effectiveSets < 16 * scale) {
    return {
      tier: 'optimal',
      fillColor: '#FB923C',
      strokeColor: '#FDBA74',
      labelBg: 'Оптимално',
    };
  }
  return {
    tier: 'high',
    fillColor: '#FF5A52',
    strokeColor: '#FCA5A5',
    labelBg: 'Висок обем',
  };
}

function diffCalendarDays(fromDateKey: string, toDateKey: string): number {
  const [y1, m1, d1] = fromDateKey.split('-').map(Number);
  const [y2, m2, d2] = toDateKey.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.max(0, Math.round((t2 - t1) / 86400000));
}

export function formatDaysSinceTrainedBg(days: number | null): string {
  if (days === null) return 'Няма записи';
  if (days === 0) return 'Трениран днес';
  if (days === 1) return 'Вчера (възстановява се)';
  if (days === 2) return 'Преди 2 дни';
  return `Преди ${days} дни (свеж)`;
}

export function getHeatmapDateRange(
  range: HeatmapRangeMode,
  todayKey: string
): { startDate: string; endDate: string } {
  if (range === '30d') {
    return { startDate: getDateKeyOffset(-29, todayKey), endDate: todayKey };
  }
  if (range === 'week') {
    const monOffset = getMondayOffsetForDate(todayKey);
    return {
      startDate: getDateKeyOffset(monOffset, todayKey),
      endDate: todayKey,
    };
  }
  return { startDate: getDateKeyOffset(-6, todayKey), endDate: todayKey };
}

export function computeMuscleHeatmapReport(input: {
  sessions: WorkoutSession[];
  exercises: Exercise[];
  todayKey: string;
  range: HeatmapRangeMode;
}): MuscleHeatmapReport {
  const { sessions, exercises, todayKey, range } = input;
  const { startDate, endDate } = getHeatmapDateRange(range, todayKey);
  const catalogById = new Map(exercises.map((e) => [e.id, e]));

  const acc: Record<
    MuscleKey,
    {
      directSets: number;
      secondarySets: number;
      directVolumeKg: number;
      lastTrainedDate: string | null;
    }
  > = {
    chest: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
    lats: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
    upper_back: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
    lower_back: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
    shoulders: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
    biceps: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
    triceps: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
    forearms: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
    abs: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
    quads: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
    hamstrings: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
    glutes: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
    calves: { directSets: 0, secondarySets: 0, directVolumeKg: 0, lastTrainedDate: null },
  };

  let sessionsInRange = 0;
  let totalDirectSets = 0;

  for (const session of sessions) {
    if (!session?.date || session.date > todayKey) continue;
    const inPeriod = session.date >= startDate && session.date <= endDate;
    let sessionHadWorkingSets = false;

    for (const entry of session.exercises) {
      const primaryKey = entry.primaryMuscleKey;
      if (!primaryKey || !acc[primaryKey]) continue;

      const workingSets = entry.sets.filter(
        (s) => s.completed && s.reps > 0 && s.setType !== 'warmup'
      );
      if (workingSets.length === 0) continue;

      sessionHadWorkingSets = true;

      // Track last trained date across all history (direct work)
      const prevLast = acc[primaryKey].lastTrainedDate;
      if (!prevLast || session.date > prevLast) {
        acc[primaryKey].lastTrainedDate = session.date;
      }

      if (!inPeriod) continue;

      const setCnt = workingSets.length;
      const vol = workingSets.reduce((s, x) => s + x.weightKg * x.reps, 0);
      acc[primaryKey].directSets += setCnt;
      acc[primaryKey].directVolumeKg += vol;
      totalDirectSets += setCnt;

      const catalogMeta = catalogById.get(entry.exerciseId);
      const secKeys = catalogMeta?.secondaryMuscleKeys ?? [];
      for (const secKey of secKeys) {
        if (secKey !== primaryKey && acc[secKey]) {
          acc[secKey].secondarySets += setCnt;
        }
      }
    }

    if (inPeriod && sessionHadWorkingSets) {
      sessionsInRange += 1;
    }
  }

  const byMuscle = {} as Record<MuscleKey, MuscleWorkloadStats>;

  for (const key of ALL_MUSCLE_KEYS) {
    const raw = acc[key];
    const effectiveSets =
      Math.round((raw.directSets + raw.secondarySets * 0.5) * 10) / 10;
    const tierMeta = getHeatmapTierMeta(effectiveSets, range);
    const daysSinceTrained = raw.lastTrainedDate
      ? diffCalendarDays(raw.lastTrainedDate, todayKey)
      : null;

    byMuscle[key] = {
      key,
      directSets: raw.directSets,
      secondarySets: raw.secondarySets,
      effectiveSets,
      directVolumeKg: Math.round(raw.directVolumeKg),
      tier: tierMeta.tier,
      fillColor: tierMeta.fillColor,
      strokeColor: tierMeta.strokeColor,
      tierLabelBg: tierMeta.labelBg,
      lastTrainedDate: raw.lastTrainedDate,
      daysSinceTrained,
    };
  }

  const rankedMuscles = ALL_MUSCLE_KEYS.map((k) => byMuscle[k])
    .filter((m) => m.effectiveSets > 0)
    .sort((a, b) => {
      if (b.effectiveSets !== a.effectiveSets) {
        return b.effectiveSets - a.effectiveSets;
      }
      return b.directSets - a.directSets;
    });

  // Major muscles excluding forearms for the "untrained reminder" chips
  const untrainedMuscles = ALL_MUSCLE_KEYS.filter(
    (k) => k !== 'forearms' && byMuscle[k].effectiveSets === 0
  );

  return {
    range,
    startDate,
    endDate,
    sessionsInRange,
    totalDirectSets,
    byMuscle,
    rankedMuscles,
    untrainedMuscles,
  };
}
