import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';

import { useTodayDate } from '../hooks/useTodayDate';
import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import {
  buildLast7DaysHydration,
  calculateDailyWaterGoalMl,
  computeHydrationBarGeometry,
  formatWaterLitersBg,
  summarizeSevenDayHydration,
} from '../utils/streakStats';

const CHART_HEIGHT = 184;

export function HydrationTrendsCard() {
  const profile = useFitnessStore((s) => s.profile);
  const dailyActivities = useFitnessStore((s) => s.dailyActivities);
  const addWater = useFitnessStore((s) => s.addWater);
  const { todayKey } = useTodayDate();

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [chartWidth, setChartWidth] = useState<number>(300);

  const waterGoalMl = useMemo(
    () => calculateDailyWaterGoalMl(profile.weightKg),
    [profile.weightKg]
  );

  const days = useMemo(
    () => buildLast7DaysHydration(dailyActivities, todayKey, waterGoalMl),
    [dailyActivities, todayKey, waterGoalMl]
  );

  const summary = useMemo(() => summarizeSevenDayHydration(days), [days]);

  const geometry = useMemo(
    () =>
      computeHydrationBarGeometry(days, waterGoalMl, chartWidth, CHART_HEIGHT),
    [days, waterGoalMl, chartWidth]
  );

  const activeDay = useMemo(() => {
    if (days.length === 0) return null;
    if (selectedDate) {
      const found = days.find((d) => d.date === selectedDate);
      if (found) return found;
    }
    const todayEntry = days[days.length - 1];
    if (todayEntry.waterMl > 0) return todayEntry;
    for (let i = days.length - 2; i >= 0; i -= 1) {
      if (days[i].waterMl > 0) return days[i];
    }
    return todayEntry;
  }, [days, selectedDate]);

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="water" size={18} color={COLORS.water} />
          <Text style={styles.cardTitle}>Прием на вода (7 дни)</Text>
        </View>

        <Pressable
          onPress={() => {
            addWater(250, todayKey);
            setSelectedDate(todayKey);
          }}
          style={({ pressed }) => [
            styles.quickAddBtn,
            pressed && styles.btnPressed,
          ]}
          accessibilityLabel="Добави 250 мл вода за днес"
        >
          <Ionicons name="add" size={15} color={COLORS.water} />
          <Text style={styles.quickAddText}>250 мл</Text>
        </Pressable>
      </View>

      {/* 3-Box KPI Summary */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiBox}>
          <Text style={styles.kpiLabel}>Ср. дневно</Text>
          <Text style={styles.kpiValue}>
            {summary.loggedDays > 0
              ? formatWaterLitersBg(summary.avgWaterMl)
              : '—'}
          </Text>
        </View>
        <View style={styles.kpiBox}>
          <Text style={styles.kpiLabel}>Дневна цел</Text>
          <Text style={[styles.kpiValue, { color: COLORS.water }]}>
            {formatWaterLitersBg(waterGoalMl)}
          </Text>
        </View>
        <View style={styles.kpiBox}>
          <Text style={styles.kpiLabel}>Постигната</Text>
          <Text
            style={[
              styles.kpiValue,
              summary.achievedDays > 0 && { color: COLORS.accent },
            ]}
          >
            {summary.achievedDays}/7
            <Text style={styles.kpiUnit}> дни</Text>
          </Text>
        </View>
      </View>

      {/* Interactive SVG Chart */}
      <View
        style={styles.chartContainer}
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 80 && w !== chartWidth) setChartWidth(w);
        }}
      >
        {activeDay ? (
          <View style={styles.calloutBox}>
            <Text style={styles.calloutDate}>{activeDay.dateLabelBg}</Text>
            <Text style={styles.calloutValue}>
              {activeDay.waterMl > 0
                ? `${activeDay.waterMl} мл (${activeDay.pct}% от целта)`
                : '0 мл записани'}
            </Text>
          </View>
        ) : null}

        <Svg width={chartWidth} height={CHART_HEIGHT}>
          {/* Horizontal Gridlines & Y Labels */}
          {geometry.yTicks.map((tick, idx) => {
            const isGoal = Boolean(tick.isGoal);
            return (
              <React.Fragment key={`wtick-${idx}`}>
                <Line
                  x1={geometry.plotLeft}
                  y1={tick.y}
                  x2={geometry.plotRight}
                  y2={tick.y}
                  stroke={isGoal ? COLORS.water : COLORS.border}
                  strokeWidth={isGoal ? 1.5 : 1}
                  strokeDasharray={isGoal ? '5,4' : '3,4'}
                  strokeOpacity={isGoal ? 0.9 : 0.7}
                />
                <SvgText
                  x={2}
                  y={tick.y + 3.5}
                  fill={isGoal ? COLORS.water : COLORS.textMuted}
                  fontSize={10}
                  fontWeight={isGoal ? '800' : '600'}
                >
                  {tick.label}
                </SvgText>
              </React.Fragment>
            );
          })}

          {/* Bars */}
          {geometry.bars.map((bar) => {
            const isSelected = activeDay?.date === bar.date;
            const fill =
              bar.waterMl <= 0
                ? COLORS.border
                : bar.achieved
                  ? COLORS.accent
                  : COLORS.water;

            return (
              <React.Fragment key={bar.date}>
                {isSelected ? (
                  <Rect
                    x={bar.slotX + 2}
                    y={6}
                    width={Math.max(8, bar.slotWidth - 4)}
                    height={CHART_HEIGHT - 8}
                    rx={8}
                    ry={8}
                    fill="rgba(255, 255, 255, 0.045)"
                  />
                ) : null}

                <Rect
                  x={bar.x}
                  y={bar.y}
                  width={bar.width}
                  height={bar.height}
                  rx={6}
                  ry={6}
                  fill={fill}
                  fillOpacity={
                    bar.waterMl === 0 ? 0.55 : isSelected ? 1 : 0.86
                  }
                />

                {bar.waterMl > 0 ? (
                  <SvgText
                    x={bar.centerX}
                    y={Math.max(12, bar.y - 5)}
                    fill={isSelected ? COLORS.text : COLORS.textSecondary}
                    fontSize={9.5}
                    fontWeight={isSelected ? '800' : '700'}
                    textAnchor="middle"
                  >
                    {`${(bar.waterMl / 1000).toFixed(1)}л`}
                  </SvgText>
                ) : null}

                <SvgText
                  x={bar.centerX}
                  y={CHART_HEIGHT - 6}
                  fill={isSelected ? COLORS.water : COLORS.textSecondary}
                  fontSize={10.5}
                  fontWeight={isSelected ? '800' : '700'}
                  textAnchor="middle"
                >
                  {bar.shortDayLabel}
                </SvgText>

                <Rect
                  x={bar.slotX}
                  y={0}
                  width={bar.slotWidth}
                  height={CHART_HEIGHT}
                  fill="transparent"
                  onPress={() => setSelectedDate(bar.date)}
                />
              </React.Fragment>
            );
          })}
        </Svg>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: COLORS.accent }]}
            />
            <Text style={styles.legendText}>
              Постигната цел (≥{formatWaterLitersBg(waterGoalMl)})
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: COLORS.water }]}
            />
            <Text style={styles.legendText}>Под целта</Text>
          </View>
        </View>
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
  quickAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.waterMuted,
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.35)',
  },
  quickAddText: {
    color: COLORS.water,
    fontSize: 12,
    fontWeight: '800',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.sm,
    gap: 3,
  },
  kpiLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  kpiValue: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '900',
  },
  kpiUnit: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  chartContainer: {
    width: '100%',
    gap: SPACING.sm,
  },
  calloutBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
  },
  calloutDate: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  calloutValue: {
    color: COLORS.water,
    fontSize: 12.5,
    fontWeight: '800',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    paddingTop: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  btnPressed: {
    opacity: 0.85,
  },
});
