import type {
  CustomExerciseInput,
  Exercise,
  MuscleGroup,
  MuscleKey,
} from '../types/fitness';

export const DEFAULT_REST_SECONDS = 90;
export const MIN_REST_SECONDS = 15;
export const MAX_REST_SECONDS = 600;

export const REST_TIMER_PRESETS = [
  30, 45, 60, 90, 120, 150, 180, 240, 300,
] as const;

export const DEFAULT_PRIMARY_KEY_BY_GROUP: Record<MuscleGroup, MuscleKey> = {
  Гърди: 'chest',
  Гръб: 'lats',
  Крака: 'quads',
  Рамене: 'shoulders',
  Бицепс: 'biceps',
  Трицепс: 'triceps',
  Корем: 'abs',
  Седалище: 'glutes',
  Прасци: 'calves',
};

export const SUB_MUSCLE_OPTIONS_BY_GROUP: Partial<
  Record<MuscleGroup, { key: MuscleKey; label: string }[]>
> = {
  Гръб: [
    { key: 'lats', label: 'Широк гръбен' },
    { key: 'upper_back', label: 'Трапец / среден гръб' },
    { key: 'lower_back', label: 'Кръст' },
  ],
  Крака: [
    { key: 'quads', label: 'Предно бедро' },
    { key: 'hamstrings', label: 'Задно бедро' },
  ],
};

export function clampRestSeconds(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_REST_SECONDS;
  const rounded = Math.round(value / 5) * 5;
  return Math.min(MAX_REST_SECONDS, Math.max(MIN_REST_SECONDS, rounded));
}

export function formatRestPresetLabel(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  if (safe <= 90 && safe % 15 === 0) {
    return `${safe}с`;
  }
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function formatRestClock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function parseInstructionsLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-•\d.)]+\s*/, '').trim())
    .filter((line) => line.length > 0);
}

export function buildCustomExerciseObject(
  id: string,
  input: CustomExerciseInput
): Exercise {
  const cleanName = input.name.trim();
  const cleanNameEn = input.nameEn?.trim() || 'Собствено упражнение';
  const subOptions = SUB_MUSCLE_OPTIONS_BY_GROUP[input.muscleGroup];
  const validSubKey = subOptions?.some((o) => o.key === input.primaryMuscleKey)
    ? input.primaryMuscleKey
    : undefined;
  const primaryMuscleKey =
    validSubKey ?? DEFAULT_PRIMARY_KEY_BY_GROUP[input.muscleGroup];

  const secondaryMuscles: MuscleGroup[] = [];
  for (const g of input.secondaryMuscles ?? []) {
    if (g !== input.muscleGroup && !secondaryMuscles.includes(g)) {
      secondaryMuscles.push(g);
    }
  }

  const secondaryMuscleKeys: MuscleKey[] = [];
  for (const g of secondaryMuscles) {
    const k = DEFAULT_PRIMARY_KEY_BY_GROUP[g];
    if (k && k !== primaryMuscleKey && !secondaryMuscleKeys.includes(k)) {
      secondaryMuscleKeys.push(k);
    }
  }

  const instructions = (input.instructions ?? [])
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return {
    id,
    name: cleanName,
    nameEn: cleanNameEn,
    muscleGroup: input.muscleGroup,
    secondaryMuscles,
    equipment: input.equipment,
    instructions,
    primaryMuscleKey,
    secondaryMuscleKeys,
    isCustom: true,
  };
}
