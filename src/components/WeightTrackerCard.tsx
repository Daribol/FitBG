import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { useTodayDate } from '../hooks/useTodayDate';
import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type { FitnessGoal, WeightRangeFilter } from '../types/fitness';
import {
  formatDateKeyShortBg,
  getDateKeyOffset,
} from '../utils/nutritionCalculator';
import {
  computeWeightChartGeometry,
  computeWeightSummary,
  filterWeightEntriesByRange,
  MAX_WEIGHT_KG,
  MIN_WEIGHT_KG,
  parseWeightInput,
  roundWeightKg,
  sortWeightEntries,
} from '../utils/weightStats';

const RANGE_OPTIONS: { key: WeightRangeFilter; label: string }[] = [
  { key: '7d', label: '7Д' },
  { key: '30d', label: '30Д' },
  { key: 'all', label: 'Всички' },
];

const QUICK_DAY_OFFSETS = [0, -1, -2, -3, -4, -5, -6];
const CHART_HEIGHT = 178;

function getDeltaColor(deltaKg: number, goal: FitnessGoal): string {
  if (Math.abs(deltaKg) < 0.05) return COLORS.textSecondary;
  if (goal === 'lose') return deltaKg < 0 ? COLORS.steps : COLORS.carbs;
  if (goal === 'gain') return deltaKg > 0 ? COLORS.steps : COLORS.carbs;
  return Math.abs(deltaKg) <= 1.2 ? COLORS.steps : COLORS.carbs;
}

