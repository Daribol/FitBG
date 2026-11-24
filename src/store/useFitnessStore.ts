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
  WorkoutSummary,
  DailyActivity,
  Exercise,
  FoodItem,
  FoodLog,
  NutritionCalculationInput,
  UserProfile,
  WorkoutRoutine,
  WorkoutSession,
} from '../types/fitness';
import {
  calculateNutritionPlan,
  calculateStepCalories,
  getTodayDateKey,
} from '../utils/nutritionCalculator';
import { parseNumber } from '../utils/workoutStats';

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

interface FitnessState {
  _hasHydrated: boolean;
  profile: UserProfile;
  exercises: Exercise[];
  routines: WorkoutRoutine[];
  workoutSessions: WorkoutSession[];
  activeWorkout: ActiveWorkout | null;
  foodLogs: FoodLog[];
  customFoods: FoodItem[];
  barcodeFoods: Record<string, FoodItem>;
  dailyActivities: Record<string, DailyActivity>;

  // Actions
  setHasHydrated: (hydrated: boolean) => void;
  completeOnboarding: (input: NutritionCalculationInput & { name?: string }) => void;
  updateProfile: (input: ProfileUpdateInput, recalculateTargets?: boolean) => void;
  overrideGoals: (goals: ManualGoalOverrideInput) => void;
  recalculateGoalsFromProfile: () => void;

  // Food & nutrition
  addFoodLog: (log: Omit<FoodLog, 'id'>) => void;
  removeFoodLog: (id: string) => void;
  addCustomFood: (food: Omit<FoodItem, 'id' | 'isCustom'>) => FoodItem;
  removeCustomFood: (id: string) => void;
  saveBarcodeFood: (
    barcode: string,
    food: Omit<FoodItem, 'id' | 'barcode' | 'isCustom'>
  ) => FoodItem;

  // Daily activity (steps & hydration)
  setTodaySteps: (steps: number) => void;
  addTodaySteps: (deltaSteps: number) => void;
  setDailyStepGoal: (goal: number) => void;
  addWater: (deltaMl: number) => void;

  // Workouts
  addWorkoutSession: (session: Omit<WorkoutSession, 'id'>) => void;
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
    patch: Partial<Pick<ActiveWorkoutSet, 'weight' | 'reps'>>
  ) => void;
  toggleActiveSet: (
    entryId: string,
    setId: string,
    fallback?: { weight: string; reps: string }
  ) => void;
  finishWorkout: () => WorkoutSummary | null;
  discardWorkout: () => void;

  // Custom routines
  addRoutine: (routine: Omit<WorkoutRoutine, 'id' | 'isCustom'>) => void;
  removeRoutine: (id: string) => void;

  // Utilities
  resetOnboarding: () => void;
  resetDemoData: () => void;
}

