import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTodayDate } from '../hooks/useTodayDate';
import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import {
  calculateDailyWaterGoalMl,
  computeConsistencyStreaks,
} from '../utils/streakStats';

interface StreakBannerCardProps {
  variant?: 'compact' | 'detailed';
}

export function StreakBannerCard({
  variant = 'compact',
}: StreakBannerCardProps) {
  const profile = useFitnessStore((s) => s.profile);
  const foodLogs = useFitnessStore((s) => s.foodLogs);
  const workoutSessions = useFitnessStore((s) => s.workoutSessions);
  const dailyActivities = useFitnessStore((s) => s.dailyActivities);
  const weightLogs = useFitnessStore((s) => s.weightLogs);
  const { todayKey } = useTodayDate();

  const waterGoalMl = useMemo(
    () => calculateDailyWaterGoalMl(profile.weightKg),
    [profile.weightKg]
  );

  const streaks = useMemo(
    () =>
      computeConsistencyStreaks({
        todayKey,
        foodLogs,
        workoutSessions,
        dailyActivities,
        weightLogs,
        stepGoal: profile.dailyStepGoal,
        waterGoalMl,
      }),
    [
      todayKey,
      foodLogs,
      workoutSessions,
      dailyActivities,
      weightLogs,
      profile.dailyStepGoal,
      waterGoalMl,
    ]
  );

  const dayWord = streaks.currentStreak === 1 ? 'ден' : 'дни';
  const subtitleText = streaks.todayActive
    ? 'Днешната активност е отчетена — продължавай така!'
    : streaks.currentStreak > 0
      ? 'Запиши храна, вода или тренировка днес, за да запазиш серията'
      : 'Запиши храна, вода или тренировка, за да започнеш серия';

  const body = (
    <View
      style={[
        styles.card,
        streaks.currentStreak > 0 && styles.cardActiveBorder,
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.flameBox,
            streaks.todayActive ? styles.flameBoxDone : styles.flameBoxPending,
          ]}
        >
          <Ionicons
            name="flame"
            size={21}
            color={streaks.todayActive ? COLORS.accent : COLORS.calories}
          />
        </View>

        <View style={styles.titleCol}>
          <View style={styles.titleLine}>
            <Text style={styles.streakTitle}>
              {streaks.currentStreak} {dayWord} серия
            </Text>
            <View style={styles.recordBadge}>
              <Ionicons name="trophy-outline" size={11} color={COLORS.carbs} />
              <Text style={styles.recordText}>
                Рекорд {streaks.longestStreak}д
              </Text>
            </View>
          </View>
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitleText}
          </Text>
        </View>

        {variant === 'compact' ? (
          <Ionicons
            name="chevron-forward"
            size={18}
            color={COLORS.textMuted}
          />
        ) : null}
      </View>

      {/* 7-Day Consistency Circles */}
      <View style={styles.weekRow}>
        {streaks.last7Days.map((day) => (
          <View key={day.date} style={styles.dayCol}>
            <View
              style={[
                styles.circle,
                day.isActive && styles.circleActive,
                day.isToday && !day.isActive && styles.circleTodayPending,
              ]}
            >
              {day.isActive ? (
                <Ionicons
                  name={day.hasWorkout ? 'barbell' : 'checkmark'}
                  size={13}
                  color={COLORS.accentText}
                />
              ) : (
                <View
                  style={[
                    styles.innerDot,
                    day.isToday && { backgroundColor: COLORS.accent },
                  ]}
                />
              )}
            </View>
            <Text
              style={[
                styles.dayLabel,
                day.isToday && styles.dayLabelToday,
                day.isActive && styles.dayLabelActive,
              ]}
            >
              {day.shortLabel}
            </Text>
          </View>
        ))}
      </View>

      {variant === 'detailed' ? (
        <View style={styles.statsStrip}>
          <View style={styles.statChip}>
            <Text style={styles.statChipVal}>{streaks.activeDaysLast7}/7</Text>
            <Text style={styles.statChipLbl}>Активни дни</Text>
          </View>
          <View style={styles.statChip}>
            <Text style={[styles.statChipVal, { color: COLORS.accent }]}>
              {streaks.workoutsLast7}
            </Text>
            <Text style={styles.statChipLbl}>Тренировки</Text>
          </View>
          <View style={styles.statChip}>
            <Text style={[styles.statChipVal, { color: COLORS.water }]}>
              {streaks.waterGoalDaysLast7}/7
            </Text>
            <Text style={styles.statChipLbl}>Цел вода</Text>
          </View>
          <View style={styles.statChip}>
            <Text style={[styles.statChipVal, { color: COLORS.steps }]}>
              {streaks.stepGoalDaysLast7}/7
            </Text>
            <Text style={styles.statChipLbl}>Цел крачки</Text>
          </View>
        </View>
      ) : null}
    </View>
  );

  if (variant === 'compact') {
    return (
      <Pressable
        onPress={() => router.push('/(tabs)/progress')}
        style={({ pressed }) => pressed && styles.pressed}
        accessibilityLabel="Виж сериите за постоянство в Прогрес"
      >
        {body}
      </Pressable>
    );
  }

  return body;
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
  cardActiveBorder: {
    borderColor: COLORS.accentBorder,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  flameBox: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flameBoxDone: {
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  flameBoxPending: {
    backgroundColor: COLORS.caloriesMuted,
    borderWidth: 1,
    borderColor: 'rgba(251, 146, 60, 0.35)',
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  streakTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '900',
  },
  recordBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.carbsMuted,
  },
  recordText: {
    color: COLORS.carbs,
    fontSize: 10.5,
    fontWeight: '800',
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
    paddingTop: 2,
  },
  dayCol: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  circle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  circleTodayPending: {
    borderColor: COLORS.accent,
    borderWidth: 1.5,
  },
  innerDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.borderStrong,
  },
  dayLabel: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
  },
  dayLabelActive: {
    color: COLORS.text,
  },
  dayLabelToday: {
    color: COLORS.accent,
    fontWeight: '800',
  },
  statsStrip: {
    flexDirection: 'row',
    gap: 6,
    paddingTop: SPACING.xs,
  },
  statChip: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  statChipVal: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '900',
  },
  statChipLbl: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.86,
  },
});
