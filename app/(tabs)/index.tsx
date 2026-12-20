import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CircularProgress } from '../../src/components/CircularProgress';
import { MacroProgressBar } from '../../src/components/MacroProgressBar';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StreakBannerCard } from '../../src/components/StreakBannerCard';
import {
  useStepCounter,
  type HealthConnectUiState,
  type StepSensorStatus,
  type StepSource,
} from '../../src/hooks/useStepCounter';
import { useTodayDate } from '../../src/hooks/useTodayDate';
import { useFitnessStore } from '../../src/store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../../src/theme/colors';
import {
  calculateRemainingCalories,
  calculateStepCalories,
  calculateStepDistanceKm,
  getGoalLabel,
} from '../../src/utils/nutritionCalculator';
import { getSessionSetCount, getSessionVolume } from '../../src/utils/workoutStats';
import { calculateDailyWaterGoalMl } from '../../src/utils/streakStats';

function getStepCaption(
  status: StepSensorStatus,
  source: StepSource,
  healthConnect: HealthConnectUiState
): string {
  if (source === 'health_connect') {
    return '● Синхронизирано с Health Connect — броят крачки се отчита през целия ден.';
  }
  if (source === 'pedometer') {
    return healthConnect === 'no_data'
      ? '● Health Connect е свързан, но няма приложение, което да записва крачки (Google Fit, Samsung Health, Fitbit…). Засега сензорът отчита само при отворено приложение.'
      : '● Сензорът отчита в реално време, но само докато приложението е отворено.';
  }
  switch (status) {
    case 'checking':
      return 'Проверка на сензора…';
    case 'denied':
      return 'Няма разрешение за физическа активност — използвайте +500 или разрешете достъп в настройките.';
    default:
      return 'Сензорът не е наличен (Expo Go / емулатор) — ползвайте ръчно +500.';
  }
}

