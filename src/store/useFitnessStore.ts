import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import {
  createSeedDailyActivities,
  createSeedFoodLogs,
  createSeedWorkoutSessions,
  INITIAL_USER_PROFILE,
  SEED_EXERCISES,
  SEED_ROUTINES,
} from '../data/seedData';
import type {
  ActiveWorkout,
  ActiveWorkoutSet,
  AiScanUsage,
  BodyMeasurementEntry,
  CustomExerciseInput,
  DailyActivity,
  Exercise,
  FoodItem,
  FoodLog,
  MealType,
  NutritionCalculationInput,
  UserProfile,
  WeightEntry,
  WorkoutRoutine,
  WorkoutSession,
  WorkoutSummary,
} from '../types/fitness';
import {
  buildCustomExerciseObject,
  clampRestSeconds,
  DEFAULT_REST_SECONDS,
} from '../utils/customExercise';
import {
  calculateNutritionPlan,
  calculateStepCalories,
  getTodayDateKey,
} from '../utils/nutritionCalculator';
import { cloneFoodLogsToDate } from '../utils/nutritionCalendar';
import { roundWeightKg, upsertWeightEntry } from '../utils/weightStats';
import {
  buildDuplicateRoutineTitle,
  buildRoutinePayload,
  extractRoutineDraftItems,
} from '../utils/routineHelpers';
import { parseNumber } from '../utils/workoutStats';
import {
  evaluateSetPersonalRecord,
  getExerciseHistoricalBest,
} from '../utils/plateCalculator';
import { toggleIdInList } from '../utils/quickFoods';
import { upsertMeasurementEntry } from '../utils/measurementStats';

export function getConfiguredDailyAiScanLimit(): number {
  const raw = process.env.EXPO_PUBLIC_DAILY_AI_SCAN_LIMIT?.trim();
  if (raw) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
      return Math.round(parsed);
    }
  }
  return 5;
}

export function getTodayAiScanStats(
  usage: AiScanUsage | undefined,
  dailyLimit: number,
  todayKeyOverride?: string
): {
  usedToday: number;
  limit: number;
  remaining: number;
  isLimitReached: boolean;
} {
  const safeLimit = Math.max(1, Math.round(dailyLimit || getConfiguredDailyAiScanLimit()));
  const today = todayKeyOverride ?? getTodayDateKey();
  const usedToday = usage && usage.date === today ? Math.max(0, usage.count) : 0;
  const remaining = Math.max(0, safeLimit - usedToday);
  return {
    usedToday,
    limit: safeLimit,
    remaining,
    isLimitReached: remaining <= 0,
  };
}

export interface ManualGoalOverrideInput {
  dailyCalorieGoal: number;
  proteinGoalG: number;
  carbsGoalG: number;
  fatsGoalG: number;
  dailyStepGoal: number;
}

export interface ProfileUpdateInput extends Partial<NutritionCalculationInput> {
  name?: string;
}

export interface CloudSyncMergePayload {
  profile: UserProfile;
  profileUpdatedAt: number;
  workoutSessions: WorkoutSession[];
  foodLogs: FoodLog[];
  dailyActivities: Record<string, DailyActivity>;
  weightLogs?: WeightEntry[];
  clearedDeletedFoodLogIds?: string[];
  clearedDeletedWorkoutIds?: string[];
  clearedDeletedWeightDates?: string[];
}

interface FitnessState {
  _hasHydrated: boolean;
  profile: UserProfile;
  profileUpdatedAt: number;
  lastLocalMutationAt: number;
  exercises: Exercise[];
  customExercises: Exercise[];
  routines: WorkoutRoutine[];
  restTimerSeconds: number;
  autoStartRestTimer: boolean;
  workoutSessions: WorkoutSession[];
  deletedWorkoutSessionIds: string[];
  activeWorkout: ActiveWorkout | null;
  foodLogs: FoodLog[];
  deletedFoodLogIds: string[];
  customFoods: FoodItem[];
  favoriteFoodIds: string[];
  barcodeFoods: Record<string, FoodItem>;
  dailyActivities: Record<string, DailyActivity>;
  weightLogs: WeightEntry[];
  deletedWeightDates: string[];
  bodyMeasurements: BodyMeasurementEntry[];
  aiScanUsage: AiScanUsage;
  dailyAiScanLimit: number;

  // Actions
  setHasHydrated: (hydrated: boolean) => void;
  completeOnboarding: (input: NutritionCalculationInput & { name?: string }) => void;
  updateProfile: (input: ProfileUpdateInput, recalculateTargets?: boolean) => void;
  overrideGoals: (goals: ManualGoalOverrideInput) => void;
  recalculateGoalsFromProfile: () => void;

  // Food & nutrition
  addFoodLog: (log: Omit<FoodLog, 'id'>) => void;
  updateFoodLog: (
    id: string,
    updates: Partial<Omit<FoodLog, 'id'>>
  ) => void;
  removeFoodLog: (id: string) => void;
  copyFoodLogsFromDate: (
    sourceDateKey: string,
    targetDateKey: string,
    meal?: MealType
  ) => number;
  addCustomFood: (food: Omit<FoodItem, 'id' | 'isCustom'>) => FoodItem;
  removeCustomFood: (id: string) => void;
  toggleFavoriteFood: (foodId: string) => void;
  saveBarcodeFood: (
    barcode: string,
    food: Omit<FoodItem, 'id' | 'barcode' | 'isCustom'>
  ) => FoodItem;

  // AI meal scanner quota
  consumeAiScan: () => boolean;
  setDailyAiScanLimit: (limit: number) => void;
  resetTodayAiScans: () => void;

