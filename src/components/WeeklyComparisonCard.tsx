import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { useTodayDate } from '../hooks/useTodayDate';
import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type { FitnessGoal } from '../types/fitness';
import {
  computeWeeklyComparisonReport,
  formatShareableWeeklyReportBg,
  type WeeklyComparisonMode,
} from '../utils/weeklyReport';

function formatVolumeShort(kg: number): string {
  if (kg >= 10000) {
    return `${(kg / 1000).toFixed(1)} т`;
  }
  return `${kg.toLocaleString('bg-BG')} кг`;
}

function getPositiveUpColor(delta: number | null): string {
  if (delta === null || delta === 0) return COLORS.textMuted;
  return delta > 0 ? COLORS.steps : COLORS.carbs;
}

function getWeightDeltaColor(delta: number | null, goal: FitnessGoal): string {
  if (delta === null || Math.abs(delta) < 0.05) return COLORS.textMuted;
  if (goal === 'lose') return delta < 0 ? COLORS.steps : COLORS.carbs;
  if (goal === 'gain') return delta > 0 ? COLORS.steps : COLORS.carbs;
  return Math.abs(delta) <= 0.8 ? COLORS.steps : COLORS.carbs;
}

export function WeeklyComparisonCard() {
  const profile = useFitnessStore((s) => s.profile);
  const foodLogs = useFitnessStore((s) => s.foodLogs);
  const workoutSessions = useFitnessStore((s) => s.workoutSessions);
  const dailyActivities = useFitnessStore((s) => s.dailyActivities);
  const weightLogs = useFitnessStore((s) => s.weightLogs);
  const { todayKey } = useTodayDate();

  const [mode, setMode] = useState<WeeklyComparisonMode>('rolling7');

  const report = useMemo(
    () =>
      computeWeeklyComparisonReport({
        mode,
        todayKey,
        goal: profile.goal,
        calorieGoal: profile.dailyCalorieGoal,
        proteinGoalG: profile.proteinGoalG,
        foodLogs,
        workoutSessions,
        dailyActivities,
        weightLogs: weightLogs ?? [],
      }),
    [
      mode,
      todayKey,
      profile.goal,
      profile.dailyCalorieGoal,
      profile.proteinGoalG,
      foodLogs,
      workoutSessions,
      dailyActivities,
      weightLogs,
    ]
  );

  const handleShare = async () => {
    try {
      const message = formatShareableWeeklyReportBg(report, profile.name);
      await Share.share({ message });
    } catch {
      // User dismissed or share unavailable
    }
  };

  const cur = report.current;
  const prev = report.previous;
  const d = report.deltas;

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="stats-chart" size={18} color={COLORS.accent} />
          <Text style={styles.cardTitle}>Седмичен отчет</Text>
        </View>

        <Pressable
          onPress={() => void handleShare()}
          style={({ pressed }) => [
            styles.shareBtn,
            pressed && styles.btnPressed,
          ]}
          accessibilityLabel="Сподели седмичния отчет"
        >
          <Ionicons
            name="share-social-outline"
            size={14}
            color={COLORS.accent}
          />
          <Text style={styles.shareBtnText}>Сподели</Text>
        </Pressable>
      </View>

      {/* Mode Switcher */}
      <View style={styles.modeWrap}>
        <Pressable
          onPress={() => setMode('rolling7')}
          style={[
            styles.modePill,
            mode === 'rolling7' && styles.modePillActive,
          ]}
        >
          <Text
            style={[
              styles.modeText,
              mode === 'rolling7' && styles.modeTextActive,
            ]}
          >
            Последни 7 дни
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setMode('calendarWeek')}
          style={[
            styles.modePill,
            mode === 'calendarWeek' && styles.modePillActive,
          ]}
        >
          <Text
            style={[
              styles.modeText,
              mode === 'calendarWeek' && styles.modeTextActive,
            ]}
          >
            Седмица (Пн–Нд)
          </Text>
        </Pressable>
      </View>

      {/* Period Dates Caption */}
      <View style={styles.rangesRow}>
        <Text style={styles.rangeCurrentText}>
          Текущ: <Text style={styles.rangeStrong}>{cur.rangeLabelBg}</Text>
        </Text>
        <Text style={styles.rangePrevText}>Преден: {prev.rangeLabelBg}</Text>
      </View>

      {/* 6-Tile Comparison Grid */}
      <View style={styles.grid}>
        {/* 1. Workouts */}
        <ComparisonTile
          icon="barbell-outline"
          iconColor={COLORS.accent}
          label="Тренировки"
          value={`${cur.workoutsCount}`}
          subValue={
            cur.workoutMinutes > 0 ? `${cur.workoutMinutes} мин общо` : `Преден: ${prev.workoutsCount}`
          }
          deltaText={
            d.workoutsCount === 0
              ? 'Без промяна'
              : `${d.workoutsCount > 0 ? '+' : ''}${d.workoutsCount} спр. преден`
          }
          deltaColor={getPositiveUpColor(d.workoutsCount)}
        />

        {/* 2. Strength Volume */}
        <ComparisonTile
          icon="trending-up-outline"
          iconColor={COLORS.accent}
          label="Силов обем"
          value={formatVolumeShort(cur.workoutVolumeKg)}
          subValue={`Преден: ${formatVolumeShort(prev.workoutVolumeKg)}`}
          deltaText={
            d.workoutVolumePct !== null
              ? `${d.workoutVolumePct > 0 ? '+' : ''}${d.workoutVolumePct}%`
              : cur.workoutVolumeKg > 0
                ? 'Нов обем'
                : '—'
          }
          deltaColor={getPositiveUpColor(d.workoutVolumeKg)}
        />

        {/* 3. Avg Calories */}
        <ComparisonTile
          icon="flame-outline"
          iconColor={COLORS.calories}
          label="Ср. калории"
          value={cur.nutritionLoggedDays > 0 ? `${cur.avgCalories}` : '—'}
          unit={cur.nutritionLoggedDays > 0 ? ' kcal' : ''}
          subValue={
            prev.nutritionLoggedDays > 0
              ? `Преден: ${prev.avgCalories} kcal`
              : `Цел: ${profile.dailyCalorieGoal} kcal`
          }
          deltaText={
            d.avgCalories !== null
              ? `${d.avgCalories > 0 ? '+' : ''}${d.avgCalories} kcal`
              : `${cur.nutritionLoggedDays}/7 дни`
          }
          deltaColor={COLORS.textSecondary}
        />

        {/* 4. Avg Protein */}
        <ComparisonTile
          icon="nutrition-outline"
          iconColor={COLORS.protein}
          label="Ср. протеин"
          value={cur.nutritionLoggedDays > 0 ? `${cur.avgProteinG}` : '—'}
          unit={cur.nutritionLoggedDays > 0 ? ' г' : ''}
          subValue={
            prev.nutritionLoggedDays > 0
              ? `Преден: ${prev.avgProteinG} г`
              : `Цел: ${profile.proteinGoalG} г`
          }
          deltaText={
            d.avgProteinG !== null
              ? `${d.avgProteinG > 0 ? '+' : ''}${d.avgProteinG} г/ден`
              : `Цел ${profile.proteinGoalG}г`
          }
          deltaColor={getPositiveUpColor(d.avgProteinG)}
        />

        {/* 5. Avg Steps */}
        <ComparisonTile
          icon="footsteps-outline"
          iconColor={COLORS.steps}
          label="Ср. крачки"
          value={cur.avgSteps.toLocaleString('bg-BG')}
          subValue={`Преден: ${prev.avgSteps.toLocaleString('bg-BG')}`}
          deltaText={
            d.avgSteps === 0
              ? 'Без промяна'
              : `${d.avgSteps > 0 ? '+' : ''}${d.avgSteps.toLocaleString('bg-BG')}/ден`
          }
          deltaColor={getPositiveUpColor(d.avgSteps)}
        />

        {/* 6. Avg Body Weight (if logged) or Avg Hydration */}
        {cur.avgWeightKg !== null ? (
          <ComparisonTile
            icon="scale-outline"
            iconColor={COLORS.accent}
            label="Ср. тегло"
            value={`${cur.avgWeightKg}`}
            unit=" кг"
            subValue={
              prev.avgWeightKg !== null
                ? `Преден: ${prev.avgWeightKg} кг`
                : 'Няма предно ср.'
            }
            deltaText={
              d.avgWeightKg !== null
                ? `${d.avgWeightKg > 0 ? '+' : ''}${d.avgWeightKg} кг`
                : 'Базова седмица'
            }
            deltaColor={getWeightDeltaColor(d.avgWeightKg, profile.goal)}
          />
        ) : (
          <ComparisonTile
            icon="water-outline"
            iconColor={COLORS.water}
            label="Ср. вода"
            value={
              cur.waterLoggedDays > 0
                ? `${(cur.avgWaterMl / 1000).toFixed(2)}`
                : '—'
            }
            unit={cur.waterLoggedDays > 0 ? ' л' : ''}
            subValue={
              prev.waterLoggedDays > 0
                ? `Преден: ${(prev.avgWaterMl / 1000).toFixed(2)} л`
                : 'Няма предни'
            }
            deltaText={
              d.avgWaterMl !== null
                ? `${d.avgWaterMl > 0 ? '+' : ''}${d.avgWaterMl} мл`
                : `${cur.waterLoggedDays} дни`
            }
            deltaColor={getPositiveUpColor(d.avgWaterMl)}
          />
        )}
      </View>

      {/* Coaching Insight Strip */}
      <View style={styles.insightBox}>
        <Ionicons name="bulb-outline" size={17} color={COLORS.accent} />
        <Text style={styles.insightText}>{report.insightBg}</Text>
      </View>
    </View>
  );
}