function getOrCreateTodayActivity(
  activities: Record<string, DailyActivity>,
  stepGoal: number,
  weightKg: number
): DailyActivity {
  const today = getTodayDateKey();
  const existing = activities[today];
  if (existing) {
    return existing;
  }
  return {
    date: today,
    steps: 0,
    stepGoal,
    caloriesFromSteps: calculateStepCalories(0, weightKg),
    waterMl: 0,
  };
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
      exercises: SEED_EXERCISES,
      routines: SEED_ROUTINES,
      workoutSessions: createSeedWorkoutSessions(),
      activeWorkout: null,
      foodLogs: createSeedFoodLogs(),
      customFoods: [],
      barcodeFoods: {},
      dailyActivities: createSeedDailyActivities(
        INITIAL_USER_PROFILE.dailyStepGoal,
        INITIAL_USER_PROFILE.weightKg
      ),

      setHasHydrated: (hydrated) => set({ _hasHydrated: hydrated }),

      completeOnboarding: (input) => {
        const plan = calculateNutritionPlan(input);
        const today = getTodayDateKey();

        set((state) => {
          const currentToday = getOrCreateTodayActivity(
            state.dailyActivities,
            plan.dailyStepGoal,
            input.weightKg
          );

          return {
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
          };
        });
      },

      updateProfile: (input, recalculateTargets = false) => {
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

          return {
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
          };
        });
      },

      overrideGoals: (goals) => {
        set((state) => {
          const today = getTodayDateKey();
          const currentToday = getOrCreateTodayActivity(
            state.dailyActivities,
            goals.dailyStepGoal,
            state.profile.weightKg
          );

          return {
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
        set((state) => ({
          foodLogs: [{ ...log, id }, ...state.foodLogs],
        }));
      },

      removeFoodLog: (id) => {
        set((state) => ({
          foodLogs: state.foodLogs.filter((item) => item.id !== id),
        }));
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

      setTodaySteps: (steps) => {
        const safeSteps = Math.max(0, Math.round(steps));
        const today = getTodayDateKey();
        set((state) => {
          const currentToday = getOrCreateTodayActivity(
            state.dailyActivities,
            state.profile.dailyStepGoal,
            state.profile.weightKg
          );
          return {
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
        set((state) => {
          const today = getTodayDateKey();
          const currentToday = getOrCreateTodayActivity(
            state.dailyActivities,
            safeGoal,
            state.profile.weightKg
          );
          return {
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

      addWater: (deltaMl) => {
        const today = getTodayDateKey();
        set((state) => {
          const currentToday = getOrCreateTodayActivity(
            state.dailyActivities,
            state.profile.dailyStepGoal,
            state.profile.weightKg
          );
          const nextWater = Math.max(0, currentToday.waterMl + deltaMl);
          return {
            dailyActivities: {
              ...state.dailyActivities,
              [today]: {
                ...currentToday,
                waterMl: nextWater,
              },
            },
          };
        });
      },

      addWorkoutSession: (session) => {
        const id = `session-${Date.now()}`;
        set((state) => ({
          workoutSessions: [{ ...session, id }, ...state.workoutSessions],
        }));
      },

      toggleSetCompleted: (sessionId, exerciseEntryId, setId) => {
        set((state) => ({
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
        const { activeWorkout, exercises } = get();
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
              }));
            if (doneSets.length === 0) return null;
            return {
              id: `${entry.id}-${idx}`,
              exerciseId: meta.id,
              exerciseName: meta.name,
              muscleGroup: meta.muscleGroup,
              primaryMuscleKey: meta.primaryMuscleKey,
              sets: doneSets,
            };
          })
          .filter((e): e is NonNullable<typeof e> => e !== null);

        if (entries.length === 0) return null;

        const durationMin = Math.max(
          1,
          Math.round((Date.now() - activeWorkout.startedAt) / 60000)
        );
        const setsCompleted = entries.reduce((n, e) => n + e.sets.length, 0);
        const totalVolumeKg = entries.reduce(
          (sum, e) => sum + e.sets.reduce((s, x) => s + x.weightKg * x.reps, 0),
          0
        );

        set((state) => ({
          activeWorkout: null,
          workoutSessions: [
            {
              id: `session-${Date.now()}`,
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
        };
      },

      discardWorkout: () => set({ activeWorkout: null }),

      addRoutine: (routine) => {
        set((state) => ({
          routines: [
            ...state.routines,
            { ...routine, id: makeId('routine-custom'), isCustom: true },
          ],
        }));
      },

      removeRoutine: (id) => {
        set((state) => ({
          routines: state.routines.filter((r) => r.id !== id),
        }));
      },

      resetOnboarding: () => {
        set((state) => ({
          profile: {
            ...state.profile,
            onboardingCompleted: false,
          },
        }));
      },

      resetDemoData: () => {
        set((state) => ({
          exercises: SEED_EXERCISES,
          routines: SEED_ROUTINES,
          activeWorkout: null,
          workoutSessions: createSeedWorkoutSessions(),
          foodLogs: createSeedFoodLogs(),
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
      partialize: (state) => ({
        profile: state.profile,
        routines: state.routines,
        workoutSessions: state.workoutSessions,
        activeWorkout: state.activeWorkout,
        foodLogs: state.foodLogs,
        customFoods: state.customFoods,
        barcodeFoods: state.barcodeFoods,
        dailyActivities: state.dailyActivities,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
