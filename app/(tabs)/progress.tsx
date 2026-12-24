import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BodyMeasurementsCard } from '../../src/components/BodyMeasurementsCard';
import { HydrationTrendsCard } from '../../src/components/HydrationTrendsCard';
import { NutritionTrendsCard } from '../../src/components/NutritionTrendsCard';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StreakBannerCard } from '../../src/components/StreakBannerCard';
import { WeeklyComparisonCard } from '../../src/components/WeeklyComparisonCard';
import { WeeklyMuscleHeatmapCard } from '../../src/components/WeeklyMuscleHeatmapCard';
import { WeightTrackerCard } from '../../src/components/WeightTrackerCard';
import { useTodayDate } from '../../src/hooks/useTodayDate';
import { useFitnessStore } from '../../src/store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../../src/theme/colors';
import {
  calculateNutritionPlan,
  calculateStepCalories,
  estimateOneRepMax,
  formatDateKeyShortBg,
  getActivityLabel,
  getDateKeyOffset,
  getGoalLabel,
} from '../../src/utils/nutritionCalculator';

export default function ProgressScreen() {
  const profile = useFitnessStore((s) => s.profile);
  const dailyActivities = useFitnessStore((s) => s.dailyActivities);
  const workoutSessions = useFitnessStore((s) => s.workoutSessions);
  const { todayKey } = useTodayDate();

  const computedPlan = useMemo(
    () =>
      calculateNutritionPlan({
        gender: profile.gender,
        age: profile.age,
        heightCm: profile.heightCm,
        weightKg: profile.weightKg,
        activityLevel: profile.activityLevel,
        goal: profile.goal,
      }),
    [profile]
  );

  const last7Days = useMemo(() => {
    const items = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const dateKey = getDateKeyOffset(offset, todayKey);
      const entry = dailyActivities[dateKey];
      items.push({
        dateKey,
        label: offset === 0 ? 'Днес' : formatDateKeyShortBg(dateKey).split(' ')[0],
        steps: entry?.steps ?? 0,
        // today follows the (editable) current goal; past days keep their recorded goal
        goal: offset === 0 ? profile.dailyStepGoal : entry?.stepGoal ?? profile.dailyStepGoal,
        caloriesFromSteps: calculateStepCalories(entry?.steps ?? 0, profile.weightKg),
      });
    }
    return items;
  }, [dailyActivities, profile.dailyStepGoal, profile.weightKg, todayKey]);

  const exercises = useFitnessStore((s) => s.exercises);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);
  const [showAllExercises, setShowAllExercises] = useState(false);

  // Exercises that have logged history come first in the picker.
  const exerciseOptions = useMemo(() => {
    const logged = new Set<string>();
    for (const s of workoutSessions) {
      for (const e of s.exercises) logged.add(e.exerciseId);
    }
    return [...exercises].sort(
      (a, b) => Number(logged.has(b.id)) - Number(logged.has(a.id))
    ).map((e) => ({ ...e, hasData: logged.has(e.id) }));
  }, [exercises, workoutSessions]);

  const activeExerciseId =
    selectedExerciseId ??
    exerciseOptions.find((e) => e.hasData)?.id ??
    exerciseOptions[0]?.id ??
    null;

  const exerciseHistory = useMemo(() => {
    if (!activeExerciseId) return [];
    const rows: {
      sessionId: string;
      date: string;
      sets: { weightKg: number; reps: number }[];
      maxWeight: number;
      best1RM: number;
    }[] = [];
    for (const session of workoutSessions) {
      for (const entry of session.exercises) {
        if (entry.exerciseId !== activeExerciseId) continue;
        const sets = entry.sets
          .filter((s) => s.completed && s.reps > 0)
          .map((s) => ({ weightKg: s.weightKg, reps: s.reps }));
        if (sets.length === 0) continue;
        rows.push({
          sessionId: session.id,
          date: session.date,
          sets,
          maxWeight: Math.max(...sets.map((s) => s.weightKg)),
          best1RM: Math.max(...sets.map((s) => estimateOneRepMax(s.weightKg, s.reps))),
        });
      }
    }
    return rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  }, [workoutSessions, activeExerciseId]);

  const exerciseSummary = useMemo(() => {
    if (exerciseHistory.length === 0) return null;
    const first = exerciseHistory[0];
    const last = exerciseHistory[exerciseHistory.length - 1];
    return {
      maxWeight: Math.max(...exerciseHistory.map((r) => r.maxWeight)),
      best1RM: Math.max(...exerciseHistory.map((r) => r.best1RM)),
      delta1RM: last.best1RM - first.best1RM,
    };
  }, [exerciseHistory]);

  const peak1RM = Math.max(1, ...exerciseHistory.map((r) => r.best1RM));

  const maxSteps = useMemo(() => {
    const peak = Math.max(
      profile.dailyStepGoal,
      ...last7Days.map((d) => d.steps)
    );
    return peak > 0 ? peak : 10000;
  }, [last7Days, profile.dailyStepGoal]);

  const avgSteps = useMemo(() => {
    const total = last7Days.reduce((sum, d) => sum + d.steps, 0);
    return Math.round(total / last7Days.length);
  }, [last7Days]);

  const workoutStats = useMemo(() => {
    let totalSets = 0;
    let totalVolumeKg = 0;
    const muscleCounts: Record<string, number> = {};

    for (const session of workoutSessions) {
      for (const ex of session.exercises) {
        const setCount = ex.sets.length;
        totalSets += setCount;
        muscleCounts[ex.muscleGroup] =
          (muscleCounts[ex.muscleGroup] ?? 0) + setCount;
        for (const s of ex.sets) {
          totalVolumeKg += s.weightKg * s.reps;
        }
      }
    }

    const sortedMuscles = Object.entries(muscleCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      sessionsCount: workoutSessions.length,
      totalSets,
      totalVolumeKg: Math.round(totalVolumeKg),
      sortedMuscles,
    };
  }, [workoutSessions]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Прогрес"
        subtitle="Постоянство, тегло, хранене, вода и сила"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <StreakBannerCard variant="detailed" />

        <WeeklyComparisonCard />

        <WeeklyMuscleHeatmapCard />

        <WeightTrackerCard />

        <BodyMeasurementsCard />

        <NutritionTrendsCard />

        <HydrationTrendsCard />

        {/* Body Metrics Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Телесни показатели</Text>
            <Pressable onPress={() => router.push('/settings')}>
              <Text style={styles.cardLink}>Редактирай</Text>
            </Pressable>
          </View>

          <View style={styles.kpiGrid}>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Тегло</Text>
              <Text style={styles.kpiValue}>{profile.weightKg} кг</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Ръст</Text>
              <Text style={styles.kpiValue}>{profile.heightCm} см</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>ИТМ</Text>
              <Text style={[styles.kpiValue, { color: COLORS.accent }]}>
                {computedPlan.bmi}
              </Text>
            </View>
          </View>

          <View style={styles.metaList}>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Категория ИТМ</Text>
              <Text style={styles.metaVal}>{computedPlan.bmiCategoryBg}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Цел</Text>
              <Text style={styles.metaVal}>{getGoalLabel(profile.goal)}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Активност</Text>
              <Text style={styles.metaVal}>
                {getActivityLabel(profile.activityLevel)}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>BMR / TDEE</Text>
              <Text style={styles.metaVal}>
                {computedPlan.bmr} / {computedPlan.tdee} kcal
              </Text>
            </View>
          </View>
        </View>

        {/* 7-day Steps Bar Chart */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.titleIconRow}>
              <Ionicons name="footsteps" size={18} color={COLORS.steps} />
              <Text style={styles.cardTitle}>Крачки (последни 7 дни)</Text>
            </View>
            <Text style={styles.avgBadge}>
              Ср. {avgSteps.toLocaleString('bg-BG')}
            </Text>
          </View>

          <View style={styles.chartWrap}>
            {last7Days.map((day) => {
              const heightPct = Math.max(
                8,
                Math.min(100, Math.round((day.steps / maxSteps) * 100))
              );
              const hitGoal = day.steps >= day.goal;
              return (
                <View key={day.dateKey} style={styles.barCol}>
                  <Text style={styles.barValue}>
                    {day.steps >= 1000
                      ? `${(day.steps / 1000).toFixed(1)}k`
                      : day.steps}
                  </Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: `${heightPct}%`,
                          backgroundColor: hitGoal
                            ? COLORS.accent
                            : COLORS.steps,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.barLabel}>{day.label}</Text>
                </View>
              );
            })}
          </View>

          <Text style={styles.chartHint}>
            Светлозелено = постигната дневна цел (
            {profile.dailyStepGoal.toLocaleString('bg-BG')} крачки)
          </Text>

          <View style={styles.metaList}>
            {[...last7Days].reverse().map((day) => {
              const pct = day.goal > 0 ? Math.round((day.steps / day.goal) * 100) : 0;
              return (
                <View key={`row-${day.dateKey}`} style={styles.dayRow}>
                  <Text style={styles.dayRowLabel}>{day.label}</Text>
                  <View style={styles.muscleBarTrack}>
                    <View
                      style={[
                        styles.muscleBarFill,
                        {
                          width: `${Math.min(100, pct)}%`,
                          backgroundColor: pct >= 100 ? COLORS.accent : COLORS.steps,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.dayRowValue}>
                    {pct}% · {day.caloriesFromSteps} kcal
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Exercise Progress */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.titleIconRow}>
              <Ionicons name="trending-up" size={18} color={COLORS.accent} />
              <Text style={styles.cardTitle}>Прогрес по упражнение</Text>
            </View>
            <Pressable onPress={() => setShowAllExercises((v) => !v)}>
              <Text style={styles.cardLink}>{showAllExercises ? 'Свий' : 'Всички'}</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {(showAllExercises ? exerciseOptions : exerciseOptions.slice(0, 12)).map((ex) => {
              const selected = ex.id === activeExerciseId;
              return (
                <Pressable
                  key={ex.id}
                  onPress={() => setSelectedExerciseId(ex.id)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {ex.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {exerciseSummary ? (
            <>
              <View style={styles.kpiGrid}>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>Макс. тегло</Text>
                  <Text style={styles.kpiValue}>{exerciseSummary.maxWeight} кг</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>Ест. 1RM</Text>
                  <Text style={[styles.kpiValue, { color: COLORS.accent }]}>
                    {Math.round(exerciseSummary.best1RM)} кг
                  </Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>Промяна</Text>
                  <Text
                    style={[
                      styles.kpiValue,
                      {
                        color:
                          exerciseSummary.delta1RM >= 0 ? COLORS.success : COLORS.danger,
                      },
                    ]}
                  >
                    {exerciseSummary.delta1RM >= 0 ? '+' : ''}
                    {Math.round(exerciseSummary.delta1RM)} кг
                  </Text>
                </View>
              </View>

              <Text style={styles.subHeading}>Сесии (1RM по Epley)</Text>
              {[...exerciseHistory].reverse().map((row) => (
                <View key={row.sessionId} style={styles.sessionBlock}>
                  <View style={styles.dayRow}>
                    <Text style={styles.sessionDate}>
                      {formatDateKeyShortBg(row.date)}
                    </Text>
                    <View style={styles.muscleBarTrack}>
                      <View
                        style={[
                          styles.muscleBarFill,
                          { width: `${Math.round((row.best1RM / peak1RM) * 100)}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.dayRowValue}>{Math.round(row.best1RM)} кг</Text>
                  </View>
                  <Text style={styles.chartHint}>
                    {row.sets
                      .map((s) => `${s.weightKg}кг×${s.reps}`)
                      .join(' · ')}
                  </Text>
                </View>
              ))}
            </>
          ) : (
            <Text style={styles.chartHint}>
              Няма записани серии за това упражнение. Завършете тренировка, за да видите прогреса.
            </Text>
          )}
        </View>

        {/* Strength Training Summary */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.titleIconRow}>
              <Ionicons name="barbell" size={18} color={COLORS.accent} />
              <Text style={styles.cardTitle}>Силов обем и мускулни групи</Text>
            </View>
          </View>

          <View style={styles.kpiGrid}>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Тренировки</Text>
              <Text style={styles.kpiValue}>{workoutStats.sessionsCount}</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Серии</Text>
              <Text style={styles.kpiValue}>{workoutStats.totalSets}</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Обем</Text>
              <Text style={styles.kpiValue}>
                {workoutStats.totalVolumeKg >= 1000
                  ? `${(workoutStats.totalVolumeKg / 1000).toFixed(1)} т`
                  : `${workoutStats.totalVolumeKg} кг`}
              </Text>
            </View>
          </View>

          {workoutStats.sortedMuscles.length > 0 ? (
            <View style={styles.muscleBreakdown}>
              <Text style={styles.subHeading}>Натоварени групи (серии)</Text>
              {workoutStats.sortedMuscles.map(([muscle, sets]) => {
                const maxMuscleSets = workoutStats.sortedMuscles[0]?.[1] || 1;
                const widthPct = Math.round((sets / maxMuscleSets) * 100);
                return (
                  <View key={muscle} style={styles.muscleBarRow}>
                    <Text style={styles.muscleBarName}>{muscle}</Text>
                    <View style={styles.muscleBarTrack}>
                      <View
                        style={[
                          styles.muscleBarFill,
                          { width: `${widthPct}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.muscleBarCount}>{sets}</Text>
                  </View>
                );
              })}
            </View>
          ) : null}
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
  titleIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  cardLink: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  avgBadge: {
    color: COLORS.steps,
    fontSize: 12,
    fontWeight: '800',
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 4,
  },
  kpiLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  kpiValue: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: '900',
  },
  metaList: {
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaKey: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  metaVal: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  chartWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 150,
    paddingTop: SPACING.md,
    gap: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
    gap: 6,
  },
  barValue: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  barTrack: {
    flex: 1,
    width: '100%',
    maxWidth: 28,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: RADIUS.sm,
  },
  barLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  chartHint: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  muscleBreakdown: {
    gap: SPACING.sm,
    marginTop: 4,
  },
  subHeading: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  muscleBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  muscleBarName: {
    width: 78,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
  muscleBarTrack: {
    flex: 1,
    height: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  muscleBarFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accent,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  dayRowLabel: {
    width: 44,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  dayRowValue: {
    minWidth: 78,
    textAlign: 'right',
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  chipRow: {
    gap: SPACING.sm,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipSelected: {
    backgroundColor: COLORS.accentMuted,
    borderColor: COLORS.accentBorder,
  },
  chipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextSelected: {
    color: COLORS.accent,
  },
  sessionBlock: {
    gap: 4,
  },
  sessionDate: {
    width: 56,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  muscleBarCount: {
    width: 24,
    textAlign: 'right',
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '800',
  },
});
