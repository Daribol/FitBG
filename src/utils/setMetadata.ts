import { COLORS } from '../theme/colors';
import type { WorkoutSession, WorkoutSetType } from '../types/fitness';
import { sortSessionsNewestFirst } from './workoutStats';

export const SET_TYPE_ORDER: WorkoutSetType[] = [
  'working',
  'warmup',
  'dropset',
  'failure',
];

export const RPE_OPTIONS = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10] as const;

export function cycleSetType(current?: WorkoutSetType): WorkoutSetType {
  const safe: WorkoutSetType = current ?? 'working';
  const idx = SET_TYPE_ORDER.indexOf(safe);
  if (idx < 0) return 'warmup';
  return SET_TYPE_ORDER[(idx + 1) % SET_TYPE_ORDER.length];
}

export interface SetTypeBadgeMeta {
  short: string;
  fullBg: string;
  color: string;
  bg: string;
}

export function getSetTypeBadge(
  type: WorkoutSetType | undefined,
  workingNumber: number
): SetTypeBadgeMeta {
  switch (type) {
    case 'warmup':
      return {
        short: 'З',
        fullBg: 'Загрявка',
        color: COLORS.calories,
        bg: COLORS.caloriesMuted,
      };
    case 'dropset':
      return {
        short: 'Д',
        fullBg: 'Дроп серия',
        color: COLORS.protein,
        bg: COLORS.proteinMuted,
      };
    case 'failure':
      return {
        short: 'О',
        fullBg: 'До отказ',
        color: COLORS.danger,
        bg: COLORS.dangerMuted,
      };
    default:
      return {
        short: String(workingNumber),
        fullBg: 'Работна серия',
        color: COLORS.textSecondary,
        bg: COLORS.surfaceElevated,
      };
  }
}

/**
 * Assigns 1-based numbers to non-warmup sets so warmup sets ("З") do not
 * inflate the working set numbers (e.g. З, З, 1, 2, 3).
 */
export function computeWorkingSetNumbers(
  sets: { setType?: WorkoutSetType }[]
): number[] {
  let workingIdx = 0;
  return sets.map((s) => {
    if (s.setType === 'warmup') {
      return 0;
    }
    workingIdx += 1;
    return workingIdx;
  });
}

export function getRpeDescriptionBg(rpe: number): string {
  if (rpe <= 6.5) return 'Леко — 3–4 повторения в резерв';
  if (rpe <= 7.5) return 'Умерено — ~2.5–3 повторения в резерв';
  if (rpe <= 8) return 'Стабилно тежко — 2 повторения в резерв';
  if (rpe <= 8.5) return 'Тежко — 1–2 повторения в резерв';
  if (rpe <= 9) return 'Много тежко — 1 повторение в резерв';
  if (rpe < 10) return 'Почти до отказ — може би още 1 повт.';
  return 'Максимално усилие — пълен отказ (0 в резерв)';
}

export function getRpeColor(rpe: number): string {
  if (rpe >= 9.5) return COLORS.danger;
  if (rpe >= 8.5) return COLORS.calories;
  if (rpe >= 7.5) return COLORS.accent;
  return COLORS.protein;
}

export function getLastNoteForExercise(
  sessions: WorkoutSession[],
  exerciseId: string
): string | null {
  for (const session of sortSessionsNewestFirst(sessions)) {
    const entry = session.exercises.find((e) => e.exerciseId === exerciseId);
    const trimmed = entry?.notes?.trim();
    if (trimmed) return trimmed;
  }
  return null;
}
