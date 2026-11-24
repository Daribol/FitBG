import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import { formatDateKeyShortBg } from '../utils/nutritionCalculator';
import {
  formatKg,
  getSessionSetCount,
  getSessionVolume,
  sortSessionsNewestFirst,
} from '../utils/workoutStats';

export function WorkoutHistory() {
  const sessions = useFitnessStore((s) => s.workoutSessions);
  const sorted = useMemo(() => sortSessionsNewestFirst(sessions), [sessions]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (sorted.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Ionicons name="time-outline" size={32} color={COLORS.textMuted} />
        <Text style={styles.emptyText}>Още няма завършени тренировки.</Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {sorted.map((session) => {
        const open = expandedId === session.id;
        const volume = Math.round(getSessionVolume(session));
        return (
          <Pressable
            key={session.id}
            onPress={() => setExpandedId(open ? null : session.id)}
            style={styles.card}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.date}>{formatDateKeyShortBg(session.date)}</Text>
              <Ionicons
                name={open ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={COLORS.textMuted}
              />
            </View>
            <Text style={styles.title}>{session.title}</Text>
            <View style={styles.statsRow}>
              <Stat icon="time-outline" text={`${session.durationMin ?? '—'} мин`} />
              <Stat icon="barbell-outline" text={`${volume.toLocaleString('bg-BG')} кг`} />
              <Stat icon="layers-outline" text={`${getSessionSetCount(session)} серии`} />
            </View>

            {open ? (
              <View style={styles.details}>
                {session.exercises.map((entry) => (
                  <View key={entry.id} style={styles.exBlock}>
                    <Text style={styles.exName}>{entry.exerciseName}</Text>
                    {entry.sets.map((s, i) => (
                      <View key={s.id} style={styles.setRow}>
                        <Text style={styles.setNum}>{i + 1}</Text>
                        <Text style={styles.setVal}>
                          {formatKg(s.weightKg)} кг × {s.reps} повт.
                        </Text>
                        {!s.completed ? (
                          <Text style={styles.skipped}>пропусната</Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function Stat({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={14} color={COLORS.textSecondary} />
      <Text style={styles.statText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACING.md },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { color: COLORS.accent, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  title: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  statsRow: { flexDirection: 'row', gap: SPACING.lg, flexWrap: 'wrap' },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  details: {
    gap: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.md,
  },
  exBlock: { gap: 4 },
  exName: { color: COLORS.text, fontSize: 14, fontWeight: '700', marginBottom: 2 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  setNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceElevated,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 22,
    overflow: 'hidden',
  },
  setVal: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  skipped: { color: COLORS.textMuted, fontSize: 11 },
  emptyBox: { alignItems: 'center', gap: SPACING.sm, padding: SPACING.xxxl },
  emptyText: { color: COLORS.textSecondary, fontSize: 14 },
});