  // Daily activity (steps & hydration)
  setTodaySteps: (steps: number) => void;
  addTodaySteps: (deltaSteps: number) => void;
  setDailyStepGoal: (goal: number) => void;
  addWater: (deltaMl: number, dateKey?: string) => void;

  // Body weight & circumference measurements
  logWeight: (input: {
    date?: string;
    weightKg: number;
    note?: string;
  }) => void;
  removeWeightLog: (date: string) => void;
  logBodyMeasurement: (
    entry: Omit<BodyMeasurementEntry, 'updatedAt'> & { date?: string }
  ) => void;
  removeBodyMeasurement: (date: string) => void;

  // Workouts
  addWorkoutSession: (session: Omit<WorkoutSession, 'id'>) => void;
  updateWorkoutSession: (
    sessionId: string,
    updates: Partial<Omit<WorkoutSession, 'id'>>
  ) => void;
  removeWorkoutSession: (sessionId: string) => void;
  repeatWorkoutSession: (sessionId: string) => boolean;
  toggleSetCompleted: (sessionId: string, exerciseEntryId: string, setId: string) => void;

  // Active workout logger
  startWorkout: (title: string, items: { exerciseId: string; sets: number }[]) => void;
  addActiveExercise: (exerciseId: string) => void;
  removeActiveExercise: (entryId: string) => void;
  addActiveSet: (entryId: string) => void;
  removeActiveSet: (entryId: string, setId: string) => void;
  updateActiveSet: (
    entryId: string,
    setId: string,
    patch: Partial<Pick<ActiveWorkoutSet, 'weight' | 'reps' | 'setType' | 'rpe'>>
  ) => void;
  updateActiveExerciseNotes: (entryId: string, notes: string) => void;
  toggleActiveSet: (
    entryId: string,
    setId: string,
    fallback?: { weight: string; reps: string }
  ) => void;
  finishWorkout: () => WorkoutSummary | null;
  discardWorkout: () => void;

  // Custom routines, custom exercises & rest timer
  addRoutine: (routine: Omit<WorkoutRoutine, 'id' | 'isCustom'>) => WorkoutRoutine;
  updateRoutine: (
    id: string,
    updates: Omit<WorkoutRoutine, 'id' | 'isCustom'>
  ) => void;
  duplicateRoutine: (id: string, customTitle?: string) => WorkoutRoutine | null;
  removeRoutine: (id: string) => void;
  addCustomExercise: (input: CustomExerciseInput) => Exercise;
  updateCustomExercise: (
    id: string,
    input: CustomExerciseInput
  ) => Exercise | null;
  removeCustomExercise: (id: string) => void;
  setRestTimerSeconds: (seconds: number) => void;
  setAutoStartRestTimer: (enabled: boolean) => void;

  // Cloud sync & utilities
  applyCloudSyncMerge: (payload: CloudSyncMergePayload) => void;
  clearLocalUserData: () => void;
  resetOnboarding: () => void;
  resetDemoData: () => void;
}

function getOrCreateActivityForDate(
  activities: Record<string, DailyActivity>,
  dateKey: string,
  stepGoal: number,
  weightKg: number
): DailyActivity {
  const existing = activities[dateKey];
  if (existing) {
    return existing;
  }
  return {
    date: dateKey,
    steps: 0,
    stepGoal,
    caloriesFromSteps: calculateStepCalories(0, weightKg),
    waterMl: 0,
  };
}