function ComparisonTile({
  icon,
  iconColor,
  label,
  value,
  unit,
  subValue,
  deltaText,
  deltaColor,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  label: string;
  value: string;
  unit?: string;
  subValue: string;
  deltaText: string;
  deltaColor: string;
}) {
  return (
    <View style={styles.tile}>
      <View style={styles.tileTop}>
        <Ionicons name={icon} size={14} color={iconColor} />
        <Text style={styles.tileLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={styles.tileValue} numberOfLines={1}>
        {value}
        {unit ? <Text style={styles.tileUnit}>{unit}</Text> : null}
      </Text>
      <Text style={[styles.tileDelta, { color: deltaColor }]} numberOfLines={1}>
        {deltaText}
      </Text>
      <Text style={styles.tileSub} numberOfLines={1}>
        {subValue}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  shareBtnText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
  },
  modeWrap: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: 3,
  },
  modePill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  modePillActive: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  modeText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  modeTextActive: {
    color: COLORS.accent,
    fontWeight: '800',
  },
  rangesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  rangeCurrentText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  rangeStrong: {
    color: COLORS.text,
    fontWeight: '800',
  },
  rangePrevText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 3,
  },
  tileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tileLabel: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
    flex: 1,
  },
  tileValue: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '900',
    marginTop: 1,
  },
  tileUnit: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tileDelta: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  tileSub: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  insightBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    backgroundColor: COLORS.accentMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.md,
  },
  insightText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600',
  },
  btnPressed: {
    opacity: 0.85,
  },
});
