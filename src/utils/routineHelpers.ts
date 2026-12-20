import type {
  Exercise,
  MuscleGroup,
  WorkoutRoutine,
} from '../types/fitness';

export type RoutineBuilderMode = 'create' | 'edit' | 'duplicate';

export interface RoutineDraftItem {
  exerciseId: string;
  sets: number;
}

export const ROUTINE_LEVEL_OPTIONS: WorkoutRoutine['level'][] = [
  'Начинаещ',
  'Средно ниво',
  'Напреднал',
];

export const ROUTINE_REP_PRESETS = [
  '4–6',
  '6–10',
  '8–12',
  '10–15',
  '12–20',
] as const;

export const MAX_ROUTINE_TITLE_LENGTH = 50;

export function buildDuplicateRoutineTitle(sourceTitle: string): string {
  const base = sourceTitle.trim();
  const suffix = ' (моя)';
  if (!base) return 'Моя програма';
  if (base.endsWith(suffix)) {
    return base.slice(0, MAX_ROUTINE_TITLE_LENGTH);
  }
  const maxBaseLen = MAX_ROUTINE_TITLE_LENGTH - suffix.length;
  const clipped = base.length > maxBaseLen ? base.slice(0, maxBaseLen).trim() : base;
  return `${clipped}${suffix}`;
}

export function extractRoutineDraftItems(
  routine: WorkoutRoutine
): RoutineDraftItem[] {
  return routine.exerciseIds.map((exerciseId) => ({
    exerciseId,
    sets: Math.min(
      10,
      Math.max(1, routine.exerciseSets?.[exerciseId] ?? routine.defaultSets ?? 3)
    ),
  }));
}

export function moveRoutineItem(
  items: RoutineDraftItem[],
  index: number,
  direction: -1 | 1
): RoutineDraftItem[] {
  const targetIndex = index + direction;
  if (
    index < 0 ||
    index >= items.length ||
    targetIndex < 0 ||
    targetIndex >= items.length
  ) {
    return items;
  }
  const copy = [...items];
  const temp = copy[index];
  copy[index] = copy[targetIndex];
  copy[targetIndex] = temp;
  return copy;
}

export function buildRoutinePayload(input: {
  title: string;
  subtitle?: string;
  level: WorkoutRoutine['level'];
  defaultReps: string;
  items: RoutineDraftItem[];
  catalog: Exercise[];
  daysPerWeek?: number;
}): Omit<WorkoutRoutine, 'id' | 'isCustom'> {
  const byId = new Map(input.catalog.map((e) => [e.id, e]));
  const targetMuscles: MuscleGroup[] = [];

  for (const item of input.items) {
    const meta = byId.get(item.exerciseId);
    if (meta && !targetMuscles.includes(meta.muscleGroup)) {
      targetMuscles.push(meta.muscleGroup);
    }
  }

  const totalSets = input.items.reduce((sum, i) => sum + i.sets, 0);
  const autoSubtitle = `${input.items.length} ${
    input.items.length === 1 ? 'упражнение' : 'упражнения'
  } · ${totalSets} серии`;
  const cleanSubtitle = input.subtitle?.trim() || autoSubtitle;
  const cleanReps = input.defaultReps.trim() || '8–12';

  return {
    title: input.title.trim().slice(0, MAX_ROUTINE_TITLE_LENGTH),
    subtitle: cleanSubtitle,
    level: input.level,
    daysPerWeek: input.daysPerWeek ?? 3,
    estimatedMinutes: Math.max(10, Math.round(totalSets * 2.5)),
    targetMuscles,
    exerciseIds: input.items.map((i) => i.exerciseId),
    defaultSets: input.items[0]?.sets ?? 3,
    defaultReps: cleanReps,
    exerciseSets: Object.fromEntries(
      input.items.map((i) => [i.exerciseId, i.sets])
    ),
  };
}
