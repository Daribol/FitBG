import { supabase } from '../lib/supabase';
import { useFitnessStore } from '../store/useFitnessStore';
import type {
  ActivityLevel,
  DailyActivity,
  FitnessGoal,
  FoodLog,
  FoodLogIngredient,
  FoodSource,
  Gender,
  MealType,
  UserProfile,
  WeightEntry,
  WorkoutExerciseEntry,
  WorkoutSession,
} from '../types/fitness';
import {
  calculateStepCalories,
  getTodayDateKey,
} from '../utils/nutritionCalculator';
import { roundWeightKg, sortWeightEntries } from '../utils/weightStats';

interface ProfileRow {
  id: string;
  name: string;
  gender: Gender;
  age: number;
  height_cm: number;
  weight_kg: number;
  activity_level: ActivityLevel;
  goal: FitnessGoal;
  daily_calorie_goal: number;
  protein_goal_g: number;
  carbs_goal_g: number;
  fats_goal_g: number;
  daily_step_goal: number;
  onboarding_completed: boolean;
  is_manual_goal_override: boolean;
  updated_at?: string;
}

interface WorkoutSessionRow {
  user_id: string;
  id: string;
  date: string;
  title: string;
  exercises: WorkoutExerciseEntry[];
  duration_min: number | null;
  completed: boolean;
  updated_at?: string;
}

interface FoodLogRow {
  user_id: string;
  id: string;
  date: string;
  meal: MealType;
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  grams: number;
  source: FoodSource;
  ingredients?: FoodLogIngredient[] | null;
  updated_at?: string;
}

interface DailyActivityRow {
  user_id: string;
  date: string;
  steps: number;
  step_goal: number;
  calories_from_steps: number;
  water_ml: number;
  updated_at?: string;
}

interface WeightLogRow {
  user_id: string;
  date: string;
  weight_kg: number;
  note?: string | null;
  updated_at?: string;
}

export interface SyncExecutionResult {
  ok: boolean;
  isOffline?: boolean;
  error: string | null;
  syncedAt?: number;
}

const BATCH_SIZE = 200;

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export function isLikelyNetworkError(err: unknown): boolean {
  const message =
    err instanceof Error
      ? err.message.toLowerCase()
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message?: unknown }).message ?? '').toLowerCase()
        : '';

  return (
    message.includes('network request failed') ||
    message.includes('failed to fetch') ||
    message.includes('networkerror') ||
    message.includes('load failed') ||
    message.includes('internet') ||
    message.includes('timed out') ||
    message.includes('offline')
  );
}

function formatSupabaseSyncError(err: unknown): {
  isOffline: boolean;
  messageBg: string;
} {
  if (isLikelyNetworkError(err)) {
    return {
      isOffline: true,
      messageBg:
        'Няма интернет връзка. Промените са запазени локално и ще се синхронизират автоматично.',
    };
  }

  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const rawMessage =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '')
      : err instanceof Error
        ? err.message
        : '';

  if (code === '42P01' || code === 'PGRST205') {
    return {
      isOffline: false,
      messageBg:
        'Таблиците в Supabase все още не са създадени. Изпълнете supabase/schema.sql в Supabase SQL Editor.',
    };
  }

  return {
    isOffline: false,
    messageBg:
      rawMessage || 'Неуспешна синхронизация с облака. Локалните данни са запазени.',
  };
}

function profileToRow(userId: string, profile: UserProfile): ProfileRow {
  return {
    id: userId,
    name: profile.name?.trim() || 'Атлет',
    gender: profile.gender,
    age: Math.round(profile.age),
    height_cm: Number(profile.heightCm),
    weight_kg: Number(profile.weightKg),
    activity_level: profile.activityLevel,
    goal: profile.goal,
    daily_calorie_goal: Math.round(profile.dailyCalorieGoal),
    protein_goal_g: Math.round(profile.proteinGoalG),
    carbs_goal_g: Math.round(profile.carbsGoalG),
    fats_goal_g: Math.round(profile.fatsGoalG),
    daily_step_goal: Math.round(profile.dailyStepGoal),
    onboarding_completed: Boolean(profile.onboardingCompleted),
    is_manual_goal_override: Boolean(profile.isManualGoalOverride),
  };
}