export function WeightTrackerCard() {
  const profile = useFitnessStore((s) => s.profile);
  const weightLogs = useFitnessStore((s) => s.weightLogs);
  const logWeight = useFitnessStore((s) => s.logWeight);
  const removeWeightLog = useFitnessStore((s) => s.removeWeightLog);

  const { todayKey } = useTodayDate();

  const sortedAll = useMemo(
    () => sortWeightEntries(weightLogs ?? []),
    [weightLogs]
  );

  const [loggerOpen, setLoggerOpen] = useState<boolean>(false);
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [weightText, setWeightText] = useState<string>(() =>
    String(profile.weightKg)
  );
  const [noteText, setNoteText] = useState<string>('');
  const [range, setRange] = useState<WeightRangeFilter>('30d');
  const [selectedPointDate, setSelectedPointDate] = useState<string | null>(
    null
  );
  const [showAllHistory, setShowAllHistory] = useState<boolean>(false);
  const [chartWidth, setChartWidth] = useState<number>(300);

  const filteredEntries = useMemo(
    () => filterWeightEntriesByRange(sortedAll, range, todayKey),
    [sortedAll, range, todayKey]
  );

  const summary = useMemo(
    () => computeWeightSummary(filteredEntries),
    [filteredEntries]
  );

  const geometry = useMemo(
    () => computeWeightChartGeometry(filteredEntries, chartWidth, CHART_HEIGHT),
    [filteredEntries, chartWidth]
  );

  const activePoint = useMemo(() => {
    if (geometry.points.length === 0) return null;
    if (selectedPointDate) {
      const match = geometry.points.find((p) => p.date === selectedPointDate);
      if (match) return match;
    }
    return geometry.points[geometry.points.length - 1];
  }, [geometry.points, selectedPointDate]);

  const parsedDraftWeight = parseWeightInput(weightText);

  const openLoggerForDate = (dateKey: string) => {
    const existing = sortedAll.find((e) => e.date === dateKey);
    setSelectedDate(dateKey);
    setWeightText(
      String(existing ? existing.weightKg : profile.weightKg)
    );
    setNoteText(existing?.note ?? '');
    setLoggerOpen(true);
  };

  const stepDraftWeight = (delta: number) => {
    const base = parsedDraftWeight ?? profile.weightKg;
    const next = roundWeightKg(
      Math.min(MAX_WEIGHT_KG, Math.max(MIN_WEIGHT_KG, base + delta))
    );
    setWeightText(String(next));
  };

  const handleSaveWeight = () => {
    if (parsedDraftWeight === null) return;
    logWeight({
      date: selectedDate,
      weightKg: parsedDraftWeight,
      note: noteText.trim() || undefined,
    });
    setSelectedPointDate(selectedDate);
    setLoggerOpen(false);
  };

  const recentDesc = useMemo(() => {
    return sortedAll
      .map((entry, idx) => {
        const prev = idx > 0 ? sortedAll[idx - 1] : null;
        const stepDelta = prev
          ? Math.round((entry.weightKg - prev.weightKg) * 10) / 10
          : null;
        return { ...entry, stepDelta };
      })
      .reverse();
  }, [sortedAll]);

  const visibleHistory = showAllHistory
    ? recentDesc
    : recentDesc.slice(0, 5);

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="scale-outline" size={19} color={COLORS.accent} />
          <Text style={styles.cardTitle}>Динамика на теглото</Text>
        </View>

        <Pressable
          onPress={() => {
            if (loggerOpen) {
              setLoggerOpen(false);
            } else {
              openLoggerForDate(todayKey);
            }
          }}
          style={({ pressed }) => [
            styles.addBtn,
            loggerOpen && styles.addBtnClose,
            pressed && styles.btnPressed,
          ]}
        >
          <Ionicons
            name={loggerOpen ? 'close' : 'add'}
            size={16}
            color={loggerOpen ? COLORS.textSecondary : COLORS.accentText}
          />
          <Text
            style={[
              styles.addBtnText,
              loggerOpen && { color: COLORS.textSecondary },
            ]}
          >
            {loggerOpen ? 'Затвори' : 'Запиши'}
          </Text>
        </Pressable>
      </View>

      {/* Expandable Quick Logger */}
      {loggerOpen ? (
        <View style={styles.loggerBox}>
          <Text style={styles.loggerLabel}>ИЗБЕРИ ДЕН</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dateChipRow}
          >
            {QUICK_DAY_OFFSETS.map((offset) => {
              const dKey = getDateKeyOffset(offset, todayKey);
              const active = selectedDate === dKey;
              const shortLabel =
                offset === 0
                  ? 'Днес'
                  : offset === -1
                    ? 'Вчера'
                    : formatDateKeyShortBg(dKey);
              return (
                <Pressable
                  key={dKey}
                  onPress={() => openLoggerForDate(dKey)}
                  style={[styles.dateChip, active && styles.dateChipActive]}
                >
                  <Text
                    style={[
                      styles.dateChipText,
                      active && styles.dateChipTextActive,
                    ]}
                  >
                    {shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.loggerLabel}>ТЕГЛО В КИЛОГРАМИ</Text>
          <View style={styles.stepperRow}>
            <Pressable
              onPress={() => stepDraftWeight(-0.5)}
              style={styles.stepSmallBtn}
            >
              <Text style={styles.stepSmallText}>−0.5</Text>
            </Pressable>
            <Pressable
              onPress={() => stepDraftWeight(-0.1)}
              style={styles.stepIconBtn}
            >
              <Ionicons name="remove" size={18} color={COLORS.text} />
            </Pressable>

            <View style={styles.weightInputWrap}>
              <TextInput
                value={weightText}
                onChangeText={setWeightText}
                keyboardType="decimal-pad"
                placeholder={String(profile.weightKg)}
                placeholderTextColor={COLORS.textMuted}
                style={styles.weightInput}
                selectionColor={COLORS.accent}
                maxLength={5}
              />
              <Text style={styles.weightUnit}>кг</Text>
            </View>

            <Pressable
              onPress={() => stepDraftWeight(0.1)}
              style={styles.stepIconBtn}
            >
              <Ionicons name="add" size={18} color={COLORS.text} />
            </Pressable>
            <Pressable
              onPress={() => stepDraftWeight(0.5)}
              style={styles.stepSmallBtn}
            >
              <Text style={styles.stepSmallText}>+0.5</Text>
            </Pressable>
          </View>

          <TextInput
            value={noteText}
            onChangeText={setNoteText}
            placeholder="Бележка по избор (напр. сутрин на гладно)"
            placeholderTextColor={COLORS.textMuted}
            style={styles.noteInput}
            selectionColor={COLORS.accent}
            maxLength={50}
          />

          <Pressable
            onPress={handleSaveWeight}
            disabled={parsedDraftWeight === null}
            style={({ pressed }) => [
              styles.saveBtn,
              parsedDraftWeight === null && styles.btnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons
              name="checkmark-circle"
              size={19}
              color={COLORS.accentText}
            />
            <Text style={styles.saveBtnText}>
              Запази за{' '}
              {selectedDate === todayKey
                ? 'днес'
                : formatDateKeyShortBg(selectedDate)}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Timeframe Filter */}
      <View style={styles.rangeRow}>
        {RANGE_OPTIONS.map((opt) => {
          const active = range === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => setRange(opt.key)}
              style={[styles.rangePill, active && styles.rangePillActive]}
            >
              <Text
                style={[
                  styles.rangePillText,
                  active && styles.rangePillTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* KPI Strip */}
      {summary ? (
        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Начало</Text>
            <Text style={styles.kpiVal}>{summary.startKg} кг</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Текущо</Text>
            <Text style={[styles.kpiVal, { color: COLORS.accent }]}>
              {summary.latestKg} кг
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Промяна</Text>
            <Text
              style={[
                styles.kpiVal,
                { color: getDeltaColor(summary.deltaKg, profile.goal) },
              ]}
            >
              {summary.deltaKg > 0 ? '+' : ''}
              {summary.deltaKg} кг
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Средно</Text>
            <Text style={styles.kpiVal}>{summary.avgKg} кг</Text>
          </View>
        </View>
      ) : null}

      {/* Interactive SVG Chart or Empty State */}
      <View
        style={styles.chartContainer}
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 60 && w !== chartWidth) setChartWidth(w);
        }}
      >
        {filteredEntries.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons
              name="analytics-outline"
              size={28}
              color={COLORS.textMuted}
            />
            <Text style={styles.emptyTitle}>
              Все още няма записани измервания в този период
            </Text>
            <Text style={styles.emptySub}>
              Текущо профилно тегло: {profile.weightKg} кг. Запиши днешното си
              тегло, за да стартираш графиката на прогреса.
            </Text>
            {!loggerOpen ? (
              <Pressable
                onPress={() => openLoggerForDate(todayKey)}
                style={styles.emptyCtaBtn}
              >
                <Text style={styles.emptyCtaText}>+ Запиши първо измерване</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <>
            {activePoint ? (
              <View style={styles.calloutRow}>
                <View style={styles.calloutDot} />
                <Text style={styles.calloutText}>
                  {activePoint.date === todayKey
                    ? 'Днес'
                    : formatDateKeyShortBg(activePoint.date)}{' '}
                  ·{' '}
                  <Text style={styles.calloutWeight}>
                    {activePoint.weightKg} кг
                  </Text>
                  {activePoint.note ? ` · ${activePoint.note}` : ''}
                </Text>
              </View>
            ) : null}

            <Svg width={chartWidth} height={CHART_HEIGHT}>
              <Defs>
                <LinearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={COLORS.accent} stopOpacity="0.32" />
                  <Stop offset="100%" stopColor={COLORS.accent} stopOpacity="0.0" />
                </LinearGradient>
              </Defs>

              {/* Horizontal Gridlines & Y Labels */}
              {geometry.yTicks.map((tick, idx) => (
                <React.Fragment key={`tick-${idx}`}>
                  <Line
                    x1={42}
                    y1={tick.y}
                    x2={chartWidth - 12}
                    y2={tick.y}
                    stroke={COLORS.border}
                    strokeWidth={1}
                    strokeDasharray="4,4"
                  />
                  <SvgText
                    x={4}
                    y={tick.y + 4}
                    fill={COLORS.textMuted}
                    fontSize={10}
                    fontWeight="600"
                  >
                    {tick.value}
                  </SvgText>
                </React.Fragment>
              ))}

              {/* Area + Trend Line */}
              {geometry.areaPath ? (
                <Path d={geometry.areaPath} fill="url(#weightAreaGrad)" />
              ) : null}
              {geometry.linePath && geometry.points.length >= 2 ? (
                <Path
                  d={geometry.linePath}
                  fill="none"
                  stroke={COLORS.accent}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}

              {/* X-Axis Start & End Labels */}
              {geometry.points.length >= 1 ? (
                <SvgText
                  x={
                    geometry.points.length === 1
                      ? geometry.points[0].x
                      : 42
                  }
                  y={CHART_HEIGHT - 6}
                  fill={COLORS.textMuted}
                  fontSize={10}
                  fontWeight="600"
                  textAnchor={geometry.points.length === 1 ? 'middle' : 'start'}
                >
                  {formatDateKeyShortBg(geometry.points[0].date)}
                </SvgText>
              ) : null}
              {geometry.points.length >= 2 ? (
                <SvgText
                  x={chartWidth - 12}
                  y={CHART_HEIGHT - 6}
                  fill={COLORS.textMuted}
                  fontSize={10}
                  fontWeight="600"
                  textAnchor="end"
                >
                  {formatDateKeyShortBg(
                    geometry.points[geometry.points.length - 1].date
                  )}
                </SvgText>
              ) : null}

              {/* Data Points */}
              {geometry.points.map((pt) => {
                const isSelected = activePoint?.date === pt.date;
                return (
                  <Circle
                    key={pt.date}
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 6.5 : 4.5}
                    fill={isSelected ? COLORS.accent : COLORS.bg}
                    stroke={COLORS.accent}
                    strokeWidth={2.5}
                    onPress={() => setSelectedPointDate(pt.date)}
                  />
                );
              })}
            </Svg>

            {geometry.points.length === 1 ? (
              <Text style={styles.singlePointHint}>
                Добави поне още едно измерване в друг ден, за да се визуализира
                линията на тенденцията.
              </Text>
            ) : null}
          </>
        )}
      </View>

      {/* Recent Weigh-ins History List */}
      {recentDesc.length > 0 ? (
        <View style={styles.historySection}>
          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>
              ИСТОРИЯ ({recentDesc.length})
            </Text>
            {recentDesc.length > 5 ? (
              <Pressable onPress={() => setShowAllHistory((v) => !v)}>
                <Text style={styles.historyToggle}>
                  {showAllHistory ? 'Свий' : `Виж всички (${recentDesc.length})`}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {visibleHistory.map((item) => {
            const deltaColor =
              item.stepDelta !== null
                ? getDeltaColor(item.stepDelta, profile.goal)
                : COLORS.textMuted;
            return (
              <View key={item.date} style={styles.historyRow}>
                <Pressable
                  onPress={() => openLoggerForDate(item.date)}
                  style={({ pressed }) => [
                    styles.historyLeft,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Text style={styles.historyDate}>
                    {item.date === todayKey
                      ? 'Днес'
                      : formatDateKeyShortBg(item.date)}
                  </Text>
                  {item.note ? (
                    <Text style={styles.historyNote} numberOfLines={1}>
                      {item.note}
                    </Text>
                  ) : null}
                </Pressable>

                <View style={styles.historyRight}>
                  {item.stepDelta !== null && item.stepDelta !== 0 ? (
                    <Text style={[styles.historyDelta, { color: deltaColor }]}>
                      {item.stepDelta > 0 ? '+' : ''}
                      {item.stepDelta} кг
                    </Text>
                  ) : null}
                  <Pressable
                    onPress={() => openLoggerForDate(item.date)}
                    style={styles.historyWeightWrap}
                  >
                    <Text style={styles.historyWeight}>{item.weightKg} кг</Text>
                    <Ionicons
                      name="create-outline"
                      size={14}
                      color={COLORS.textSecondary}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => removeWeightLog(item.date)}
                    hitSlop={8}
                    style={styles.historyDelBtn}
                    accessibilityLabel={`Изтрий тегло за ${item.date}`}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={15}
                      color={COLORS.textMuted}
                    />
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accent,
  },
  addBtnClose: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addBtnText: {
    color: COLORS.accentText,
    fontSize: 12,
    fontWeight: '800',
  },
  loggerBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  loggerLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  dateChipRow: {
    gap: 6,
  },
  dateChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dateChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  dateChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  dateChipTextActive: {
    color: COLORS.accentText,
    fontWeight: '800',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepSmallBtn: {
    height: 42,
    paddingHorizontal: 9,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepSmallText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
  },
  stepIconBtn: {
    width: 38,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weightInputWrap: {
    flex: 1,
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: SPACING.sm,
  },
  weightInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    paddingVertical: 0,
  },
  weightUnit: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  noteInput: {
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
  saveBtn: {
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
  },
  saveBtnText: {
    color: COLORS.accentText,
    fontSize: 14,
    fontWeight: '800',
  },
  rangeRow: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: 3,
  },
  rangePill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  rangePillActive: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  rangePillText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  rangePillTextActive: {
    color: COLORS.accent,
    fontWeight: '800',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 6,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  kpiLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  kpiVal: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  chartContainer: {
    gap: SPACING.xs,
  },
  calloutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  calloutDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.accent,
  },
  calloutText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  calloutWeight: {
    color: COLORS.text,
    fontWeight: '800',
  },
  singlePointHint: {
    color: COLORS.textMuted,
    fontSize: 11,
    textAlign: 'center',
  },
  emptyBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  emptyCtaBtn: {
    marginTop: 6,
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
  historySection: {
    gap: 6,
    paddingTop: SPACING.xs,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  historyTitle: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  historyToggle: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    paddingVertical: 9,
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
  },
  historyLeft: {
    flex: 1,
    gap: 2,
  },
  historyDate: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  historyNote: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  historyRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  historyDelta: {
    fontSize: 11,
    fontWeight: '800',
  },
  historyWeightWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  historyWeight: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  historyDelBtn: {
    width: 26,
    height: 26,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    opacity: 0.85,
  },
  btnDisabled: {
    opacity: 0.4,
  },
});
