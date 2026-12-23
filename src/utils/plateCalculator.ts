import type { WorkoutSession, WorkoutSetType } from '../types/fitness';
import { estimateOneRepMax } from './nutritionCalculator';

export const BAR_WEIGHT_OPTIONS = [
  { weightKg: 20, label: '20 кг', subtitle: 'Олимпийски' },
  { weightKg: 15, label: '15 кг', subtitle: 'Дамски / Къс' },
  { weightKg: 10, label: '10 кг', subtitle: 'EZ / Лек лост' },
  { weightKg: 0, label: '0 кг', subtitle: 'Машина / Дискове' },
] as const;

export const QUICK_TARGET_WEIGHTS = [
  40, 60, 80, 100, 120, 140, 160, 180,
] as const;

export interface PlateSpec {
  weightKg: number;
  color: string;
  textColor: string;
  heightRatio: number; // 0.42..1.0 relative to sleeve plot height
  thicknessPx: number;
}

export const METRIC_PLATE_SPECS: PlateSpec[] = [
  {
    weightKg: 25,
    color: '#EF4444',
    textColor: '#FFFFFF',
    heightRatio: 1.0,
    thicknessPx: 22,
  },
  {
    weightKg: 20,
    color: '#3B82F6',
    textColor: '#FFFFFF',
    heightRatio: 0.96,
    thicknessPx: 20,
  },
  {
    weightKg: 15,
    color: '#EAB308',
    textColor: '#090B0E',
    heightRatio: 0.86,
    thicknessPx: 18,
  },
  {
    weightKg: 10,
    color: '#22C55E',
    textColor: '#090B0E',
    heightRatio: 0.74,
    thicknessPx: 16,
  },
  {
    weightKg: 5,
    color: '#F8FAFC',
    textColor: '#090B0E',
    heightRatio: 0.6,
    thicknessPx: 13,
  },
  {
    weightKg: 2.5,
    color: '#FB923C',
    textColor: '#090B0E',
    heightRatio: 0.5,
    thicknessPx: 11,
  },
  {
    weightKg: 1.25,
    color: '#94A3B8',
    textColor: '#090B0E',
    heightRatio: 0.42,
    thicknessPx: 9,
  },
];

export interface PlateCountPerSide {
  weightKg: number;
  count: number;
  spec: PlateSpec;
}

export interface PlateLoadoutResult {
  targetWeightKg: number;
  barWeightKg: number;
  achievedWeightKg: number;
  perSideKg: number;
  remainderKg: number;
  belowBarWeight: boolean;
  platesPerSide: PlateCountPerSide[];
  flatPlatesPerSide: PlateSpec[];
}

export function calculatePlateLoadout(
  targetWeightKg: number,
  barWeightKg: number = 20,
  include25Kg: boolean = false
): PlateLoadoutResult {
  const safeBar = Math.max(0, Math.round(barWeightKg * 100) / 100);
  const safeTarget =
    Number.isFinite(targetWeightKg) && targetWeightKg > 0
      ? Math.min(600, Math.round(targetWeightKg * 100) / 100)
      : 0;

  if (safeTarget < safeBar) {
    return {
      targetWeightKg: safeTarget,
      barWeightKg: safeBar,
      achievedWeightKg: safeBar,
      perSideKg: 0,
      remainderKg: 0,
      belowBarWeight: safeTarget > 0,
      platesPerSide: [],
      flatPlatesPerSide: [],
    };
  }

  const availableSpecs = include25Kg
    ? METRIC_PLATE_SPECS
    : METRIC_PLATE_SPECS.filter((p) => p.weightKg !== 25);

  let remainingPerSide = (safeTarget - safeBar) / 2;
  const platesPerSide: PlateCountPerSide[] = [];
  const flatPlatesPerSide: PlateSpec[] = [];

  for (const spec of availableSpecs) {
    // Small epsilon prevents IEEE 754 float issues like 2.4999999999999996 / 1.25
    const count = Math.floor((remainingPerSide + 1e-6) / spec.weightKg);
    if (count > 0) {
      platesPerSide.push({ weightKg: spec.weightKg, count, spec });
      for (let i = 0; i < count; i += 1) {
        flatPlatesPerSide.push(spec);
      }
      remainingPerSide =
        Math.round((remainingPerSide - count * spec.weightKg) * 1000) / 1000;
    }
  }

  const perSideKg =
    Math.round(
      platesPerSide.reduce((sum, p) => sum + p.weightKg * p.count, 0) * 100
    ) / 100;
  const achievedWeightKg = Math.round((safeBar + perSideKg * 2) * 100) / 100;
  const remainderKg =
    Math.max(0, Math.round((safeTarget - achievedWeightKg) * 100) / 100);

  return {
    targetWeightKg: safeTarget,
    barWeightKg: safeBar,
    achievedWeightKg,
    perSideKg,
    remainderKg,
    belowBarWeight: false,
    platesPerSide,
    flatPlatesPerSide,
  };
}

export interface ExerciseHistoricalBest {
  maxWeightKg: number;
  bestRepsAtMaxWeight: number;
  best1RM: number;
}

export function getExerciseHistoricalBest(
  sessions: WorkoutSession[],
  exerciseId: string
): ExerciseHistoricalBest | null {
  let maxWeightKg = 0;
  let bestRepsAtMaxWeight = 0;
  let best1RM = 0;
  let hasAny = false;

  for (const session of sessions) {
    for (const entry of session.exercises) {
      if (entry.exerciseId !== exerciseId) continue;
      for (const set of entry.sets) {
        if (
          !set.completed ||
          set.reps <= 0 ||
          set.weightKg <= 0 ||
          set.setType === 'warmup'
        ) {
          continue;
        }
        hasAny = true;
        if (
          set.weightKg > maxWeightKg ||
          (set.weightKg === maxWeightKg && set.reps > bestRepsAtMaxWeight)
        ) {
          maxWeightKg = set.weightKg;
          bestRepsAtMaxWeight = set.reps;
        }
        const est = estimateOneRepMax(set.weightKg, set.reps);
        if (est > best1RM) {
          best1RM = est;
        }
      }
    }
  }

  if (!hasAny) return null;

  return {
    maxWeightKg,
    bestRepsAtMaxWeight,
    best1RM: Math.round(best1RM * 10) / 10,
  };
}

export type SetPrKind = 'weight_pr' | '1rm_pr' | null;

export function evaluateSetPersonalRecord(
  weightKg: number,
  reps: number,
  historicalBest: ExerciseHistoricalBest | null,
  setType?: WorkoutSetType
): {
  isPr: boolean;
  kind: SetPrKind;
  estimated1RM: number;
} {
  if (weightKg <= 0 || reps <= 0) {
    return { isPr: false, kind: null, estimated1RM: 0 };
  }

  const estimated1RM = Math.round(estimateOneRepMax(weightKg, reps) * 10) / 10;
  if (!historicalBest || setType === 'warmup') {
    return { isPr: false, kind: null, estimated1RM };
  }

  const beatsWeight =
    weightKg > historicalBest.maxWeightKg ||
    (weightKg === historicalBest.maxWeightKg &&
      reps > historicalBest.bestRepsAtMaxWeight);

  if (beatsWeight) {
    return { isPr: true, kind: 'weight_pr', estimated1RM };
  }

  if (estimated1RM > historicalBest.best1RM + 0.2) {
    return { isPr: true, kind: '1rm_pr', estimated1RM };
  }

  return { isPr: false, kind: null, estimated1RM };
}
