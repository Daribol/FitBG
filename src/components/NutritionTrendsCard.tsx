import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';

import { useTodayDate } from '../hooks/useTodayDate';
import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import {
  buildLast7DaysNutrition,
  type CalorieDayStatus,
  computeNutritionBarGeometry,
  type NutritionChartMetric,
  type ProteinDayStatus,
  summarizeSevenDayNutrition,
} from '../utils/nutritionStats';

const CHART_HEIGHT = 188;

function getCalorieBarColor(status: CalorieDayStatus): string {
  switch (status) {
    case 'target':
      return COLORS.accent;
    case 'under':
      return COLORS.calories;
    case 'over':
      return COLORS.danger;
    default:
      return COLORS.border;
  }
}

function getProteinBarColor(status: ProteinDayStatus): string {
  switch (status) {
    case 'achieved':
      return COLORS.accent;
    case 'under':
      return COLORS.protein;
    default:
      return COLORS.border;
  }
}

export function NutritionTrendsCard() {
  const profile = useFitnessStore((s) => s.profile);
  const foodLogs = useFitnessStore((s) => s.foodLogs);
  const { todayKey } = useTodayDate();

  const [metric, setMetric] = useState<NutritionChartMetric>('calories');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [chartWidth, setChartWidth] = useState<number>(300);

  const calorieGoal = profile.dailyCalorieGoal;
  const proteinGoalG = profile.proteinGoalG;

  const days = useMemo(
    () =>
      buildLast7DaysNutrition(
        foodLogs,
        todayKey,
        calorieGoal,
        proteinGoalG
      ),
    [foodLogs, todayKey, calorieGoal, proteinGoalG]
  );

  const summary = useMemo(
    () => summarizeSevenDayNutrition(days, calorieGoal),
    [days, calorieGoal]
  );

  const activeGoal = metric === 'calories' ? calorieGoal : proteinGoalG;

  const geometry = useMemo(
    () =>
      computeNutritionBarGeometry(
        days,
        metric,
        activeGoal,
        chartWidth,
        CHART_HEIGHT
      ),
    [days, metric, activeGoal, chartWidth]
  );

  const activeDay = useMemo(() => {
    if (days.length === 0) return null;
    if (selectedDate) {
      const found = days.find((d) => d.date === selectedDate);
      if (found) return found;
    }
    // Default to today if it has logs, otherwise the latest logged day, otherwise today
    const todayEntry = days[days.length - 1];
    if (todayEntry.hasLogs) return todayEntry;
    for (let i = days.length - 2; i >= 0; i -= 1) {
      if (days[i].hasLogs) return days[i];
    }
    return todayEntry;
  }, [days, selectedDate]);

  const goalLineColor = metric === 'calories' ? COLORS.accent : COLORS.protein;

  const renderSelectedDelta = () => {
    if (!activeDay || !activeDay.hasLogs) return null;
    if (metric === 'calories') {
      const diff = activeDay.calorieDelta;
      const sign = diff > 0 ? '+' : '';
      const deltaColor =
        activeDay.calorieStatus === 'target'
          ? COLORS.accent
          : activeDay.calorieStatus === 'over'
            ? COLORS.danger
            : COLORS.textSecondary;
      return (
        <Text style={[styles.calloutDelta, { color: deltaColor }]}>
          {diff === 0 ? 'точно в целта' : `${sign}${diff} kcal спрямо целта`}
        </Text>
      );
    }

    const diff = activeDay.proteinDelta;
    const sign = diff > 0 ? '+' : '';
    const deltaColor =
      activeDay.proteinStatus === 'achieved'
        ? COLORS.accent
        : COLORS.textSecondary;
    return (
      <Text style={[styles.calloutDelta, { color: deltaColor }]}>
        {diff === 0 ? 'точно в целта' : `${sign}${diff} г спрямо целта`}
      </Text>
    );
  };

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons
            name="flame"
            size={19}
            color={metric === 'calories' ? COLORS.calories : COLORS.protein}
          />
          <Text style={styles.cardTitle}>Калории и протеин (7 дни)</Text>
        </View>
        <Pressable
          onPress={() => router.push('/(tabs)/nutrition')}
          hitSlop={8}
        >
          <Text style={styles.cardLink}>Дневник</Text>
        </Pressable>
      </View>

      {/* Metric Toggle */}
      <View style={styles.toggleWrap}>
        <Pressable
          onPress={() => setMetric('calories')}
          style={[
            styles.togglePill,
            metric === 'calories' && styles.togglePillActive,
          ]}
        >
          <View
            style={[styles.toggleDot, { backgroundColor: COLORS.calories }]}
          />
          <Text
            style={[
              styles.toggleText,
              metric === 'calories' && styles.toggleTextActiveCal,
            ]}
          >
            Калории (kcal)
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setMetric('protein')}
          style={[
            styles.togglePill,
            metric === 'protein' && styles.togglePillActive,
          ]}
        >
          <View
            style={[styles.toggleDot, { backgroundColor: COLORS.protein }]}
          />
          <Text
            style={[
              styles.toggleText,
              metric === 'protein' && styles.toggleTextActiveProt,
            ]}
          >
            Протеин (г)
          </Text>
        </Pressable>
      </View>

      {/* 3-Box KPI Summary */}
      {metric === 'calories' ? (
        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Ср. дневно</Text>
            <Text style={styles.kpiValue}>
              {summary.loggedDays > 0 ? `${summary.avgCalories}` : '—'}
              {summary.loggedDays > 0 ? (
                <Text style={styles.kpiUnit}> kcal</Text>
              ) : null}
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Дневна цел</Text>
            <Text style={[styles.kpiValue, { color: COLORS.calories }]}>
              {calorieGoal}
              <Text style={styles.kpiUnit}> kcal</Text>
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>В целта</Text>
            <Text
              style={[
                styles.kpiValue,
                summary.calorieTargetDays > 0 && { color: COLORS.accent },
              ]}
            >
              {summary.calorieTargetDays}/7
              <Text style={styles.kpiUnit}> дни</Text>
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Ср. протеин</Text>
            <Text style={styles.kpiValue}>
              {summary.loggedDays > 0 ? `${summary.avgProteinG}` : '—'}
              {summary.loggedDays > 0 ? (
                <Text style={styles.kpiUnit}> г</Text>
              ) : null}
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Дневна цел</Text>
            <Text style={[styles.kpiValue, { color: COLORS.protein }]}>
              {proteinGoalG}
              <Text style={styles.kpiUnit}> г</Text>
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Постигната</Text>
            <Text
              style={[
                styles.kpiValue,
                summary.proteinGoalDays > 0 && { color: COLORS.accent },
              ]}
            >
              {summary.proteinGoalDays}/7
              <Text style={styles.kpiUnit}> дни</Text>
            </Text>
          </View>
        </View>
      )}

      {/* Chart Area or Empty State */}
      <View
        style={styles.chartContainer}
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 80 && w !== chartWidth) setChartWidth(w);
        }}
      >
        {summary.loggedDays === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons
              name="restaurant-outline"
              size={28}
              color={COLORS.textMuted}
            />
            <Text style={styles.emptyTitle}>
              Няма записани хранения за последните 7 дни
            </Text>
            <Text style={styles.emptySub}>
              Дневна цел: {calorieGoal} kcal и {proteinGoalG} г белтъчини.
              Запиши хранене, за да следиш седмичния баланс.
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/nutrition')}
              style={styles.emptyCtaBtn}
            >
              <Text style={styles.emptyCtaText}>+ Към дневника за хранене</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* Interactive Selected Day Callout */}
            {activeDay ? (
              <View style={styles.calloutBox}>
                <View style={styles.calloutTopRow}>
                  <Text style={styles.calloutDate}>
                    {activeDay.dateLabelBg}
                  </Text>
                  {activeDay.hasLogs ? (
                    <Text style={styles.calloutPrimary}>
                      {metric === 'calories'
                        ? `${activeDay.calories} kcal`
                        : `${activeDay.proteinG} г протеин`}
                    </Text>
                  ) : (
                    <Text style={styles.calloutEmptyText}>Няма записи</Text>
                  )}
                </View>

                {activeDay.hasLogs ? (
                  <View style={styles.calloutBottomRow}>
                    <View style={styles.macroMiniRow}>
                      <Text style={styles.macroMiniItem}>
                        <Text style={{ color: COLORS.calories }}>
                          {activeDay.calories}
                        </Text>{' '}
                        kcal
                      </Text>
                      <Text style={styles.macroMiniDot}>·</Text>
                      <Text style={styles.macroMiniItem}>
                        Б{' '}
                        <Text style={{ color: COLORS.protein }}>
                          {activeDay.proteinG}г
                        </Text>
                      </Text>
                      <Text style={styles.macroMiniDot}>·</Text>
                      <Text style={styles.macroMiniItem}>
                        В{' '}
                        <Text style={{ color: COLORS.carbs }}>
                          {activeDay.carbsG}г
                        </Text>
                      </Text>
                      <Text style={styles.macroMiniDot}>·</Text>
                      <Text style={styles.macroMiniItem}>
                        М{' '}
                        <Text style={{ color: COLORS.fats }}>
                          {activeDay.fatsG}г
                        </Text>
                      </Text>
                    </View>
                    {renderSelectedDelta()}
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* SVG Bar Chart with Dashed Goal Line */}
            <Svg width={chartWidth} height={CHART_HEIGHT}>
              {/* Horizontal Gridlines & Y Labels */}
              {geometry.yTicks.map((tick, idx) => {
                const isGoal = Boolean(tick.isGoal);
                return (
                  <React.Fragment key={`ytick-${idx}`}>
                    <Line
                      x1={geometry.plotLeft}
                      y1={tick.y}
                      x2={geometry.plotRight}
                      y2={tick.y}
                      stroke={isGoal ? goalLineColor : COLORS.border}
                      strokeWidth={isGoal ? 1.5 : 1}
                      strokeDasharray={isGoal ? '5,4' : '3,4'}
                      strokeOpacity={isGoal ? 0.85 : 0.7}
                    />
                    <SvgText
                      x={2}
                      y={tick.y + 3.5}
                      fill={isGoal ? goalLineColor : COLORS.textMuted}
                      fontSize={10}
                      fontWeight={isGoal ? '800' : '600'}
                    >
                      {metric === 'protein' && tick.value > 0
                        ? `${tick.value}г`
                        : `${tick.value}`}
                    </SvgText>
                  </React.Fragment>
                );
              })}

              {/* Columns & Bars */}
              {geometry.bars.map((bar) => {
                const isSelected = activeDay?.date === bar.date;
                const fill =
                  metric === 'calories'
                    ? getCalorieBarColor(bar.calorieStatus)
                    : getProteinBarColor(bar.proteinStatus);

                return (
                  <React.Fragment key={bar.date}>
                    {/* Selected Slot Highlight */}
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

                    {/* Bar Fill */}
                    <Rect
                      x={bar.x}
                      y={bar.y}
                      width={bar.width}
                      height={bar.height}
                      rx={6}
                      ry={6}
                      fill={fill}
                      fillOpacity={
                        bar.value === 0 ? 0.55 : isSelected ? 1 : 0.86
                      }
                    />

                    {/* Value Label Above Bar */}
                    {bar.value > 0 ? (
                      <SvgText
                        x={bar.centerX}
                        y={Math.max(12, bar.y - 5)}
                        fill={isSelected ? COLORS.text : COLORS.textSecondary}
                        fontSize={9.5}
                        fontWeight={isSelected ? '800' : '700'}
                        textAnchor="middle"
                      >
                        {metric === 'protein' ? `${bar.value}г` : `${bar.value}`}
                      </SvgText>
                    ) : null}

                    {/* X-Axis Day Label */}
                    <SvgText
                      x={bar.centerX}
                      y={CHART_HEIGHT - 6}
                      fill={isSelected ? COLORS.accent : COLORS.textSecondary}
                      fontSize={10.5}
                      fontWeight={isSelected ? '800' : '700'}
                      textAnchor="middle"
                    >
                      {bar.shortDayLabel}
                    </SvgText>

                    {/* Full-Column Touch Target */}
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

            {/* Legend */}
            {metric === 'calories' ? (
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: COLORS.accent },
                    ]}
                  />
                  <Text style={styles.legendText}>В целта (85–108%)</Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: COLORS.calories },
                    ]}
                  />
                  <Text style={styles.legendText}>Под целта</Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: COLORS.danger },
                    ]}
                  />
                  <Text style={styles.legendText}>Над целта</Text>
                </View>
              </View>
            ) : (
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: COLORS.accent },
                    ]}
                  />
                  <Text style={styles.legendText}>
                    Постигната цел (≥{proteinGoalG} г)
                  </Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: COLORS.protein },
                    ]}
                  />
                  <Text style={styles.legendText}>Под целта</Text>
                </View>
              </View>
            )}

            {/* 7-Day Macro Split Bar */}
            <View style={styles.macroSplitSection}>
              <View style={styles.macroSplitHeader}>
                <Text style={styles.macroSplitTitle}>
                  СРЕДНО МАКРО РАЗПРЕДЕЛЕНИЕ ({summary.loggedDays}{' '}
                  {summary.loggedDays === 1 ? 'записан ден' : 'записани дни'})
                </Text>
              </View>
              <View style={styles.macroStackedBar}>
                {summary.macroSharePct.protein > 0 ? (
                  <View
                    style={{
                      flex: summary.macroSharePct.protein,
                      backgroundColor: COLORS.protein,
                    }}
                  />
                ) : null}
                {summary.macroSharePct.carbs > 0 ? (
                  <View
                    style={{
                      flex: summary.macroSharePct.carbs,
                      backgroundColor: COLORS.carbs,
                    }}
                  />
                ) : null}
                {summary.macroSharePct.fats > 0 ? (
                  <View
                    style={{
                      flex: summary.macroSharePct.fats,
                      backgroundColor: COLORS.fats,
                    }}
                  />
                ) : null}
              </View>
              <View style={styles.macroSplitLegend}>
                <Text style={styles.macroSplitLabel}>
                  <Text style={{ color: COLORS.protein, fontWeight: '800' }}>
                    Б {summary.macroSharePct.protein}%
                  </Text>{' '}
                  ({summary.avgProteinG}г)
                </Text>
                <Text style={styles.macroSplitLabel}>
                  <Text style={{ color: COLORS.carbs, fontWeight: '800' }}>
                    В {summary.macroSharePct.carbs}%
                  </Text>{' '}
                  ({summary.avgCarbsG}г)
                </Text>
                <Text style={styles.macroSplitLabel}>
                  <Text style={{ color: COLORS.fats, fontWeight: '800' }}>
                    М {summary.macroSharePct.fats}%
                  </Text>{' '}
                  ({summary.avgFatsG}г)
                </Text>
              </View>
            </View>
          </>
        )}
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
  cardLink: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  toggleWrap: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: 3,
  },
  togglePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
  },
  togglePillActive: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  toggleDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  toggleText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  toggleTextActiveCal: {
    color: COLORS.text,
    fontWeight: '800',
  },
  toggleTextActiveProt: {
    color: COLORS.text,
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
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
    gap: 4,
  },
  calloutTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  calloutDate: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  calloutPrimary: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '900',
  },
  calloutEmptyText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  calloutBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  macroMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  macroMiniItem: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  macroMiniDot: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  calloutDelta: {
    fontSize: 11.5,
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
  macroSplitSection: {
    marginTop: 4,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 7,
  },
  macroSplitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  macroSplitTitle: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  macroStackedBar: {
    flexDirection: 'row',
    height: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
    gap: 2,
  },
  macroSplitLegend: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  macroSplitLabel: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  emptyBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 2,
  },
  emptySub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  emptyCtaBtn: {
    marginTop: SPACING.sm,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  emptyCtaText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
  },
});