function rowToProfile(row: ProfileRow): UserProfile {
  return {
    name: row.name || 'Атлет',
    gender: row.gender,
    age: Number(row.age),
    heightCm: Number(row.height_cm),
    weightKg: Number(row.weight_kg),
    activityLevel: row.activity_level,
    goal: row.goal,
    dailyCalorieGoal: Number(row.daily_calorie_goal),
    proteinGoalG: Number(row.protein_goal_g),
    carbsGoalG: Number(row.carbs_goal_g),
    fatsGoalG: Number(row.fats_goal_g),
    dailyStepGoal: Number(row.daily_step_goal),
    onboardingCompleted: Boolean(row.onboarding_completed),
    isManualGoalOverride: Boolean(row.is_manual_goal_override),
  };
}

function workoutToRow(userId: string, session: WorkoutSession): WorkoutSessionRow {
  return {
    user_id: userId,
    id: session.id,
    date: session.date,
    title: session.title,
    exercises: Array.isArray(session.exercises) ? session.exercises : [],
    duration_min: session.durationMin !== undefined ? Math.round(session.durationMin) : null,
    completed: session.completed ?? true,
  };
}

function rowToWorkout(row: WorkoutSessionRow): WorkoutSession {
  const updatedMs = row.updated_at ? Date.parse(row.updated_at) || undefined : undefined;
  return {
    id: row.id,
    date: String(row.date),
    title: row.title,
    exercises: Array.isArray(row.exercises) ? row.exercises : [],
    durationMin: row.duration_min !== null ? Number(row.duration_min) : undefined,
    completed: Boolean(row.completed),
    updatedAt: updatedMs,
  };
}

function foodLogToRow(userId: string, log: FoodLog): FoodLogRow {
  return {
    user_id: userId,
    id: log.id,
    date: log.date,
    meal: log.meal,
    name: log.name,
    calories: Math.max(0, Math.round(log.calories)),
    protein_g: Math.max(0, Number(log.proteinG)),
    carbs_g: Math.max(0, Number(log.carbsG)),
    fats_g: Math.max(0, Number(log.fatsG)),
    grams: Math.max(1, Math.round(log.grams)),
    source: log.source,
    ingredients:
      Array.isArray(log.ingredients) && log.ingredients.length > 0
        ? log.ingredients
        : null,
  };
}

function rowToFoodLog(row: FoodLogRow): FoodLog {
  const updatedMs = row.updated_at ? Date.parse(row.updated_at) || undefined : undefined;
  return {
    id: row.id,
    date: String(row.date),
    meal: row.meal,
    name: row.name,
    calories: Number(row.calories),
    proteinG: Number(row.protein_g),
    carbsG: Number(row.carbs_g),
    fatsG: Number(row.fats_g),
    grams: Number(row.grams),
    source: row.source,
    ingredients:
      Array.isArray(row.ingredients) && row.ingredients.length > 0
        ? row.ingredients
        : undefined,
    updatedAt: updatedMs,
  };
}

function activityToRow(userId: string, act: DailyActivity): DailyActivityRow {
  return {
    user_id: userId,
    date: act.date,
    steps: Math.max(0, Math.round(act.steps)),
    step_goal: Math.max(0, Math.round(act.stepGoal)),
    calories_from_steps: Math.max(0, Math.round(act.caloriesFromSteps)),
    water_ml: Math.max(0, Math.round(act.waterMl)),
  };
}

function rowToActivity(row: DailyActivityRow): DailyActivity {
  return {
    date: String(row.date),
    steps: Number(row.steps),
    stepGoal: Number(row.step_goal),
    caloriesFromSteps: Number(row.calories_from_steps),
    waterMl: Number(row.water_ml),
  };
}

/**
 * Bidirectional local-first cloud sync for `UserProfile`, `WorkoutSession[]`,
 * `FoodLog[]`, and `DailyActivity`. Safe to call anytime; never wipes local
 * gym/nutrition data on transient offline errors.
 */