export default function TodayScreen() {
  const profile = useFitnessStore((s) => s.profile);
  const foodLogs = useFitnessStore((s) => s.foodLogs);
  const dailyActivities = useFitnessStore((s) => s.dailyActivities);
  const routines = useFitnessStore((s) => s.routines);
  const workoutSessions = useFitnessStore((s) => s.workoutSessions);
  const activeWorkout = useFitnessStore((s) => s.activeWorkout);
  const addTodaySteps = useFitnessStore((s) => s.addTodaySteps);
  const setTodaySteps = useFitnessStore((s) => s.setTodaySteps);
  const setDailyStepGoal = useFitnessStore((s) => s.setDailyStepGoal);
  const addWater = useFitnessStore((s) => s.addWater);

  const {
    status: sensorStatus,
    source: stepSource,
    healthConnect,
    retry: retrySensor,
    connectHealthConnect,
  } = useStepCounter();

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState('');

  const { todayKey, todayFormatted } = useTodayDate();

  const todayNutrition = useMemo(() => {
    const todaysLogs = foodLogs.filter((item) => item.date === todayKey);
    return todaysLogs.reduce(
      (acc, item) => ({
        calories: acc.calories + item.calories,
        proteinG: acc.proteinG + item.proteinG,
        carbsG: acc.carbsG + item.carbsG,
        fatsG: acc.fatsG + item.fatsG,
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatsG: 0 }
    );
  }, [foodLogs, todayKey]);

  const stored = dailyActivities[todayKey];
  const steps = stored?.steps ?? 0;
  const todayActivity = {
    date: todayKey,
    steps,
    stepGoal: profile.dailyStepGoal,
    // Always derived from current weight so it stays accurate after profile edits.
    caloriesFromSteps: calculateStepCalories(steps, profile.weightKg),
    waterMl: stored?.waterMl ?? 0,
  };

  const todaysSessions = useMemo(
    () => workoutSessions.filter((s) => s.date === todayKey),
    [workoutSessions, todayKey]
  );

  const remainingCalories = calculateRemainingCalories(
    profile.dailyCalorieGoal,
    todayNutrition.calories,
    todayActivity.caloriesFromSteps
  );
  const calorieProgress =
    profile.dailyCalorieGoal + todayActivity.caloriesFromSteps > 0
      ? todayNutrition.calories /
        (profile.dailyCalorieGoal + todayActivity.caloriesFromSteps)
      : 0;

  const stepProgress =
    profile.dailyStepGoal > 0 ? todayActivity.steps / profile.dailyStepGoal : 0;
  const distanceKm = calculateStepDistanceKm(todayActivity.steps, profile.heightCm);

  const saveStepGoal = () => {
    const n = parseInt(goalDraft.replace(/\D/g, ''), 10);
    if (Number.isFinite(n) && n > 0) setDailyStepGoal(n);
    setEditingGoal(false);
  };

  const waterGoalMl = calculateDailyWaterGoalMl(profile.weightKg);
  const waterProgress =
    waterGoalMl > 0 ? Math.min(1, todayActivity.waterMl / waterGoalMl) : 0;

  const suggestedRoutine = routines[0];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={`Здравей, ${profile.name || 'Атлет'}`}
        subtitle={todayFormatted}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Goal pill bar */}
        <View style={styles.statusStrip}>
          <View style={styles.goalBadge}>
            <Ionicons name="flag" size={14} color={COLORS.accent} />
            <Text style={styles.goalBadgeText}>
              Цел: {getGoalLabel(profile.goal)}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/settings')}
            style={styles.editGoalsChip}
          >
            <Text style={styles.editGoalsText}>
              {profile.isManualGoalOverride ? 'Ръчни цели' : 'Авто план'}
            </Text>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={COLORS.textSecondary}
            />
          </Pressable>
        </View>

        <StreakBannerCard variant="compact" />

        {/* Calorie Balance Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="flame" size={18} color={COLORS.calories} />
              <Text style={styles.cardTitle}>Калориен баланс</Text>
            </View>
            <Pressable onPress={() => router.push('/(tabs)/nutrition')}>
              <Text style={styles.cardLink}>Хранене →</Text>
            </Pressable>
          </View>

          <View style={styles.caloriesRow}>
            <CircularProgress
              size={128}
              strokeWidth={11}
              progress={calorieProgress}
              color={remainingCalories < 0 ? COLORS.danger : COLORS.accent}
            >
              <Text style={styles.ringValue}>{Math.abs(remainingCalories)}</Text>
              <Text style={styles.ringLabel}>
                {remainingCalories >= 0 ? 'остават kcal' : 'над целта'}
              </Text>
            </CircularProgress>

            <View style={styles.balanceCol}>
              <View style={styles.balanceRow}>
                <Text style={styles.miniStatLabel}>Цел</Text>
                <Text style={styles.miniStatValue}>{profile.dailyCalorieGoal} kcal</Text>
              </View>
              <View style={styles.balanceRow}>
                <Text style={styles.miniStatLabel}>− Приети</Text>
                <Text style={styles.miniStatValue}>
                  {Math.round(todayNutrition.calories)} kcal
                </Text>
              </View>
              <View style={styles.balanceRow}>
                <Text style={styles.miniStatLabel}>+ Изгорени (крачки)</Text>
                <Text style={[styles.miniStatValue, { color: COLORS.steps }]}>
                  {todayActivity.caloriesFromSteps} kcal
                </Text>
              </View>
              <View style={styles.balanceDivider} />
              <View style={styles.balanceRow}>
                <Text style={styles.miniStatLabel}>= Остават</Text>
                <Text
                  style={[
                    styles.miniStatValue,
                    { color: remainingCalories < 0 ? COLORS.danger : COLORS.accent },
                  ]}
                >
                  {remainingCalories} kcal
                </Text>
              </View>
            </View>
          </View>
          <Text style={styles.helperCaption}>Остават = Цел − Приети + Изгорени от крачки</Text>
        </View>

        {/* Macros Summary Bar */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Макроси</Text>
          </View>
          <MacroProgressBar
            label="Протеини"
            currentG={todayNutrition.proteinG}
            goalG={profile.proteinGoalG}
            color={COLORS.protein}
          />
          <MacroProgressBar
            label="Въглехидрати"
            currentG={todayNutrition.carbsG}
            goalG={profile.carbsGoalG}
            color={COLORS.carbs}
          />
          <MacroProgressBar
            label="Мазнини"
            currentG={todayNutrition.fatsG}
            goalG={profile.fatsGoalG}
            color={COLORS.fats}
          />
        </View>

        {/* Steps Counter Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="footsteps" size={18} color={COLORS.steps} />
              <Text style={styles.cardTitle}>Крачкомер днес</Text>
            </View>
            <View style={styles.burnedPill}>
              <Ionicons name="flash" size={13} color={COLORS.steps} />
              <Text style={styles.burnedPillText}>+{todayActivity.caloriesFromSteps} kcal</Text>
            </View>
          </View>

          <View style={styles.stepsMainRow}>
            <CircularProgress
              size={104}
              strokeWidth={10}
              progress={stepProgress}
              color={stepProgress >= 1 ? COLORS.accent : COLORS.steps}
            >
              <Text style={styles.stepsRingPct}>
                {Math.min(999, Math.round(stepProgress * 100))}%
              </Text>
            </CircularProgress>

            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.stepsCount}>
                {todayActivity.steps.toLocaleString('bg-BG')}
              </Text>
              <Text style={styles.stepsGoalText}>
                от {profile.dailyStepGoal.toLocaleString('bg-BG')} крачки
              </Text>
              <Text style={styles.stepsGoalText}>
                {distanceKm.toFixed(2)} км · {todayActivity.caloriesFromSteps} kcal
              </Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.min(100, Math.round(stepProgress * 100))}%`,
                  backgroundColor: COLORS.steps,
                },
              ]}
            />
          </View>

          {editingGoal ? (
            <View style={styles.goalEditRow}>
              <TextInput
                value={goalDraft}
                onChangeText={setGoalDraft}
                keyboardType="number-pad"
                placeholder="Дневна цел"
                placeholderTextColor={COLORS.textMuted}
                style={styles.goalInput}
                maxLength={6}
              />
              <Pressable onPress={saveStepGoal} style={styles.goalSaveBtn}>
                <Text style={styles.quickStepBtnText}>Запази</Text>
              </Pressable>
              <Pressable onPress={() => setEditingGoal(false)} style={styles.goalCancelBtn}>
                <Ionicons name="close" size={18} color={COLORS.textSecondary} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.goalEditRow}>
              {stepSource !== 'health_connect' ? (
                <Pressable
                  onPress={() => addTodaySteps(500)}
                  style={({ pressed }) => [styles.quickStepBtn, pressed && styles.btnPressed]}
                >
                  <Ionicons name="add" size={16} color={COLORS.accentText} />
                  <Text style={styles.quickStepBtnText}>+500 крачки</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => {
                  setGoalDraft(String(profile.dailyStepGoal));
                  setEditingGoal(true);
                }}
                style={styles.goalCancelBtn}
              >
                <Ionicons name="create-outline" size={18} color={COLORS.textSecondary} />
              </Pressable>
              {stepSource !== 'health_connect' ? (
                <Pressable
                  onPress={() => setTodaySteps(Math.max(0, todayActivity.steps - 500))}
                  style={styles.goalCancelBtn}
                >
                  <Ionicons name="remove" size={18} color={COLORS.textSecondary} />
                </Pressable>
              ) : null}
            </View>
          )}

          <Text style={styles.helperCaption}>
            {getStepCaption(sensorStatus, stepSource, healthConnect)} Тегло{' '}
            {profile.weightKg} кг.
          </Text>
          {healthConnect === 'permission_needed' ||
          healthConnect === 'unavailable' ||
          healthConnect === 'update_required' ? (
            <Pressable onPress={() => void connectHealthConnect()}>
              <Text style={styles.cardLink}>
                {healthConnect === 'permission_needed'
                  ? 'Свържи Health Connect (целодневно броене)'
                  : healthConnect === 'unavailable'
                    ? 'Инсталирай Health Connect'
                    : 'Обнови Health Connect'}
              </Text>
            </Pressable>
          ) : null}
          {sensorStatus === 'denied' || sensorStatus === 'unavailable' ? (
            <Pressable onPress={() => void retrySensor()}>
              <Text style={styles.cardLink}>Опитай отново</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Hydration Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="water" size={18} color={COLORS.water} />
              <Text style={styles.cardTitle}>Вода</Text>
            </View>
            <Text style={styles.waterTarget}>
              {(todayActivity.waterMl / 1000).toFixed(2)} /{' '}
              {(waterGoalMl / 1000).toFixed(1)} л
            </Text>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.round(waterProgress * 100)}%`,
                  backgroundColor: COLORS.water,
                },
              ]}
            />
          </View>

          <View style={styles.waterActions}>
            <Pressable
              onPress={() => addWater(-250)}
              style={({ pressed }) => [
                styles.waterBtnSecondary,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.waterBtnSecondaryText}>−250 мл</Text>
            </Pressable>
            <Pressable
              onPress={() => addWater(250)}
              style={({ pressed }) => [
                styles.waterBtnPrimary,
                pressed && styles.btnPressed,
              ]}
            >
              <Ionicons name="add" size={16} color={COLORS.water} />
              <Text style={styles.waterBtnPrimaryText}>250 мл чаша</Text>
            </Pressable>
          </View>
        </View>

        {/* Workout Card */}
        <View style={styles.workoutCard}>
          <View style={styles.workoutTop}>
            <View style={styles.workoutTag}>
              <Text style={styles.workoutTagText}>
                {todaysSessions.length > 0 ? 'ТРЕНИРОВКА ДНЕС' : 'ТРЕНИРОВКА'}
              </Text>
            </View>
            {activeWorkout ? (
              <Text style={styles.workoutMeta}>В ход: {activeWorkout.title}</Text>
            ) : null}
          </View>

          {todaysSessions.length > 0 ? (
            todaysSessions.map((session) => (
              <View key={session.id} style={styles.sessionRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.workoutTitle}>{session.title}</Text>
                  <Text style={styles.workoutSubtitle}>
                    {session.exercises.length} упр. · {getSessionSetCount(session)} серии
                    {session.durationMin ? ` · ${session.durationMin} мин` : ''}
                  </Text>
                </View>
                <Text style={styles.sessionVolume}>
                  {Math.round(getSessionVolume(session)).toLocaleString('bg-BG')} кг
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.workoutSubtitle}>
              Още няма записана тренировка днес.
              {suggestedRoutine ? ` Предложение: ${suggestedRoutine.title}.` : ''}
            </Text>
          )}

          <Pressable
            onPress={() => router.push('/(tabs)/workouts')}
            style={({ pressed }) => [styles.startWorkoutBtn, pressed && styles.btnPressed]}
          >
            <Ionicons name="barbell" size={18} color={COLORS.accentText} />
            <Text style={styles.startWorkoutText}>
              {activeWorkout
                ? 'Продължи тренировката'
                : todaysSessions.length > 0
                  ? 'Нова тренировка'
                  : 'Започни тренировка'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.lg,
  },
  statusStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  goalBadgeText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  editGoalsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  editGoalsText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  cardLink: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  caloriesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
  },
  ringValue: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '900',
  },
  ringLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  macrosCol: {
    flex: 1,
    gap: SPACING.sm,
  },
  calorieMiniStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  miniStatLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  miniStatValue: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  burnedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.stepsMuted,
  },
  burnedPillText: {
    color: COLORS.steps,
    fontSize: 12,
    fontWeight: '800',
  },
  stepsMainRow: {
    flexDirection: 'row',
    gap: SPACING.lg,
    alignItems: 'center',
  },
  stepsCount: {
    color: COLORS.text,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  stepsGoalText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  quickStepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.steps,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  quickStepBtnText: {
    color: COLORS.accentText,
    fontSize: 14,
    fontWeight: '800',
  },
  progressTrack: {
    height: 9,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
  },
  helperCaption: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  waterTarget: {
    color: COLORS.water,
    fontSize: 14,
    fontWeight: '800',
  },
  waterActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  waterBtnSecondary: {
    paddingHorizontal: 16,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterBtnSecondaryText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  waterBtnPrimary: {
    flex: 1,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.waterMuted,
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  waterBtnPrimaryText: {
    color: COLORS.water,
    fontSize: 13,
    fontWeight: '800',
  },
  workoutCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  workoutTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  workoutTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.accentMuted,
  },
  workoutTagText: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  workoutMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  workoutTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
    marginTop: 2,
  },
  workoutSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  muscleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: 4,
  },
  musclePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
  },
  musclePillText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  startWorkoutBtn: {
    marginTop: 4,
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  startWorkoutText: {
    color: COLORS.accentText,
    fontSize: 15,
    fontWeight: '800',
  },
  balanceCol: {
    flex: 1,
    gap: 6,
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceDivider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  stepsRingPct: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '900',
  },
  goalEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  goalInput: {
    flex: 1,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.text,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '700',
  },
  goalSaveBtn: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.steps,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalCancelBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  sessionVolume: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '800',
  },
  btnPressed: {
    opacity: 0.85,
  },
});
