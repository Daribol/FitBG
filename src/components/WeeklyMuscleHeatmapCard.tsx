import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Rect } from 'react-native-svg';

import { MUSCLE_KEY_LABELS_BG } from '../data/exercises';
import { useTodayDate } from '../hooks/useTodayDate';
import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type { MuscleKey } from '../types/fitness';
import {
  computeMuscleHeatmapReport,
  formatDaysSinceTrainedBg,
  type HeatmapRangeMode,
  type MuscleWorkloadStats,
} from '../utils/muscleHeatmap';
import { formatDateKeyShortBg } from '../utils/nutritionCalculator';

const BODY_COLOR = '#1E2532';
const BODY_STROKE = '#2E3A4D';

interface MuscleShape {
  key: MuscleKey;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotate?: number;
}

// 100 x 200 viewBox coordinates matching MuscleAnatomyCard
const FRONT_MUSCLES: MuscleShape[] = [
  { key: 'shoulders', cx: 29, cy: 44, rx: 7, ry: 7 },
  { key: 'shoulders', cx: 71, cy: 44, rx: 7, ry: 7 },
  { key: 'chest', cx: 41, cy: 52, rx: 9, ry: 7 },
  { key: 'chest', cx: 59, cy: 52, rx: 9, ry: 7 },
  { key: 'biceps', cx: 22, cy: 64, rx: 4.5, ry: 9 },
  { key: 'biceps', cx: 78, cy: 64, rx: 4.5, ry: 9 },
  { key: 'forearms', cx: 19, cy: 86, rx: 4, ry: 11 },
  { key: 'forearms', cx: 81, cy: 86, rx: 4, ry: 11 },
  { key: 'abs', cx: 50, cy: 76, rx: 8, ry: 15 },
  { key: 'quads', cx: 40, cy: 128, rx: 8.5, ry: 21 },
  { key: 'quads', cx: 60, cy: 128, rx: 8.5, ry: 21 },
  { key: 'calves', cx: 40, cy: 174, rx: 5.5, ry: 14 },
  { key: 'calves', cx: 60, cy: 174, rx: 5.5, ry: 14 },
];

const BACK_MUSCLES: MuscleShape[] = [
  { key: 'upper_back', cx: 50, cy: 44, rx: 11, ry: 8 },
  { key: 'shoulders', cx: 29, cy: 44, rx: 7, ry: 7 },
  { key: 'shoulders', cx: 71, cy: 44, rx: 7, ry: 7 },
  { key: 'lats', cx: 39, cy: 66, rx: 8, ry: 13, rotate: 12 },
  { key: 'lats', cx: 61, cy: 66, rx: 8, ry: 13, rotate: -12 },
  { key: 'triceps', cx: 22, cy: 64, rx: 4.5, ry: 9 },
  { key: 'triceps', cx: 78, cy: 64, rx: 4.5, ry: 9 },
  { key: 'forearms', cx: 19, cy: 86, rx: 4, ry: 11 },
  { key: 'forearms', cx: 81, cy: 86, rx: 4, ry: 11 },
  { key: 'lower_back', cx: 50, cy: 88, rx: 8, ry: 8 },
  { key: 'glutes', cx: 42, cy: 108, rx: 9, ry: 9 },
  { key: 'glutes', cx: 58, cy: 108, rx: 9, ry: 9 },
  { key: 'hamstrings', cx: 40, cy: 138, rx: 8.5, ry: 18 },
  { key: 'hamstrings', cx: 60, cy: 138, rx: 8.5, ry: 18 },
  { key: 'calves', cx: 40, cy: 174, rx: 5.5, ry: 14 },
  { key: 'calves', cx: 60, cy: 174, rx: 5.5, ry: 14 },
];

const RANGE_OPTIONS: { key: HeatmapRangeMode; label: string }[] = [
  { key: '7d', label: '7 дни' },
  { key: 'week', label: 'Тази седм.' },
  { key: '30d', label: '30 дни' },
];

function getTierBadgeColors(stats: MuscleWorkloadStats): {
  bg: string;
  border: string;
  text: string;
} {
  switch (stats.tier) {
    case 'low':
      return {
        bg: 'rgba(56, 189, 248, 0.14)',
        border: 'rgba(56, 189, 248, 0.36)',
        text: COLORS.protein,
      };
    case 'moderate':
      return {
        bg: COLORS.accentMuted,
        border: COLORS.accentBorder,
        text: COLORS.accent,
      };
    case 'optimal':
      return {
        bg: 'rgba(251, 146, 60, 0.16)',
        border: 'rgba(251, 146, 60, 0.4)',
        text: '#FB923C',
      };
    case 'high':
      return {
        bg: 'rgba(255, 90, 82, 0.16)',
        border: 'rgba(255, 90, 82, 0.42)',
        text: '#FF6B5B',
      };
    default:
      return {
        bg: COLORS.surface,
        border: COLORS.border,
        text: COLORS.textMuted,
      };
  }
}