export async function syncFitnessDataWithCloud(
  userId: string
): Promise<SyncExecutionResult> {
  if (!supabase) {
    return {
      ok: false,
      error: 'Supabase не е конфигуриран (липсват EXPO_PUBLIC_SUPABASE_* променливи).',
    };
  }

  try {
    const localBefore = useFitnessStore.getState();
    const pendingDeletions = [...localBefore.deletedFoodLogIds];
    const pendingWorkoutDeletions = [
      ...(localBefore.deletedWorkoutSessionIds ?? []),
    ];

    // 1. Propagate any offline deletions first so deleted items don't resurrect
    if (pendingDeletions.length > 0) {
      for (const batch of chunkArray(pendingDeletions, BATCH_SIZE)) {
        const { error: delError } = await supabase
          .from('food_logs')
          .delete()
          .eq('user_id', userId)
          .in('id', batch);
        if (delError) throw delError;
      }
    }

    if (pendingWorkoutDeletions.length > 0) {
      for (const batch of chunkArray(pendingWorkoutDeletions, BATCH_SIZE)) {
        const { error: delWError } = await supabase
          .from('workout_sessions')
          .delete()
          .eq('user_id', userId)
          .in('id', batch);
        if (delWError) throw delWError;
      }
    }

    // 2. Pull current cloud snapshots in parallel
    const [profileRes, workoutsRes, foodsRes, activityRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase
        .from('workout_sessions')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: false }),
      supabase
        .from('food_logs')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: false }),
      supabase
        .from('daily_activity')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: false }),
    ]);

    if (profileRes.error) throw profileRes.error;
    if (workoutsRes.error) throw workoutsRes.error;
    if (foodsRes.error) throw foodsRes.error;
    if (activityRes.error) throw activityRes.error;

    // Re-read latest local state in case the user logged a set while the fetch was in flight
    const localNow = useFitnessStore.getState();
    const deletedSet = new Set(localNow.deletedFoodLogIds);
    const deletedWorkoutSet = new Set(localNow.deletedWorkoutSessionIds ?? []);

    // 3. Merge UserProfile
    const remoteProfileRow = (profileRes.data as ProfileRow | null) ?? null;
    const remoteUpdatedMs = remoteProfileRow?.updated_at
      ? Date.parse(remoteProfileRow.updated_at) || 0
      : 0;

    let mergedProfile: UserProfile = localNow.profile;
    let mergedProfileUpdatedAt = localNow.profileUpdatedAt;
    let shouldPushProfile = false;

    if (!remoteProfileRow) {
      shouldPushProfile = true;
      mergedProfileUpdatedAt = localNow.profileUpdatedAt || Date.now();
    } else if (
      !localNow.profile.onboardingCompleted &&
      remoteProfileRow.onboarding_completed
    ) {
      mergedProfile = rowToProfile(remoteProfileRow);
      mergedProfileUpdatedAt = remoteUpdatedMs || Date.now();
    } else if (localNow.profileUpdatedAt > remoteUpdatedMs) {
      shouldPushProfile = true;
    } else {
      mergedProfile = rowToProfile(remoteProfileRow);
      mergedProfileUpdatedAt = remoteUpdatedMs || localNow.profileUpdatedAt;
    }

    if (shouldPushProfile) {
      const { data: savedProfile, error: upsertProfileErr } = await supabase
        .from('profiles')
        .upsert(profileToRow(userId, mergedProfile), { onConflict: 'id' })
        .select('updated_at')
        .single();
      if (upsertProfileErr) throw upsertProfileErr;
      if (savedProfile?.updated_at) {
        mergedProfileUpdatedAt =
          Date.parse(String(savedProfile.updated_at)) || Date.now();
      }
    }

    // 4. Merge WorkoutSessions (remote + local by id, local wins on conflict for set edits)
    const remoteWorkouts = ((workoutsRes.data ?? []) as WorkoutSessionRow[]).map(
      rowToWorkout
    );
    const hasRemoteNonSeedWorkouts = remoteWorkouts.some(
      (w) => !w.id.startsWith('session-seed-')
    );

    const workoutMap = new Map<string, WorkoutSession>();
    for (const rw of remoteWorkouts) {
      if (!deletedWorkoutSet.has(rw.id)) {
        workoutMap.set(rw.id, rw);
      }
    }
    for (const lw of localNow.workoutSessions) {
      if (deletedWorkoutSet.has(lw.id)) continue;
      // Avoid pushing fresh-install demo seed sessions onto an account that already has real workouts
      if (
        hasRemoteNonSeedWorkouts &&
        lw.id.startsWith('session-seed-') &&
        !workoutMap.has(lw.id)
      ) {
        continue;
      }
      const existing = workoutMap.get(lw.id);
      if (
        existing?.updatedAt &&
        lw.updatedAt &&
        existing.updatedAt > lw.updatedAt
      ) {
        continue;
      }
      workoutMap.set(lw.id, lw);
    }

    const mergedWorkouts = Array.from(workoutMap.values()).sort((a, b) =>
      b.date.localeCompare(a.date)
    );

    if (mergedWorkouts.length > 0) {
      const rows = mergedWorkouts.map((s) => workoutToRow(userId, s));
      for (const batch of chunkArray(rows, BATCH_SIZE)) {
        const { error: wErr } = await supabase
          .from('workout_sessions')
          .upsert(batch, { onConflict: 'user_id,id' });
        if (wErr) throw wErr;
      }
    }

    // 5. Merge FoodLogs
    const remoteFoods = ((foodsRes.data ?? []) as FoodLogRow[]).map(rowToFoodLog);
    const hasRemoteNonSeedFoods = remoteFoods.some(
      (f) => !f.id.startsWith('food-seed-')
    );

    const foodMap = new Map<string, FoodLog>();
    for (const rf of remoteFoods) {
      if (!deletedSet.has(rf.id)) {
        foodMap.set(rf.id, rf);
      }
    }
    for (const lf of localNow.foodLogs) {
      if (deletedSet.has(lf.id)) continue;
      if (
        hasRemoteNonSeedFoods &&
        lf.id.startsWith('food-seed-') &&
        !foodMap.has(lf.id)
      ) {
        continue;
      }
      const existing = foodMap.get(lf.id);
      if (
        existing?.updatedAt &&
        lf.updatedAt &&
        existing.updatedAt > lf.updatedAt
      ) {
        continue;
      }
      foodMap.set(lf.id, lf);
    }

    const mergedFoodLogs = Array.from(foodMap.values()).sort((a, b) =>
      b.date.localeCompare(a.date)
    );

    if (mergedFoodLogs.length > 0) {
      const rows = mergedFoodLogs.map((f) => foodLogToRow(userId, f));
      for (const batch of chunkArray(rows, BATCH_SIZE)) {
        const { error: fErr } = await supabase
          .from('food_logs')
          .upsert(batch, { onConflict: 'user_id,id' });
        if (fErr) throw fErr;
      }
    }

    // 6. Merge DailyActivity (steps & water take daily max so offline progress never regresses)
    const remoteActivities = ((activityRes.data ?? []) as DailyActivityRow[]).map(
      rowToActivity
    );
    const todayKey = getTodayDateKey();
    const mergedActivities: Record<string, DailyActivity> = {};

    for (const ra of remoteActivities) {
      mergedActivities[ra.date] = ra;
    }

    for (const [dateKey, la] of Object.entries(localNow.dailyActivities)) {
      const existingRemote = mergedActivities[dateKey];
      if (!existingRemote) {
        mergedActivities[dateKey] = la;
      } else {
        const mergedSteps = Math.max(la.steps, existingRemote.steps);
        const mergedWater = Math.max(la.waterMl, existingRemote.waterMl);
        const mergedGoal =
          dateKey === todayKey
            ? mergedProfile.dailyStepGoal
            : la.stepGoal || existingRemote.stepGoal;
        mergedActivities[dateKey] = {
          date: dateKey,
          steps: mergedSteps,
          stepGoal: mergedGoal,
          caloriesFromSteps: calculateStepCalories(
            mergedSteps,
            mergedProfile.weightKg
          ),
          waterMl: mergedWater,
        };
      }
    }

    const activityValues = Object.values(mergedActivities);
    if (activityValues.length > 0) {
      const rows = activityValues.map((a) => activityToRow(userId, a));
      for (const batch of chunkArray(rows, BATCH_SIZE)) {
        const { error: aErr } = await supabase
          .from('daily_activity')
          .upsert(batch, { onConflict: 'user_id,date' });
        if (aErr) throw aErr;
      }
    }

    // 6b. Merge WeightEntry history (gracefully degrades if `weight_logs` table isn't provisioned yet)
    let mergedWeightLogs: WeightEntry[] | undefined = undefined;
    let clearedDeletedWeightDates: string[] = [];
    const pendingWeightDeletions = [...(localBefore.deletedWeightDates ?? [])];

    try {
      if (pendingWeightDeletions.length > 0) {
        for (const batch of chunkArray(pendingWeightDeletions, BATCH_SIZE)) {
          const { error: delWErr } = await supabase
            .from('weight_logs')
            .delete()
            .eq('user_id', userId)
            .in('date', batch);
          if (delWErr) throw delWErr;
        }
      }

      const { data: weightRows, error: weightFetchErr } = await supabase
        .from('weight_logs')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: true });
      if (weightFetchErr) throw weightFetchErr;

      const deletedWeightSet = new Set(localNow.deletedWeightDates ?? []);
      const weightMap = new Map<string, WeightEntry>();

      for (const rw of (weightRows ?? []) as WeightLogRow[]) {
        const d = String(rw.date);
        if (deletedWeightSet.has(d)) continue;
        weightMap.set(d, {
          date: d,
          weightKg: roundWeightKg(Number(rw.weight_kg)),
          note: rw.note?.trim() || undefined,
          updatedAt: rw.updated_at ? Date.parse(rw.updated_at) || 0 : 0,
        });
      }

      for (const lw of localNow.weightLogs ?? []) {
        if (deletedWeightSet.has(lw.date)) continue;
        const existing = weightMap.get(lw.date);
        if (
          existing?.updatedAt &&
          lw.updatedAt &&
          existing.updatedAt > lw.updatedAt
        ) {
          continue;
        }
        weightMap.set(lw.date, lw);
      }

      const sortedWeights = sortWeightEntries(Array.from(weightMap.values()));
      if (sortedWeights.length > 0) {
        const rows: WeightLogRow[] = sortedWeights.map((w) => ({
          user_id: userId,
          date: w.date,
          weight_kg: roundWeightKg(w.weightKg),
          note: w.note?.trim() || null,
        }));
        for (const batch of chunkArray(rows, BATCH_SIZE)) {
          const { error: wUpsertErr } = await supabase
            .from('weight_logs')
            .upsert(batch, { onConflict: 'user_id,date' });
          if (wUpsertErr) throw wUpsertErr;
        }
      }

      mergedWeightLogs = sortedWeights;
      clearedDeletedWeightDates = pendingWeightDeletions;
    } catch (weightErr) {
      const code =
        typeof weightErr === 'object' &&
        weightErr !== null &&
        'code' in weightErr
          ? String((weightErr as { code?: unknown }).code ?? '')
          : '';
      // If `public.weight_logs` table is not created yet on a legacy project, keep local weight history intact
      if (code !== '42P01' && code !== 'PGRST205') {
        throw weightErr;
      }
    }

    // 7. Commit merged result into local Zustand + AsyncStorage without triggering a mutation loop
    useFitnessStore.getState().applyCloudSyncMerge({
      profile: mergedProfile,
      profileUpdatedAt: mergedProfileUpdatedAt,
      workoutSessions: mergedWorkouts,
      foodLogs: mergedFoodLogs,
      dailyActivities: mergedActivities,
      weightLogs: mergedWeightLogs,
      clearedDeletedFoodLogIds: pendingDeletions,
      clearedDeletedWorkoutIds: pendingWorkoutDeletions,
      clearedDeletedWeightDates,
    });

    return {
      ok: true,
      error: null,
      syncedAt: Date.now(),
    };
  } catch (err) {
    const formatted = formatSupabaseSyncError(err);
    return {
      ok: false,
      isOffline: formatted.isOffline,
      error: formatted.messageBg,
    };
  }
}