function getOrCreateTodayActivity(
  activities: Record<string, DailyActivity>,
  stepGoal: number,
  weightKg: number
): DailyActivity {
  return getOrCreateActivityForDate(
    activities,
    getTodayDateKey(),
    stepGoal,
    weightKg
  );
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function makeEmptySet(): ActiveWorkoutSet {
  return { id: makeId('set'), weight: '', reps: '', completed: false };
}

function mapActiveExercise(
  state: FitnessState,
  entryId: string,
  fn: (ex: ActiveWorkout['exercises'][number]) => ActiveWorkout['exercises'][number]
): Partial<FitnessState> {
  if (!state.activeWorkout) return state;
  return {
    activeWorkout: {
      ...state.activeWorkout,
      exercises: state.activeWorkout.exercises.map((e) =>
        e.id === entryId ? fn(e) : e
      ),
    },
  };
}

export const useFitnessStore = create<FitnessState>()(
  persist(
    (set, get) => ({
      _hasHydrated: false,
      profile: INITIAL_USER_PROFILE,
      profileUpdatedAt: 0,
      lastLocalMutationAt: 0,
      exercises: SEED_EXERCISES,
      customExercises: [],
      routines: SEED_ROUTINES,
      restTimerSeconds: DEFAULT_REST_SECONDS,
      autoStartRestTimer: true,
      workoutSessions: createSeedWorkoutSessions(),
      deletedWorkoutSessionIds: [],
      activeWorkout: null,
      foodLogs: createSeedFoodLogs(),
      deletedFoodLogIds: [],
      customFoods: [],
      favoriteFoodIds: [],
      barcodeFoods: {},
      dailyActivities: createSeedDailyActivities(
        INITIAL_USER_PROFILE.dailyStepGoal,
        INITIAL_USER_PROFILE.weightKg
      ),
      weightLogs: [],
      deletedWeightDates: [],
      bodyMeasurements: [],
      aiScanUsage: {
        date: getTodayDateKey(),
        count: 0,
      },
      dailyAiScanLimit: getConfiguredDailyAiScanLimit(),

      setHasHydrated: (hydrated) => set({ _hasHydrated: hydrated }),

      completeOnboarding: (input) => {
        const plan = calculateNutritionPlan(input);
        const today = getTodayDateKey();
        const now = Date.now();

        set((state) => {
          const currentToday = getOrCreateTodayActivity(
            state.dailyActivities,
            plan.dailyStepGoal,
            input.weightKg
          );

          return {
            profileUpdatedAt: now,
            lastLocalMutationAt: now,
            profile: {
              ...state.profile,
              name: input.name?.trim() || state.profile.name || 'Атлет',
              gender: input.gender,
              age: input.age,
              heightCm: input.heightCm,
              weightKg: input.weightKg,
              activityLevel: input.activityLevel,
              goal: input.goal,
              dailyCalorieGoal: plan.dailyCalorieGoal,
              proteinGoalG: plan.proteinGoalG,
              carbsGoalG: plan.carbsGoalG,
              fatsGoalG: plan.fatsGoalG,
              dailyStepGoal: plan.dailyStepGoal,
              onboardingCompleted: true,
              isManualGoalOverride: false,
            },
            dailyActivities: {
              ...state.dailyActivities,
              [today]: {
                ...currentToday,
                stepGoal: plan.dailyStepGoal,
                caloriesFromSteps: calculateStepCalories(
                  currentToday.steps,
                  input.weightKg
                ),
              },
            },
            weightLogs: upsertWeightEntry(state.weightLogs ?? [], {
              date: today,
              weightKg: roundWeightKg(input.weightKg),
              updatedAt: now,
            }),
            deletedWeightDates: (state.deletedWeightDates ?? []).filter(
              (d) => d !== today
            ),
          };
        });
      },

      updateProfile: (input, recalculateTargets = false) => {
        const now = Date.now();
        set((state) => {
          const mergedProfile: UserProfile = {
            ...state.profile,
            ...input,
          };

          const today = getTodayDateKey();
          const currentToday = getOrCreateTodayActivity(
            state.dailyActivities,
            mergedProfile.dailyStepGoal,
            mergedProfile.weightKg
          );

          if (recalculateTargets) {
            const plan = calculateNutritionPlan({
              gender: mergedProfile.gender,
              age: mergedProfile.age,
              heightCm: mergedProfile.heightCm,
              weightKg: mergedProfile.weightKg,
              activityLevel: mergedProfile.activityLevel,
              goal: mergedProfile.goal,
            });

            mergedProfile.dailyCalorieGoal = plan.dailyCalorieGoal;
            mergedProfile.proteinGoalG = plan.proteinGoalG;
            mergedProfile.carbsGoalG = plan.carbsGoalG;
            mergedProfile.fatsGoalG = plan.fatsGoalG;
            mergedProfile.dailyStepGoal = plan.dailyStepGoal;
            mergedProfile.isManualGoalOverride = false;
          }

          const nextWeightLogs =
            input.weightKg !== undefined
              ? upsertWeightEntry(state.weightLogs ?? [], {
                  date: today,
                  weightKg: roundWeightKg(mergedProfile.weightKg),
                  updatedAt: now,
                })
              : state.weightLogs ?? [];

          return {
            profileUpdatedAt: now,
            lastLocalMutationAt: now,
            profile: mergedProfile,
            dailyActivities: {
              ...state.dailyActivities,
              [today]: {
                ...currentToday,
                stepGoal: mergedProfile.dailyStepGoal,
                caloriesFromSteps: calculateStepCalories(
                  currentToday.steps,
                  mergedProfile.weightKg
                ),
              },
            },
            weightLogs: nextWeightLogs,
            deletedWeightDates:
              input.weightKg !== undefined
                ? (state.deletedWeightDates ?? []).filter((d) => d !== today)
                : state.deletedWeightDates ?? [],
          };
        });
      },

      overrideGoals: (goals) => {
        const now = Date.now();
        set((state) => {
          const today = getTodayDateKey();
          const currentToday = getOrCreateTodayActivity(
            state.dailyActivities,
            goals.dailyStepGoal,
            state.profile.weightKg
          );

          return {
            profileUpdatedAt: now,
            lastLocalMutationAt: now,
            profile: {
              ...state.profile,
              dailyCalorieGoal: Math.max(800, Math.round(goals.dailyCalorieGoal)),
              proteinGoalG: Math.max(20, Math.round(goals.proteinGoalG)),
              carbsGoalG: Math.max(0, Math.round(goals.carbsGoalG)),
              fatsGoalG: Math.max(15, Math.round(goals.fatsGoalG)),
              dailyStepGoal: Math.max(1000, Math.round(goals.dailyStepGoal)),
              isManualGoalOverride: true,
            },
            dailyActivities: {
              ...state.dailyActivities,
              [today]: {
                ...currentToday,
                stepGoal: Math.max(1000, Math.round(goals.dailyStepGoal)),
              },
            },
          };
        });
      },

      recalculateGoalsFromProfile: () => {
        const { profile } = get();
        get().updateProfile(
          {
            gender: profile.gender,
            age: profile.age,
            heightCm: profile.heightCm,
            weightKg: profile.weightKg,
            activityLevel: profile.activityLevel,
            goal: profile.goal,
          },
          true
        );
      },

      addFoodLog: (log) => {
        const id = `food-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const now = Date.now();
        set((state) => ({
          lastLocalMutationAt: now,
          foodLogs: [{ ...log, id, updatedAt: now }, ...state.foodLogs],
        }));
      },

      updateFoodLog: (id, updates) => {
        const now = Date.now();
        set((state) => ({
          lastLocalMutationAt: now,
          foodLogs: state.foodLogs.map((item) =>
            item.id === id ? { ...item, ...updates, id, updatedAt: now } : item
          ),
        }));
      },

      removeFoodLog: (id) => {
        const now = Date.now();
        set((state) => ({
          lastLocalMutationAt: now,
          foodLogs: state.foodLogs.filter((item) => item.id !== id),
          deletedFoodLogIds: [
            id,
            ...state.deletedFoodLogIds.filter((existingId) => existingId !== id),
          ].slice(0, 200),
        }));
      },

      copyFoodLogsFromDate: (sourceDateKey, targetDateKey, meal) => {
        if (!sourceDateKey || !targetDateKey) return 0;
        let copiedCount = 0;
        const now = Date.now();
        set((state) => {
          const sourceLogs = state.foodLogs.filter(
            (item) => item.date === sourceDateKey
          );
          const cloned = cloneFoodLogsToDate(
            sourceLogs,
            targetDateKey,
            now,
            meal
          );
          copiedCount = cloned.length;
          if (copiedCount === 0) return state;
          return {
            lastLocalMutationAt: now,
            foodLogs: [...cloned, ...state.foodLogs],
          };
        });
        return copiedCount;
      },

      addCustomFood: (food) => {
        const created: FoodItem = {
          ...food,
          id: makeId('custom-food'),
          name: food.name.trim(),
          brand: food.brand?.trim() || undefined,
          caloriesPer100g: Math.max(0, Math.round(food.caloriesPer100g)),
          proteinPer100g: Math.max(0, Math.round(food.proteinPer100g * 10) / 10),
          carbsPer100g: Math.max(0, Math.round(food.carbsPer100g * 10) / 10),
          fatsPer100g: Math.max(0, Math.round(food.fatsPer100g * 10) / 10),
          defaultGrams: Math.max(1, Math.round(food.defaultGrams ?? 100)),
          isCustom: true,
        };
        set((state) => ({
          customFoods: [created, ...state.customFoods],
        }));
        return created;
      },

      removeCustomFood: (id) => {
        set((state) => ({
          customFoods: state.customFoods.filter((item) => item.id !== id),
          favoriteFoodIds: (state.favoriteFoodIds ?? []).filter(
            (fid) => fid !== id
          ),
        }));
      },

      toggleFavoriteFood: (foodId) => {
        if (!foodId) return;
        set((state) => ({
          favoriteFoodIds: toggleIdInList(state.favoriteFoodIds ?? [], foodId),
        }));
      },

      saveBarcodeFood: (barcode, food) => {
        const cleanBarcode = barcode.trim();
        const created: FoodItem = {
          ...food,
          id: `barcode-food-${cleanBarcode}`,
          name: food.name.trim(),
          brand: food.brand?.trim() || undefined,
          barcode: cleanBarcode,
          caloriesPer100g: Math.max(0, Math.round(food.caloriesPer100g)),
          proteinPer100g: Math.max(0, Math.round(food.proteinPer100g * 10) / 10),
          carbsPer100g: Math.max(0, Math.round(food.carbsPer100g * 10) / 10),
          fatsPer100g: Math.max(0, Math.round(food.fatsPer100g * 10) / 10),
          defaultGrams: Math.max(1, Math.round(food.defaultGrams ?? 100)),
          isCustom: true,
        };
        set((state) => ({
          barcodeFoods: {
            ...state.barcodeFoods,
            [cleanBarcode]: created,
          },
          customFoods: [
            created,
            ...state.customFoods.filter(
              (item) => item.id !== created.id && item.barcode !== cleanBarcode
            ),
          ],
        }));
        return created;
      },

      consumeAiScan: () => {
        const { aiScanUsage, dailyAiScanLimit } = get();
        const stats = getTodayAiScanStats(aiScanUsage, dailyAiScanLimit);
        if (stats.isLimitReached) {
          return false;
        }
        const today = getTodayDateKey();
        set({
          aiScanUsage: {
            date: today,
            count: stats.usedToday + 1,
          },
        });
        return true;
      },

      setDailyAiScanLimit: (limit) => {
        const safeLimit = Math.min(50, Math.max(1, Math.round(limit)));
        set({ dailyAiScanLimit: safeLimit });
      },

      resetTodayAiScans: () => {
        set({
          aiScanUsage: {
            date: getTodayDateKey(),
            count: 0,
          },
        });
      },

      setTodaySteps: (steps) => {
        const safeSteps = Math.max(0, Math.round(steps));
        const today = getTodayDateKey();
        const now = Date.now();
        set((state) => {
          const currentToday = getOrCreateTodayActivity(
            state.dailyActivities,
            state.profile.dailyStepGoal,
            state.profile.weightKg
          );
          if (currentToday.steps === safeSteps) {
            return state;
          }
          return {
            lastLocalMutationAt: now,
            dailyActivities: {
              ...state.dailyActivities,
              [today]: {
                ...currentToday,
                steps: safeSteps,
                stepGoal: state.profile.dailyStepGoal,
                caloriesFromSteps: calculateStepCalories(
                  safeSteps,
                  state.profile.weightKg
                ),
              },
            },
          };
        });
      },

      setDailyStepGoal: (goal) => {
        const safeGoal = Math.min(100000, Math.max(1000, Math.round(goal)));
        const now = Date.now();
        set((state) => {
          const today = getTodayDateKey();
          const currentToday = getOrCreateTodayActivity(
            state.dailyActivities,
            safeGoal,
            state.profile.weightKg
          );
          return {
            profileUpdatedAt: now,
            lastLocalMutationAt: now,
            profile: { ...state.profile, dailyStepGoal: safeGoal },
            dailyActivities: {
              ...state.dailyActivities,
              [today]: { ...currentToday, stepGoal: safeGoal },
            },
          };
        });
      },

      addTodaySteps: (deltaSteps) => {
        const today = getTodayDateKey();
        const current = get().dailyActivities[today]?.steps ?? 0;
        get().setTodaySteps(current + deltaSteps);
      },

      logWeight: ({ date, weightKg, note }) => {
        const targetDate = date?.trim() || getTodayDateKey();
        const safeWeight = roundWeightKg(weightKg);
        const now = Date.now();
        const today = getTodayDateKey();

        set((state) => {
          const nextLogs = upsertWeightEntry(state.weightLogs ?? [], {
            date: targetDate,
            weightKg: safeWeight,
            note,
            updatedAt: now,
          });
          const latest = nextLogs[nextLogs.length - 1];
          const isLatest = latest?.date === targetDate;

          let nextProfile = state.profile;
          let nextProfileUpdatedAt = state.profileUpdatedAt;
          let nextActivities = state.dailyActivities;

          if (isLatest && state.profile.weightKg !== safeWeight) {
            nextProfile = { ...state.profile, weightKg: safeWeight };
            if (!state.profile.isManualGoalOverride) {
              const plan = calculateNutritionPlan({
                gender: nextProfile.gender,
                age: nextProfile.age,
                heightCm: nextProfile.heightCm,
                weightKg: safeWeight,
                activityLevel: nextProfile.activityLevel,
                goal: nextProfile.goal,
              });
              nextProfile = {
                ...nextProfile,
                dailyCalorieGoal: plan.dailyCalorieGoal,
                proteinGoalG: plan.proteinGoalG,
                carbsGoalG: plan.carbsGoalG,
                fatsGoalG: plan.fatsGoalG,
                dailyStepGoal: plan.dailyStepGoal,
              };
            }
            nextProfileUpdatedAt = now;
            const currentToday = getOrCreateTodayActivity(
              state.dailyActivities,
              nextProfile.dailyStepGoal,
              safeWeight
            );
            nextActivities = {
              ...state.dailyActivities,
              [today]: {
                ...currentToday,
                stepGoal: nextProfile.dailyStepGoal,
                caloriesFromSteps: calculateStepCalories(
                  currentToday.steps,
                  safeWeight
                ),
              },
            };
          }

          return {
            lastLocalMutationAt: now,
            profileUpdatedAt: nextProfileUpdatedAt,
            profile: nextProfile,
            dailyActivities: nextActivities,
            weightLogs: nextLogs,
            deletedWeightDates: (state.deletedWeightDates ?? []).filter(
              (d) => d !== targetDate
            ),
          };
        });
      },

      removeWeightLog: (date) => {
        const now = Date.now();
        set((state) => {
          const nextLogs = (state.weightLogs ?? []).filter(
            (e) => e.date !== date
          );
          const latest = nextLogs[nextLogs.length - 1];
          const nextProfile =
            latest && state.profile.weightKg !== latest.weightKg
              ? { ...state.profile, weightKg: latest.weightKg }
              : state.profile;

          return {
            lastLocalMutationAt: now,
            profileUpdatedAt:
              nextProfile !== state.profile ? now : state.profileUpdatedAt,
            profile: nextProfile,
            weightLogs: nextLogs,
            deletedWeightDates: [
              date,
              ...(state.deletedWeightDates ?? []).filter((d) => d !== date),
            ].slice(0, 200),
          };
        });
      },

      logBodyMeasurement: (entry) => {
        const targetDate = entry.date?.trim() || getTodayDateKey();
        const now = Date.now();
        set((state) => ({
          lastLocalMutationAt: now,
          bodyMeasurements: upsertMeasurementEntry(
            state.bodyMeasurements ?? [],
            {
              ...entry,
              date: targetDate,
              updatedAt: now,
            }
          ),
        }));
      },

      removeBodyMeasurement: (date) => {
        const now = Date.now();
        set((state) => ({
          lastLocalMutationAt: now,
          bodyMeasurements: (state.bodyMeasurements ?? []).filter(
            (e) => e.date !== date
          ),
        }));
      },

      addWater: (deltaMl, dateKey) => {
        const targetDate = dateKey?.trim() || getTodayDateKey();
        const now = Date.now();
        set((state) => {
          const currentEntry = getOrCreateActivityForDate(
            state.dailyActivities,
            targetDate,
            state.profile.dailyStepGoal,
            state.profile.weightKg
          );
          const nextWater = Math.max(0, currentEntry.waterMl + deltaMl);
          return {
            lastLocalMutationAt: now,
            dailyActivities: {
              ...state.dailyActivities,
              [targetDate]: {
                ...currentEntry,
                waterMl: nextWater,
              },
            },
          };
        });
      },

      addWorkoutSession: (session) => {
        const id = `session-${Date.now()}`;
        const now = Date.now();
        set((state) => ({
          lastLocalMutationAt: now,
          workoutSessions: [
            { ...session, id, updatedAt: now },
            ...state.workoutSessions,
          ],
        }));
      },

      updateWorkoutSession: (sessionId, updates) => {
        const now = Date.now();
        set((state) => ({
          lastLocalMutationAt: now,
          workoutSessions: state.workoutSessions.map((session) =>
            session.id === sessionId
              ? { ...session, ...updates, id: sessionId, updatedAt: now }
              : session
          ),
        }));
      },

      removeWorkoutSession: (sessionId) => {
        const now = Date.now();
        set((state) => ({
          lastLocalMutationAt: now,
          workoutSessions: state.workoutSessions.filter(
            (s) => s.id !== sessionId
          ),
          deletedWorkoutSessionIds: [
            sessionId,
            ...(state.deletedWorkoutSessionIds ?? []).filter(
              (id) => id !== sessionId
            ),
          ].slice(0, 200),
        }));
      },

      repeatWorkoutSession: (sessionId) => {
        const target = get().workoutSessions.find((s) => s.id === sessionId);
        if (!target || target.exercises.length === 0) return false;
        const catalogIds = new Set(get().exercises.map((e) => e.id));
        const validExercises = target.exercises.filter((e) =>
          catalogIds.has(e.exerciseId)
        );
        if (validExercises.length === 0) return false;

        const stamp = Date.now();
        set({
          activeWorkout: {
            title: target.title,
            startedAt: stamp,
            exercises: validExercises.map((ex, idx) => ({
              id: makeId(`ae${idx}`),
              exerciseId: ex.exerciseId,
              sets:
                ex.sets.length > 0
                  ? ex.sets.map((s) => ({
                      id: makeId('s'),
                      weight: s.weightKg > 0 ? String(s.weightKg) : '',
                      reps: s.reps > 0 ? String(s.reps) : '',
                      completed: false,
                      setType: s.setType,
                    }))
                  : [makeEmptySet()],
            })),
          },
        });
        return true;
      },

      toggleSetCompleted: (sessionId, exerciseEntryId, setId) => {
        const now = Date.now();
        set((state) => ({
          lastLocalMutationAt: now,
          workoutSessions: state.workoutSessions.map((session) => {
            if (session.id !== sessionId) return session;
            return {
              ...session,
              exercises: session.exercises.map((ex) => {
                if (ex.id !== exerciseEntryId) return ex;
                return {
                  ...ex,
                  sets: ex.sets.map((s) =>
                    s.id === setId ? { ...s, completed: !s.completed } : s
                  ),
                };
              }),
            };
          }),
        }));
      },

      startWorkout: (title, items) => {
        const stamp = Date.now();
        set({
          activeWorkout: {
            title,
            startedAt: stamp,
            exercises: items.map((item, idx) => ({
              id: makeId(`ae${idx}`),
              exerciseId: item.exerciseId,
              sets: Array.from({ length: Math.max(1, item.sets) }, () =>
                makeEmptySet()
              ),
            })),
          },
        });
      },

      addActiveExercise: (exerciseId) => {
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: [
                ...state.activeWorkout.exercises,
                {
                  id: makeId('ae'),
                  exerciseId,
                  sets: [makeEmptySet(), makeEmptySet(), makeEmptySet()],
                },
              ],
            },
          };
        });
      },

      removeActiveExercise: (entryId) => {
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.filter(
                (e) => e.id !== entryId
              ),
            },
          };
        });
      },

      addActiveSet: (entryId) => {
        set((state) =>
          mapActiveExercise(state, entryId, (ex) => {
            const last = ex.sets[ex.sets.length - 1];
            return {
              ...ex,
              sets: [
                ...ex.sets,
                { ...makeEmptySet(), weight: last?.weight ?? '', reps: last?.reps ?? '' },
              ],
            };
          })
        );
      },

      removeActiveSet: (entryId, setId) => {
        set((state) =>
          mapActiveExercise(state, entryId, (ex) => ({
            ...ex,
            sets: ex.sets.length > 1 ? ex.sets.filter((s) => s.id !== setId) : ex.sets,
          }))
        );
      },

      updateActiveSet: (entryId, setId, patch) => {
        set((state) =>
          mapActiveExercise(state, entryId, (ex) => ({
            ...ex,
            sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
          }))
        );
      },

      updateActiveExerciseNotes: (entryId, notes) => {
        set((state) =>
          mapActiveExercise(state, entryId, (ex) => ({
            ...ex,
            notes,
          }))
        );
      },

      toggleActiveSet: (entryId, setId, fallback) => {
        set((state) =>
          mapActiveExercise(state, entryId, (ex) => ({
            ...ex,
            sets: ex.sets.map((s) => {
              if (s.id !== setId) return s;
              if (s.completed) return { ...s, completed: false };
              return {
                ...s,
                weight: s.weight || fallback?.weight || '',
                reps: s.reps || fallback?.reps || '',
                completed: true,
              };
            }),
          }))
        );
      },

      finishWorkout: () => {
        const { activeWorkout, exercises, workoutSessions } = get();
        if (!activeWorkout) return null;

        const entries = activeWorkout.exercises
          .map((entry, idx) => {
            const meta = exercises.find((e) => e.id === entry.exerciseId);
            if (!meta) return null;
            const doneSets = entry.sets
              .filter((s) => s.completed && parseNumber(s.reps) > 0)
              .map((s, i) => ({
                id: `${entry.id}-s${i}`,
                setNumber: i + 1,
                weightKg: parseNumber(s.weight),
                reps: Math.round(parseNumber(s.reps)),
                completed: true,
                setType:
                  s.setType && s.setType !== 'working' ? s.setType : undefined,
                rpe: s.rpe,
              }));
            if (doneSets.length === 0) return null;
            const trimmedNotes = entry.notes?.trim() || undefined;
            return {
              id: `${entry.id}-${idx}`,
              exerciseId: meta.id,
              exerciseName: meta.name,
              muscleGroup: meta.muscleGroup,
              primaryMuscleKey: meta.primaryMuscleKey,
              sets: doneSets,
              notes: trimmedNotes,
            };
          })
          .filter((e): e is NonNullable<typeof e> => e !== null);

        if (entries.length === 0) return null;

        const now = Date.now();
        const durationMin = Math.max(
          1,
          Math.round((now - activeWorkout.startedAt) / 60000)
        );
        const setsCompleted = entries.reduce((n, e) => n + e.sets.length, 0);
        const totalVolumeKg = entries.reduce(
          (sum, e) => sum + e.sets.reduce((s, x) => s + x.weightKg * x.reps, 0),
          0
        );

        const prExerciseNames: string[] = [];
        for (const entry of entries) {
          const histBest = getExerciseHistoricalBest(
            workoutSessions,
            entry.exerciseId
          );
          if (!histBest) continue;
          const hitPr = entry.sets.some(
            (s) =>
              evaluateSetPersonalRecord(
                s.weightKg,
                s.reps,
                histBest,
                s.setType
              ).isPr
          );
          if (hitPr && !prExerciseNames.includes(entry.exerciseName)) {
            prExerciseNames.push(entry.exerciseName);
          }
        }

        set((state) => ({
          lastLocalMutationAt: now,
          activeWorkout: null,
          workoutSessions: [
            {
              id: `session-${now}`,
              date: getTodayDateKey(),
              title: activeWorkout.title,
              durationMin,
              completed: true,
              exercises: entries,
            },
            ...state.workoutSessions,
          ],
        }));

        return {
          title: activeWorkout.title,
          durationMin,
          totalVolumeKg,
          setsCompleted,
          exercisesCount: entries.length,
          prsCount: prExerciseNames.length,
          prExerciseNames,
        };
      },

      discardWorkout: () => set({ activeWorkout: null }),

      addRoutine: (routine) => {
        const created: WorkoutRoutine = {
          ...routine,
          id: makeId('routine-custom'),
          isCustom: true,
        };
        set((state) => ({
          routines: [...state.routines, created],
        }));
        return created;
      },

      updateRoutine: (id, updates) => {
        set((state) => ({
          routines: state.routines.map((r) =>
            r.id === id && r.isCustom
              ? { ...updates, id, isCustom: true }
              : r
          ),
        }));
      },

      duplicateRoutine: (id, customTitle) => {
        const { routines, exercises } = get();
        const source = routines.find((r) => r.id === id);
        if (!source) return null;
        const payload = buildRoutinePayload({
          title: customTitle?.trim() || buildDuplicateRoutineTitle(source.title),
          level: source.level,
          defaultReps: source.defaultReps,
          items: extractRoutineDraftItems(source),
          catalog: exercises,
          daysPerWeek: source.daysPerWeek,
        });
        const created: WorkoutRoutine = {
          ...payload,
          id: makeId('routine-custom'),
          isCustom: true,
        };
        set((state) => ({
          routines: [...state.routines, created],
        }));
        return created;
      },

      removeRoutine: (id) => {
        set((state) => ({
          routines: state.routines.filter((r) => r.id !== id),
        }));
      },

      addCustomExercise: (input) => {
        const created = buildCustomExerciseObject(makeId('ex-custom'), input);
        const now = Date.now();
        set((state) => {
          const nextCustom = [created, ...(state.customExercises ?? [])];
          return {
            lastLocalMutationAt: now,
            customExercises: nextCustom,
            exercises: [...nextCustom, ...SEED_EXERCISES],
          };
        });
        return created;
      },

      updateCustomExercise: (id, input) => {
        let updated: Exercise | null = null;
        const now = Date.now();
        set((state) => {
          const prevCustom = state.customExercises ?? [];
          if (!prevCustom.some((e) => e.id === id)) return state;
          const nextObj = buildCustomExerciseObject(id, input);
          updated = nextObj;
          const nextCustom = prevCustom.map((e) => (e.id === id ? nextObj : e));
          return {
            lastLocalMutationAt: now,
            customExercises: nextCustom,
            exercises: [...nextCustom, ...SEED_EXERCISES],
          };
        });
        return updated;
      },

      removeCustomExercise: (id) => {
        const now = Date.now();
        set((state) => {
          const nextCustom = (state.customExercises ?? []).filter(
            (e) => e.id !== id
          );
          const nextRoutines = state.routines.map((r) => {
            if (!r.isCustom || !r.exerciseIds.includes(id)) return r;
            const nextSets = { ...(r.exerciseSets ?? {}) };
            delete nextSets[id];
            return {
              ...r,
              exerciseIds: r.exerciseIds.filter((eid) => eid !== id),
              exerciseSets: nextSets,
            };
          });
          const nextActive = state.activeWorkout
            ? {
                ...state.activeWorkout,
                exercises: state.activeWorkout.exercises.filter(
                  (e) => e.exerciseId !== id
                ),
              }
            : null;
          return {
            lastLocalMutationAt: now,
            customExercises: nextCustom,
            exercises: [...nextCustom, ...SEED_EXERCISES],
            routines: nextRoutines,
            activeWorkout: nextActive,
          };
        });
      },

      setRestTimerSeconds: (seconds) => {
        set({ restTimerSeconds: clampRestSeconds(seconds) });
      },

      setAutoStartRestTimer: (enabled) => {
        set({ autoStartRestTimer: Boolean(enabled) });
      },

      applyCloudSyncMerge: (payload) => {
        set((state) => {
          const clearedSet = new Set(payload.clearedDeletedFoodLogIds ?? []);
          const clearedWorkouts = new Set(
            payload.clearedDeletedWorkoutIds ?? []
          );
          const clearedWeights = new Set(
            payload.clearedDeletedWeightDates ?? []
          );
          return {
            profile: payload.profile,
            profileUpdatedAt: payload.profileUpdatedAt,
            workoutSessions: payload.workoutSessions,
            foodLogs: payload.foodLogs,
            dailyActivities: payload.dailyActivities,
            weightLogs: payload.weightLogs ?? state.weightLogs ?? [],
            deletedWorkoutSessionIds:
              clearedWorkouts.size > 0
                ? (state.deletedWorkoutSessionIds ?? []).filter(
                    (id) => !clearedWorkouts.has(id)
                  )
                : state.deletedWorkoutSessionIds ?? [],
            deletedFoodLogIds:
              clearedSet.size > 0
                ? state.deletedFoodLogIds.filter((id) => !clearedSet.has(id))
                : state.deletedFoodLogIds,
            deletedWeightDates:
              clearedWeights.size > 0
                ? (state.deletedWeightDates ?? []).filter(
                    (d) => !clearedWeights.has(d)
                  )
                : state.deletedWeightDates ?? [],
          };
        });
      },

      clearLocalUserData: () => {
        set({
          profile: INITIAL_USER_PROFILE,
          profileUpdatedAt: 0,
          lastLocalMutationAt: 0,
          exercises: SEED_EXERCISES,
          customExercises: [],
          routines: SEED_ROUTINES,
          restTimerSeconds: DEFAULT_REST_SECONDS,
          autoStartRestTimer: true,
          activeWorkout: null,
          workoutSessions: [],
          deletedWorkoutSessionIds: [],
          foodLogs: [],
          deletedFoodLogIds: [],
          customFoods: [],
          favoriteFoodIds: [],
          barcodeFoods: {},
          dailyActivities: {},
          weightLogs: [],
          deletedWeightDates: [],
          bodyMeasurements: [],
          aiScanUsage: {
            date: getTodayDateKey(),
            count: 0,
          },
        });
      },

      resetOnboarding: () => {
        const now = Date.now();
        set((state) => ({
          profileUpdatedAt: now,
          lastLocalMutationAt: now,
          profile: {
            ...state.profile,
            onboardingCompleted: false,
          },
        }));
      },

      resetDemoData: () => {
        const now = Date.now();
        set((state) => ({
          lastLocalMutationAt: now,
          exercises: [...(state.customExercises ?? []), ...SEED_EXERCISES],
          routines: [
            ...SEED_ROUTINES,
            ...state.routines.filter((r) => r.isCustom),
          ],
          activeWorkout: null,
          workoutSessions: createSeedWorkoutSessions(),
          foodLogs: createSeedFoodLogs(),
          deletedFoodLogIds: [],
          dailyActivities: createSeedDailyActivities(
            state.profile.dailyStepGoal,
            state.profile.weightKg
          ),
        }));
      },
    }),
    {
      name: 'fitbg-fitness-store-v1',
      version: 2,
      // v2: exercise catalog is static (not persisted); ready routines refreshed,
      // user-created routines are preserved.
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as Partial<FitnessState>;
        if (version < 2) {
          const { exercises: _drop, ...rest } = old;
          void _drop;
          return {
            ...rest,
            routines: [
              ...SEED_ROUTINES,
              ...(old.routines ?? []).filter((r) => r.isCustom),
            ],
          } as FitnessState;
        }
        return old as FitnessState;
      },
      storage: createJSONStorage(() => AsyncStorage),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<FitnessState>;
        const customExercises = persisted.customExercises ?? [];
        return {
          ...currentState,
          ...persisted,
          customExercises,
          exercises: [...customExercises, ...SEED_EXERCISES],
          restTimerSeconds:
            typeof persisted.restTimerSeconds === 'number'
              ? clampRestSeconds(persisted.restTimerSeconds)
              : currentState.restTimerSeconds,
          autoStartRestTimer:
            typeof persisted.autoStartRestTimer === 'boolean'
              ? persisted.autoStartRestTimer
              : currentState.autoStartRestTimer,
          favoriteFoodIds: Array.isArray(persisted.favoriteFoodIds)
            ? persisted.favoriteFoodIds
            : currentState.favoriteFoodIds,
          bodyMeasurements: Array.isArray(persisted.bodyMeasurements)
            ? persisted.bodyMeasurements
            : currentState.bodyMeasurements,
        };
      },
      partialize: (state) => ({
        profile: state.profile,
        profileUpdatedAt: state.profileUpdatedAt,
        lastLocalMutationAt: state.lastLocalMutationAt,
        customExercises: state.customExercises,
        routines: state.routines,
        restTimerSeconds: state.restTimerSeconds,
        autoStartRestTimer: state.autoStartRestTimer,
        workoutSessions: state.workoutSessions,
        deletedWorkoutSessionIds: state.deletedWorkoutSessionIds,
        activeWorkout: state.activeWorkout,
        foodLogs: state.foodLogs,
        deletedFoodLogIds: state.deletedFoodLogIds,
        customFoods: state.customFoods,
        favoriteFoodIds: state.favoriteFoodIds,
        barcodeFoods: state.barcodeFoods,
        dailyActivities: state.dailyActivities,
        weightLogs: state.weightLogs,
        deletedWeightDates: state.deletedWeightDates,
        bodyMeasurements: state.bodyMeasurements,
        aiScanUsage: state.aiScanUsage,
        dailyAiScanLimit: state.dailyAiScanLimit,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