function HeatmapSilhouette({
  muscles,
  byMuscle,
  activeKey,
  onSelectMuscle,
  width,
}: {
  muscles: MuscleShape[];
  byMuscle: Record<MuscleKey, MuscleWorkloadStats>;
  activeKey: MuscleKey;
  onSelectMuscle: (key: MuscleKey) => void;
  width: number;
}) {
  return (
    <Svg width={width} height={width * 2} viewBox="0 0 100 200">
      {/* Base body silhouette */}
      <G fill={BODY_COLOR} stroke={BODY_STROKE} strokeWidth={0.8}>
        <Circle cx={50} cy={15} r={10} />
        <Rect x={46} y={24} width={8} height={8} rx={2} />
        <Rect x={28} y={32} width={44} height={74} rx={16} />
        <Rect x={14} y={38} width={13} height={62} rx={6.5} />
        <Rect x={73} y={38} width={13} height={62} rx={6.5} />
        <Rect x={31} y={98} width={17.5} height={80} rx={8} />
        <Rect x={51.5} y={98} width={17.5} height={80} rx={8} />
        <Rect x={33} y={176} width={13} height={22} rx={5} />
        <Rect x={54} y={176} width={13} height={22} rx={5} />
      </G>

      {/* Muscle overlays */}
      {muscles.map((m, i) => {
        const stats = byMuscle[m.key];
        const isSelected = m.key === activeKey;
        const stroke = isSelected
          ? '#FFFFFF'
          : stats.tier === 'none'
            ? 'rgba(148, 163, 184, 0.24)'
            : stats.strokeColor;
        const strokeWidth = isSelected ? 1.8 : stats.tier === 'none' ? 0.5 : 0.9;

        return (
          <React.Fragment key={`${m.key}-${i}`}>
            <Ellipse
              cx={m.cx}
              cy={m.cy}
              rx={m.rx}
              ry={m.ry}
              rotation={m.rotate ?? 0}
              origin={`${m.cx}, ${m.cy}`}
              fill={stats.fillColor}
              stroke={stroke}
              strokeWidth={strokeWidth}
            />
            {/* Expanded transparent touch target for finger taps */}
            <Ellipse
              cx={m.cx}
              cy={m.cy}
              rx={m.rx + 2.5}
              ry={m.ry + 2.5}
              rotation={m.rotate ?? 0}
              origin={`${m.cx}, ${m.cy}`}
              fill="transparent"
              onPress={() => onSelectMuscle(m.key)}
            />
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

export function WeeklyMuscleHeatmapCard() {
  const workoutSessions = useFitnessStore((s) => s.workoutSessions);
  const exercises = useFitnessStore((s) => s.exercises);
  const { todayKey } = useTodayDate();

  const [range, setRange] = useState<HeatmapRangeMode>('7d');
  const [selectedKey, setSelectedKey] = useState<MuscleKey | null>(null);
  const [showAllRanked, setShowAllRanked] = useState(false);

  const report = useMemo(
    () =>
      computeMuscleHeatmapReport({
        sessions: workoutSessions,
        exercises,
        todayKey,
        range,
      }),
    [workoutSessions, exercises, todayKey, range]
  );

  const activeKey: MuscleKey =
    selectedKey ?? report.rankedMuscles[0]?.key ?? 'chest';
  const activeStats = report.byMuscle[activeKey];
  const badgeColors = getTierBadgeColors(activeStats);

  const visibleRanked = showAllRanked
    ? report.rankedMuscles
    : report.rankedMuscles.slice(0, 6);
  const peakEffectiveSets = report.rankedMuscles[0]?.effectiveSets || 1;

  const isRecovering =
    activeStats.daysSinceTrained !== null && activeStats.daysSinceTrained <= 1;

  const scaleMult = range === '30d' ? 4 : 1;

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="body" size={19} color={COLORS.accent} />
          <Text style={styles.cardTitle}>Мускулно натоварване (2D)</Text>
        </View>
        <Pressable
          onPress={() => router.push('/(tabs)/workouts')}
          hitSlop={8}
        >
          <Text style={styles.cardLink}>Тренирай</Text>
        </Pressable>
      </View>

      {/* Period Filter Pills */}
      <View style={styles.rangeRow}>
        {RANGE_OPTIONS.map((opt) => {
          const active = opt.key === range;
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

      <Text style={styles.periodMeta}>
        {formatDateKeyShortBg(report.startDate)} –{' '}
        {formatDateKeyShortBg(report.endDate)} · {report.sessionsInRange}{' '}
        {report.sessionsInRange === 1 ? 'тренировка' : 'тренировки'} ·{' '}
        {report.totalDirectSets} раб. серии
      </Text>

      {/* 2D Front & Back Body Silhouettes */}
      <View style={styles.silhouetteStage}>
        <View style={styles.bodyCol}>
          <HeatmapSilhouette
            muscles={FRONT_MUSCLES}
            byMuscle={report.byMuscle}
            activeKey={activeKey}
            onSelectMuscle={setSelectedKey}
            width={106}
          />
          <Text style={styles.viewLabel}>Отпред</Text>
        </View>
        <View style={styles.bodyCol}>
          <HeatmapSilhouette
            muscles={BACK_MUSCLES}
            byMuscle={report.byMuscle}
            activeKey={activeKey}
            onSelectMuscle={setSelectedKey}
            width={106}
          />
          <Text style={styles.viewLabel}>Отзад</Text>
        </View>
      </View>

      {/* 4-Tier Color Legend */}
      <View style={styles.legendWrap}>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendDot,
              { backgroundColor: 'rgba(56, 189, 248, 0.78)' },
            ]}
          />
          <Text style={styles.legendText}>{`<${5 * scaleMult} леко`}</Text>
        </View>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendDot,
              { backgroundColor: 'rgba(198, 255, 51, 0.88)' },
            ]}
          />
          <Text style={styles.legendText}>
            {`${5 * scaleMult}–${10 * scaleMult - 1} умерено`}
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#FB923C' }]} />
          <Text style={styles.legendText}>
            {`${10 * scaleMult}–${16 * scaleMult - 1} оптим.`}
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#FF5A52' }]} />
          <Text style={styles.legendText}>{`${16 * scaleMult}+ висок`}</Text>
        </View>
      </View>

      {/* Interactive Selected Muscle Callout */}
      <View style={styles.calloutBox}>
        <View style={styles.calloutHeader}>
          <Text style={styles.calloutTitle}>
            {MUSCLE_KEY_LABELS_BG[activeKey]}
          </Text>
          <View
            style={[
              styles.tierBadge,
              {
                backgroundColor: badgeColors.bg,
                borderColor: badgeColors.border,
              },
            ]}
          >
            <Text style={[styles.tierBadgeText, { color: badgeColors.text }]}>
              {activeStats.tierLabelBg}
            </Text>
          </View>
        </View>

        <View style={styles.calloutMetricsRow}>
          <View style={styles.calloutMetric}>
            <Text style={styles.calloutMetricLabel}>Ефективни серии</Text>
            <Text style={styles.calloutMetricValue}>
              {activeStats.effectiveSets}
            </Text>
            <Text style={styles.calloutMetricSub}>
              {activeStats.directSets} осн.
              {activeStats.secondarySets > 0
                ? ` + ${activeStats.secondarySets} втор.×0.5`
                : ' серии'}
            </Text>
          </View>

          <View style={styles.calloutDivider} />

          <View style={styles.calloutMetric}>
            <Text style={styles.calloutMetricLabel}>Директен обем</Text>
            <Text style={styles.calloutMetricValue}>
              {activeStats.directVolumeKg >= 1000
                ? `${(activeStats.directVolumeKg / 1000).toFixed(1)} т`
                : `${activeStats.directVolumeKg} кг`}
            </Text>
            <Text style={styles.calloutMetricSub}>само работни</Text>
          </View>

          <View style={styles.calloutDivider} />

          <View style={styles.calloutMetric}>
            <Text style={styles.calloutMetricLabel}>Последно</Text>
            <Text
              style={[
                styles.calloutRecoveryText,
                {
                  color:
                    activeStats.daysSinceTrained === null
                      ? COLORS.textMuted
                      : isRecovering
                        ? COLORS.warning
                        : COLORS.success,
                },
              ]}
            >
              {formatDaysSinceTrainedBg(activeStats.daysSinceTrained)}
            </Text>
          </View>
        </View>
      </View>

      {/* Ranked Muscle Breakdown or Empty State */}
      {report.rankedMuscles.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>
            Няма записани работни серии за избрания период
          </Text>
          <Text style={styles.emptySub}>
            Докосни мускул върху силуета, за да видиш кога е трениран последно,
            или започни нова тренировка.
          </Text>
          <Pressable
            onPress={() => router.push('/(tabs)/workouts')}
            style={styles.emptyCta}
          >
            <Text style={styles.emptyCtaText}>+ Започни тренировка</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.rankedSection}>
          <View style={styles.subHeaderRow}>
            <Text style={styles.subHeading}>Класация по ефективни серии</Text>
            {report.rankedMuscles.length > 6 ? (
              <Pressable
                onPress={() => setShowAllRanked((prev) => !prev)}
                hitSlop={8}
              >
                <Text style={styles.cardLink}>
                  {showAllRanked
                    ? 'Свий'
                    : `Всички (${report.rankedMuscles.length})`}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {visibleRanked.map((item) => {
            const isSelected = item.key === activeKey;
            const widthPct = Math.max(
              6,
              Math.round((item.effectiveSets / peakEffectiveSets) * 100)
            );
            const barColor =
              item.tier === 'high'
                ? '#FF5A52'
                : item.tier === 'optimal'
                  ? '#FB923C'
                  : item.tier === 'moderate'
                    ? COLORS.accent
                    : COLORS.protein;

            return (
              <Pressable
                key={item.key}
                onPress={() => setSelectedKey(item.key)}
                style={[
                  styles.muscleRow,
                  isSelected && styles.muscleRowSelected,
                ]}
              >
                <Text
                  style={[
                    styles.muscleRowName,
                    isSelected && { color: COLORS.text, fontWeight: '800' },
                  ]}
                  numberOfLines={1}
                >
                  {MUSCLE_KEY_LABELS_BG[item.key]}
                </Text>
                <View style={styles.muscleBarTrack}>
                  <View
                    style={[
                      styles.muscleBarFill,
                      { width: `${widthPct}%`, backgroundColor: barColor },
                    ]}
                  />
                </View>
                <Text style={[styles.muscleRowSets, { color: barColor }]}>
                  {item.effectiveSets}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Untrained Muscles Reminder Chips */}
      {report.sessionsInRange > 0 && report.untrainedMuscles.length > 0 ? (
        <View style={styles.untrainedSection}>
          <Text style={styles.untrainedHeading}>
            Ненатоварени през периода ({report.untrainedMuscles.length})
          </Text>
          <View style={styles.untrainedChipsWrap}>
            {report.untrainedMuscles.map((key) => {
              const isSelected = key === activeKey;
              return (
                <Pressable
                  key={key}
                  onPress={() => setSelectedKey(key)}
                  style={[
                    styles.untrainedChip,
                    isSelected && styles.untrainedChipSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.untrainedChipText,
                      isSelected && styles.untrainedChipTextSelected,
                    ]}
                  >
                    {MUSCLE_KEY_LABELS_BG[key]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <Text style={styles.hintText}>
        Докосни мускул върху 2D силуета за детайли. Загряващите серии са
        изключени; вторичните мускули се броят ×0.5.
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
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleRow: {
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
  rangeRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: 4,
  },
  rangePill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
  },
  rangePillActive: {
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  rangePillText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  rangePillTextActive: {
    color: COLORS.accent,
    fontWeight: '800',
  },
  periodMeta: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: -4,
  },
  silhouetteStage: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
  },
  bodyCol: {
    alignItems: 'center',
    gap: 6,
  },
  viewLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  legendWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  legendText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  calloutBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  calloutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  calloutTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 1,
  },
  tierBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  tierBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  calloutMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  calloutMetric: {
    flex: 1,
    gap: 2,
  },
  calloutDivider: {
    width: 1,
    height: 32,
    backgroundColor: COLORS.border,
    marginHorizontal: SPACING.sm,
  },
  calloutMetricLabel: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  calloutMetricValue: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '900',
  },
  calloutMetricSub: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    fontWeight: '600',
  },
  calloutRecoveryText: {
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 16,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: SPACING.md,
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
    textAlign: 'center',
    lineHeight: 17,
  },
  emptyCta: {
    marginTop: 6,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  emptyCtaText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
  },
  rankedSection: {
    gap: 6,
  },
  subHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subHeading: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  muscleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderRadius: RADIUS.sm,
  },
  muscleRowSelected: {
    backgroundColor: COLORS.surfaceElevated,
  },
  muscleRowName: {
    width: 114,
    color: COLORS.textSecondary,
    fontSize: 12.5,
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
  },
  muscleRowSets: {
    width: 34,
    textAlign: 'right',
    fontSize: 12.5,
    fontWeight: '800',
  },
  untrainedSection: {
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
  },
  untrainedHeading: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  untrainedChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  untrainedChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  untrainedChipSelected: {
    borderColor: COLORS.textSecondary,
    backgroundColor: 'rgba(148, 163, 184, 0.16)',
  },
  untrainedChipText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  untrainedChipTextSelected: {
    color: COLORS.text,
    fontWeight: '800',
  },
  hintText: {
    color: COLORS.textMuted,
    fontSize: 11,
    lineHeight: 15,
  },
});