/**
 * Permanently deletes the signed-in user's cloud data and auth account.
 * Invokes `public.delete_own_account()` RPC (from `supabase/schema.sql`) and
 * falls back to explicit per-table deletion if the RPC is not yet installed.
 */
export async function deleteAccountOnServer(userId: string): Promise<{
  ok: boolean;
  deletedAuthUser: boolean;
  error: string | null;
}> {
  if (!supabase) {
    return {
      ok: false,
      deletedAuthUser: false,
      error: 'Supabase не е конфигуриран.',
    };
  }

  try {
    // Attempt atomic auth + cascade deletion via SECURITY DEFINER RPC first
    const { error: rpcError } = await supabase.rpc('delete_own_account');

    if (!rpcError) {
      await supabase.auth.signOut().catch(() => undefined);
      return { ok: true, deletedAuthUser: true, error: null };
    }

    // Fallback: explicitly wipe all user rows under RLS if RPC was not deployed yet
    const [aDel, fDel, wDel, pDel] = await Promise.all([
      supabase.from('daily_activity').delete().eq('user_id', userId),
      supabase.from('food_logs').delete().eq('user_id', userId),
      supabase.from('workout_sessions').delete().eq('user_id', userId),
      supabase.from('profiles').delete().eq('id', userId),
    ]);

    const tableErr = aDel.error ?? fDel.error ?? wDel.error ?? pDel.error;
    if (tableErr) {
      throw tableErr;
    }

    await supabase.auth.signOut().catch(() => undefined);
    return {
      ok: true,
      deletedAuthUser: false,
      error: null,
    };
  } catch (err) {
    const formatted = formatSupabaseSyncError(err);
    return {
      ok: false,
      deletedAuthUser: false,
      error: formatted.messageBg,
    };
  }
}
