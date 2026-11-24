import type {
  DailyActivity,
  Exercise,
  FoodLog,
  UserProfile,
  WorkoutRoutine,
  WorkoutSession,
} from '../types/fitness';
import { EXERCISE_DATABASE, READY_ROUTINES } from './exercises';
import {
  calculateNutritionPlan,
  calculateStepCalories,
  getDateKeyOffset,
  getTodayDateKey,
} from '../utils/nutritionCalculator';

const DEFAULT_WEIGHT = 80;

const defaultPlan = calculateNutritionPlan({
  gender: 'male',
  age: 27,
  heightCm: 180,
  weightKg: DEFAULT_WEIGHT,
  activityLevel: 'moderate',
  goal: 'maintain',
});

export const INITIAL_USER_PROFILE: UserProfile = {
  name: 'Атлет',
  gender: 'male',
  age: 27,
  heightCm: 180,
  weightKg: DEFAULT_WEIGHT,
  activityLevel: 'moderate',
  goal: 'maintain',
  dailyCalorieGoal: defaultPlan.dailyCalorieGoal,
  proteinGoalG: defaultPlan.proteinGoalG,
  carbsGoalG: defaultPlan.carbsGoalG,
  fatsGoalG: defaultPlan.fatsGoalG,
  dailyStepGoal: defaultPlan.dailyStepGoal,
  onboardingCompleted: false,
  isManualGoalOverride: false,
};

export const SEED_EXERCISES: Exercise[] = EXERCISE_DATABASE;
export const SEED_ROUTINES: WorkoutRoutine[] = READY_ROUTINES;

export function createSeedWorkoutSessions(): WorkoutSession[] {
  const twoDaysAgo = getDateKeyOffset(-2);
  const fourDaysAgo = getDateKeyOffset(-4);

  return [
    {
      id: 'session-seed-1',
      date: twoDaysAgo,
      title: 'Горна част — Сила',
      durationMin: 54,
      completed: true,
      exercises: [
        {
          id: 'se-1',
          exerciseId: 'ex-bench-press',
          exerciseName: 'Изтласкване от лег с щанга',
          muscleGroup: 'Гърди',
          primaryMuscleKey: 'chest',
          sets: [
            { id: 's-1', setNumber: 1, weightKg: 75, reps: 8, completed: true },
            { id: 's-2', setNumber: 2, weightKg: 80, reps: 8, completed: true },
            { id: 's-3', setNumber: 3, weightKg: 82.5, reps: 6, completed: true },
          ],
        },
        {
          id: 'se-2',
          exerciseId: 'ex-barbell-row',
          exerciseName: 'Гребане с щанга в наклон',
          muscleGroup: 'Гръб',
          primaryMuscleKey: 'upper_back',
          sets: [
            { id: 's-4', setNumber: 1, weightKg: 70, reps: 10, completed: true },
            { id: 's-5', setNumber: 2, weightKg: 70, reps: 10, completed: true },
            { id: 's-6', setNumber: 3, weightKg: 75, reps: 8, completed: true },
          ],
        },
        {
          id: 'se-3',
          exerciseId: 'ex-overhead-press',
          exerciseName: 'Военна преса с щанга (Раменна преса)',
          muscleGroup: 'Рамене',
          primaryMuscleKey: 'shoulders',
          sets: [
            { id: 's-7', setNumber: 1, weightKg: 45, reps: 8, completed: true },
            { id: 's-8', setNumber: 2, weightKg: 47.5, reps: 8, completed: true },
            { id: 's-9', setNumber: 3, weightKg: 47.5, reps: 7, completed: true },
          ],
        },
      ],
    },
    {
      id: 'session-seed-2',
      date: fourDaysAgo,
      title: 'Долна част — Хипертрофия',
      durationMin: 48,
      completed: true,
      exercises: [
        {
          id: 'se-4',
          exerciseId: 'ex-back-squat',
          exerciseName: 'Клек с щанга на гръб',
          muscleGroup: 'Крака',
          primaryMuscleKey: 'quads',
          sets: [
            { id: 's-10', setNumber: 1, weightKg: 95, reps: 8, completed: true },
            { id: 's-11', setNumber: 2, weightKg: 100, reps: 6, completed: true },
            { id: 's-12', setNumber: 3, weightKg: 100, reps: 6, completed: true },
          ],
        },
        {
          id: 'se-5',
          exerciseId: 'ex-rdl',
          exerciseName: 'Румънска тяга с щанга',
          muscleGroup: 'Крака',
          primaryMuscleKey: 'hamstrings',
          sets: [
            { id: 's-13', setNumber: 1, weightKg: 85, reps: 10, completed: true },
            { id: 's-14', setNumber: 2, weightKg: 90, reps: 9, completed: true },
            { id: 's-15', setNumber: 3, weightKg: 90, reps: 8, completed: true },
          ],
        },
      ],
    },
  ];
}

export function createSeedFoodLogs(): FoodLog[] {
  const today = getTodayDateKey();
  return [
    {
      id: 'food-seed-1',
      date: today,
      meal: 'Закуска',
      name: 'Овесени ядки със скир и боровинки',
      calories: 445,
      proteinG: 32,
      carbsG: 56,
      fatsG: 9,
      grams: 310,
      source: 'manual',
    },
    {
      id: 'food-seed-2',
      date: today,
      meal: 'Обяд',
      name: 'Пилешко филе на грил с басмати ориз и салата',
      calories: 640,
      proteinG: 54,
      carbsG: 68,
      fatsG: 14,
      grams: 420,
      source: 'ai_photo',
    },
    {
      id: 'food-seed-3',
      date: today,
      meal: 'Снакс',
      name: 'Протеинов бар (шоколад и фъстъци)',
      calories: 225,
      proteinG: 20,
      carbsG: 18,
      fatsG: 8,
      grams: 60,
      source: 'barcode',
    },
  ];
}

export function createSeedDailyActivities(
  stepGoal: number = INITIAL_USER_PROFILE.dailyStepGoal,
  weightKg: number = INITIAL_USER_PROFILE.weightKg
): Record<string, DailyActivity> {
  const today = getTodayDateKey();
  const days = [
    { offset: -6, steps: 7820, waterMl: 2100 },
    { offset: -5, steps: 9340, waterMl: 2500 },
    { offset: -4, steps: 10420, waterMl: 2750 },
    { offset: -3, steps: 6890, waterMl: 2000 },
    { offset: -2, steps: 9710, waterMl: 2600 },
    { offset: -1, steps: 8650, waterMl: 2300 },
    { offset: 0, steps: 6420, waterMl: 1500 },
  ];

  const record: Record<string, DailyActivity> = {};
  for (const d of days) {
    const dateKey = d.offset === 0 ? today : getDateKeyOffset(d.offset);
    record[dateKey] = {
      date: dateKey,
      steps: d.steps,
      stepGoal,
      caloriesFromSteps: calculateStepCalories(d.steps, weightKg),
      waterMl: d.waterMl,
    };
  }
  return record;
}
