import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Rect } from 'react-native-svg';

import { MUSCLE_KEY_LABELS_BG } from '../data/exercises';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type { Exercise, MuscleKey } from '../types/fitness';

const PRIMARY_COLOR = '#FF6B5B'; // coral
const SECONDARY_COLOR = 'rgba(255, 107, 91, 0.38)'; // soft coral tint
const BODY_COLOR = '#222A36';
const BODY_STROKE = '#334155';

interface MuscleShape {
  key: MuscleKey;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotate?: number;
}

// Coordinates in a 100 x 200 viewBox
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

function BodySilhouette({
  muscles,
  primaryKey,
  secondaryKeys,
  width,
}: {
  muscles: MuscleShape[];
  primaryKey: MuscleKey;
  secondaryKeys: MuscleKey[];
  width: number;
}) {
  return (
    <Svg width={width} height={width * 2} viewBox="0 0 100 200">
      {/* Base body */}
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
      {/* Muscles */}
      {muscles.map((m, i) => {
        const isPrimary = m.key === primaryKey;
        const isSecondary = !isPrimary && secondaryKeys.includes(m.key);
        const fill = isPrimary
          ? PRIMARY_COLOR
          : isSecondary
            ? SECONDARY_COLOR
            : 'rgba(148, 163, 184, 0.10)';
        return (
          <Ellipse
            key={`${m.key}-${i}`}
            cx={m.cx}
            cy={m.cy}
            rx={m.rx}
            ry={m.ry}
            rotation={m.rotate ?? 0}
            origin={`${m.cx}, ${m.cy}`}
            fill={fill}
            stroke={isPrimary ? PRIMARY_COLOR : 'transparent'}
            strokeWidth={isPrimary ? 1 : 0}
          />
        );
      })}
    </Svg>
  );
}

interface MuscleAnatomyCardProps {
  exercise: Exercise;
  showTips?: boolean;
}

export function MuscleAnatomyCard({
  exercise,
  showTips = true,
}: MuscleAnatomyCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.bodies}>
        <View style={styles.bodyCol}>
          <BodySilhouette
            muscles={FRONT_MUSCLES}
            primaryKey={exercise.primaryMuscleKey}
            secondaryKeys={exercise.secondaryMuscleKeys}
            width={96}
          />
          <Text style={styles.viewLabel}>Отпред</Text>
        </View>
        <View style={styles.bodyCol}>
          <BodySilhouette
            muscles={BACK_MUSCLES}
            primaryKey={exercise.primaryMuscleKey}
            secondaryKeys={exercise.secondaryMuscleKeys}
            width={96}
          />
          <Text style={styles.viewLabel}>Отзад</Text>
        </View>
      </View>

      <View style={styles.legend}>
        <View style={styles.legendRow}>
          <View style={[styles.dot, { backgroundColor: PRIMARY_COLOR }]} />
          <Text style={styles.legendTitle}>Основен: </Text>
          <Text style={styles.legendValue}>
            {MUSCLE_KEY_LABELS_BG[exercise.primaryMuscleKey]}
          </Text>
        </View>
        {exercise.secondaryMuscleKeys.length > 0 ? (
          <View style={styles.legendRow}>
            <View style={[styles.dot, { backgroundColor: SECONDARY_COLOR }]} />
            <Text style={styles.legendTitle}>Вторични: </Text>
            <Text style={styles.legendValue}>
              {exercise.secondaryMuscleKeys
                .map((k) => MUSCLE_KEY_LABELS_BG[k])
                .join(', ')}
            </Text>
          </View>
        ) : null}
      </View>

      {showTips && exercise.instructions.length > 0 ? (
        <View style={styles.tips}>
          <Text style={styles.tipsTitle}>Техника на изпълнение</Text>
          {exercise.instructions.map((line, i) => (
            <View key={i} style={styles.tipRow}>
              <View style={styles.tipNum}>
                <Text style={styles.tipNumText}>{i + 1}</Text>
              </View>
              <Text style={styles.tipText}>{line}</Text>
            </View>
          ))}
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
  bodies: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  bodyCol: {
    alignItems: 'center',
    gap: 4,
  },
  viewLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  legend: {
    gap: 6,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  legendTitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  legendValue: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  tips: {
    gap: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.md,
  },
  tipsTitle: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  tipRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'flex-start',
  },
  tipNum: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  tipNumText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '800',
  },
  tipText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
});
