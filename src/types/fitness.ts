export type Gender = 'male' | 'female';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';

export type FitnessGoal = 'lose' | 'maintain' | 'gain';

export type MealType = 'Закуска' | 'Обяд' | 'Вечеря' | 'Снакс';

export type FoodSource = 'manual' | 'barcode' | 'ai_photo';

export type MuscleGroup =
  | 'Гърди'
  | 'Гръб'
  | 'Крака'
  | 'Рамене'
  | 'Бицепс'
  | 'Трицепс'
  | 'Корем'
  | 'Седалище'
  | 'Прасци';

export type MuscleKey =
  | 'chest'
  | 'lats'
  | 'upper_back'
  | 'lower_back'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'abs'
  | 'forearms';

export type EquipmentType =
  | 'Щанга'
  | 'Дъмбели'
  | 'Машина'
  | 'Скрипец'
  | 'Собствено тегло'
  | 'Лост';

export interface UserProfile {
  name?: string;
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: FitnessGoal;
  dailyCalorieGoal: number;
  proteinGoalG: number;
  carbsGoalG: number;
  fatsGoalG: number;
  dailyStepGoal: number;
  onboardingCompleted: boolean;
  isManualGoalOverride?: boolean;
}

export interface Exercise {
  id: string;
  name: string;
  nameEn: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: EquipmentType;
  instructions: string[];
  primaryMuscleKey: MuscleKey;
  secondaryMuscleKeys: MuscleKey[];
  isCustom?: boolean;
}

export interface CustomExerciseInput {
  name: string;
  nameEn?: string;
  muscleGroup: MuscleGroup;
  primaryMuscleKey?: MuscleKey;
  secondaryMuscles?: MuscleGroup[];
  equipment: EquipmentType;
  instructions?: string[];
}

export type WorkoutSetType = 'working' | 'warmup' | 'dropset' | 'failure';

export interface WorkoutSet {
  id: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  completed: boolean;
  setType?: WorkoutSetType;
  rpe?: number;
}

export interface WorkoutExerciseEntry {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: MuscleGroup;
  primaryMuscleKey: MuscleKey;
  sets: WorkoutSet[];
  notes?: string;
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  exercises: WorkoutExerciseEntry[];
  durationMin?: number;
  completed?: boolean;
  updatedAt?: number;
}

export interface WorkoutRoutine {
  id: string;
  title: string;
  subtitle: string;
  level: 'Начинаещ' | 'Средно ниво' | 'Напреднал';
  daysPerWeek: number;
  estimatedMinutes: number;
  targetMuscles: MuscleGroup[];
  exerciseIds: string[];
  defaultSets: number;
  defaultReps: string;
  isCustom?: boolean;
  /** Per-exercise target sets (custom routines). Falls back to defaultSets. */
  exerciseSets?: Record<string, number>;
}

export interface ActiveWorkoutSet {
  id: string;
  weight: string;
  reps: string;
  completed: boolean;
  setType?: WorkoutSetType;
  rpe?: number;
}

export interface ActiveWorkoutExercise {
  id: string;
  exerciseId: string;
  sets: ActiveWorkoutSet[];
  notes?: string;
}

export interface ActiveWorkout {
  title: string;
  startedAt: number;
  exercises: ActiveWorkoutExercise[];
}

export interface WorkoutSummary {
  title: string;
  durationMin: number;
  totalVolumeKg: number;
  setsCompleted: number;
  exercisesCount: number;
  prsCount?: number;
  prExerciseNames?: string[];
}

export interface FoodLogIngredient {
  foodId: string;
  name: string;
  grams: number;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatsPer100g: number;
}

export interface FoodLog {
  id: string;
  date: string; // YYYY-MM-DD
  meal: MealType;
  name: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  grams: number;
  source: FoodSource;
  /** Stored when a meal is built or edited as multiple ingredients. */
  ingredients?: FoodLogIngredient[];
  /** Epoch ms of last local create/edit for conflict-free cloud sync. */
  updatedAt?: number;
}

export type FoodCategoryBg =
  | 'Месо и риба'
  | 'Млечни и яйца'
  | 'Въглехидрати'
  | 'Плодове и зеленчуци'
  | 'Мазнини и ядки'
  | 'Добавки и други';

export interface FoodItem {
  id: string;
  name: string;
  brand?: string;
  category?: FoodCategoryBg;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatsPer100g: number;
  defaultGrams?: number;
  barcode?: string;
  isCustom?: boolean;
}

export interface AiRecognizedFoodItem {
  id: string;
  name: string;
  grams: number;
  estimatedGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatsPer100g: number;
  confidence?: number;
}

export interface AiScanUsage {
  date: string; // YYYY-MM-DD
  count: number;
}

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  steps: number;
  stepGoal: number;
  caloriesFromSteps: number;
  waterMl: number;
}

export interface WeightEntry {
  date: string; // YYYY-MM-DD
  weightKg: number; // rounded to 0.1 kg
  note?: string;
  updatedAt?: number;
}

export type WeightRangeFilter = '7d' | '30d' | 'all';

export type BodyMeasurementField =
  | 'waistCm'
  | 'chestCm'
  | 'armCm'
  | 'thighCm'
  | 'hipsCm'
  | 'calfCm';

export interface BodyMeasurementEntry {
  date: string; // YYYY-MM-DD
  waistCm?: number;
  chestCm?: number;
  armCm?: number;
  thighCm?: number;
  hipsCm?: number;
  calfCm?: number;
  note?: string;
  updatedAt?: number;
}

export interface NutritionCalculationInput {
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: FitnessGoal;
}

export interface StarterSplitDay {
  dayLabel: string;
  focus: string;
  details: string;
}

export interface StarterWorkoutSplit {
  name: string;
  frequency: string;
  description: string;
  days: StarterSplitDay[];
}

export interface NutritionPlan {
  bmr: number;
  tdee: number;
  dailyCalorieGoal: number;
  proteinGoalG: number;
  carbsGoalG: number;
  fatsGoalG: number;
  dailyStepGoal: number;
  waterGoalMl: number;
  bmi: number;
  bmiCategoryBg: string;
  starterSplit: StarterWorkoutSplit;
}
