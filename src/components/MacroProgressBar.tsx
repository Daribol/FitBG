import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { COLORS, RADIUS } from '../theme/colors';

interface MacroProgressBarProps {
  label: string;
  currentG: number;
  goalG: number;
  color: string;
}

export function MacroProgressBar({
  label,
  currentG,
  goalG,
  color,
}: MacroProgressBarProps) {
  const pct = goalG > 0 ? Math.min(100, Math.round((currentG / goalG) * 100)) : 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.values}>
          <Text style={styles.current}>{Math.round(currentG)} г</Text>
          <Text style={styles.goal}> / {Math.round(goalG)} г</Text>
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  values: {
    fontSize: 13,
  },
  current: {
    color: COLORS.text,
    fontWeight: '700',
  },
  goal: {
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  track: {
    height: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADIUS.pill,
  },
});
