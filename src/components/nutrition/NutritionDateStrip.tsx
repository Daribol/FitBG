import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS, RADIUS, SPACING } from '../../theme/colors';
import type { FoodLog } from '../../types/fitness';
import {
  buildCalendarWindowDays,
  formatSelectedDateHeaderBg,
} from '../../utils/nutritionCalendar';
import type { CalorieDayStatus } from '../../utils/nutritionStats';

interface NutritionDateStripProps {
  foodLogs: FoodLog[];
  todayKey: string;
  selectedOffset: number;
  calorieGoal: number;
  onSelectOffset: (offset: number) => void;
}

function getDotColor(status: CalorieDayStatus, isSelected: boolean): string {
  if (status === 'target') {
    return isSelected ? COLORS.accentText : COLORS.accent;
  }
  if (status === 'under') {
    return isSelected ? COLORS.accentText : COLORS.calories;
  }
  if (status === 'over') {
    return isSelected ? COLORS.danger : COLORS.danger;
  }
  return 'transparent';
}

export function NutritionDateStrip({
  foodLogs,
  todayKey,
  selectedOffset,
  calorieGoal,
  onSelectOffset,
}: NutritionDateStripProps) {
  const headerInfo = useMemo(
    () => formatSelectedDateHeaderBg(selectedOffset, todayKey),
    [selectedOffset, todayKey]
  );

  const days = useMemo(
    () =>
      buildCalendarWindowDays(
        foodLogs,
        todayKey,
        selectedOffset,
        calorieGoal
      ),
    [foodLogs, todayKey, selectedOffset, calorieGoal]
  );

  const canStepForward = selectedOffset < 0;

  return (
    <View style={styles.card}>
      {/* Top Day Switcher Row */}
      <View style={styles.topRow}>
        <Pressable
          onPress={() => onSelectOffset(selectedOffset - 1)}
          hitSlop={8}
          style={({ pressed }) => [
            styles.arrowBtn,
            pressed && styles.btnPressed,
          ]}
          accessibilityLabel="Предишен ден"
        >
          <Ionicons name="chevron-back" size={18} color={COLORS.text} />
        </Pressable>

        <View style={styles.centerTitleCol}>
          <View style={styles.primaryRow}>
            <Ionicons
              name="calendar-outline"
              size={15}
              color={selectedOffset === 0 ? COLORS.accent : COLORS.calories}
            />
            <Text style={styles.primaryText}>{headerInfo.primary}</Text>
          </View>
          <Text style={styles.secondaryText}>{headerInfo.secondary}</Text>
        </View>

        <View style={styles.rightActions}>
          {selectedOffset !== 0 ? (
            <Pressable
              onPress={() => onSelectOffset(0)}
              style={({ pressed }) => [
                styles.todayPill,
                pressed && styles.btnPressed,
              ]}
              accessibilityLabel="Върни към днес"
            >
              <Text style={styles.todayPillText}>Днес</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => {
              if (canStepForward) {
                onSelectOffset(Math.min(0, selectedOffset + 1));
              }
            }}
            disabled={!canStepForward}
            hitSlop={8}
            style={({ pressed }) => [
              styles.arrowBtn,
              !canStepForward && styles.btnDisabled,
              pressed && styles.btnPressed,
            ]}
            accessibilityLabel="Следващ ден"
          >
            <Ionicons name="chevron-forward" size={18} color={COLORS.text} />
          </Pressable>
        </View>
      </View>

      {/* 7-Day Interactive Strip */}
      <View style={styles.daysRow}>
        {days.map((day) => {
          const dotColor = getDotColor(day.dotStatus, day.isSelected);
          return (
            <Pressable
              key={day.dateKey}
              onPress={() => onSelectOffset(day.offset)}
              style={[
                styles.dayCell,
                day.isToday && !day.isSelected && styles.dayCellToday,
                day.isSelected && styles.dayCellSelected,
              ]}
              accessibilityLabel={`${day.weekdayShort} ${day.dayNumber}`}
            >
              <Text
                style={[
                  styles.weekdayText,
                  day.isSelected && styles.weekdayTextSelected,
                ]}
              >
                {day.weekdayShort}
              </Text>
              <Text
                style={[
                  styles.dayNumText,
                  day.isToday && !day.isSelected && styles.dayNumTextToday,
                  day.isSelected && styles.dayNumTextSelected,
                ]}
              >
                {day.dayNumber}
              </Text>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: dotColor,
                    borderWidth: day.hasLogs ? 0 : 1,
                    borderColor: day.isSelected
                      ? 'rgba(9,11,14,0.3)'
                      : COLORS.border,
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    gap: SPACING.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  arrowBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerTitleCol: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
  },
  primaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  primaryText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  todayPill: {
    height: 36,
    paddingHorizontal: 11,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayPillText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
  },
  daysRow: {
    flexDirection: 'row',
    gap: 5,
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 3,
  },
  dayCellToday: {
    borderColor: COLORS.accentBorder,
  },
  dayCellSelected: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  weekdayText: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
  },
  weekdayTextSelected: {
    color: COLORS.accentText,
    fontWeight: '800',
  },
  dayNumText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  dayNumTextToday: {
    color: COLORS.accent,
  },
  dayNumTextSelected: {
    color: COLORS.accentText,
    fontWeight: '900',
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 1,
  },
  btnPressed: {
    opacity: 0.85,
  },
  btnDisabled: {
    opacity: 0.3,
  },
});
