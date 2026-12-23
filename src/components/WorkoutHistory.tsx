import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type { WorkoutSession } from '../types/fitness';
import { formatDateKeyShortBg } from '../utils/nutritionCalculator';
import {
  computeWorkingSetNumbers,
  getRpeColor,
  getSetTypeBadge,
} from '../utils/setMetadata';
import {
  formatKg,
  getSessionSetCount,
  getSessionVolume,
  sortSessionsNewestFirst,
} from '../utils/workoutStats';
import { EditWorkoutSessionModal } from './EditWorkoutSessionModal';

export function WorkoutHistory() {
  const sessions = useFitnessStore((s) => s.workoutSessions);
  const repeatWorkoutSession = useFitnessStore((s) => s.repeatWorkoutSession);
  const removeWorkoutSession = useFitnessStore((s) => s.removeWorkoutSession);

  const sorted = useMemo(() => sortSessionsNewestFirst(sessions), [sessions]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingSession, setEditingSession] = useState<WorkoutSession | null>(
    null
  );

  const handleRepeat = (session: WorkoutSession) => {
    const started = repeatWorkoutSession(session.id);
    if (!started) {
      Alert.alert(
        'Неуспешно стартиране',
        'Тази тренировка няма налични упражнения за повторение.'
      );
    }
  };

  const confirmDelete = (session: WorkoutSession) => {
    Alert.alert(
      'Изтриване на тренировка',
      `Да изтрия ли „${session.title}“ (${formatDateKeyShortBg(session.date)})?`,
      [
        { text: 'Отказ', style: 'cancel' },
        {
          text: 'Изтрий',
          style: 'destructive',
          onPress: () => removeWorkoutSession(session.id),
        },
      ]
    );
  };

  if (sorted.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Ionicons name="time-outline" size={32} color={COLORS.textMuted} />
        <Text style={styles.emptyText}>Още няма завършени тренировки.</Text>
      </View>
    );
  }

  return (
    <>
      <View style={styles.list}>
        {sorted.map((session) => {
          const open = expandedId === session.id;
          const volume = Math.round(getSessionVolume(session));
          return (
            <View key={session.id} style={styles.card}>
              <Pressable
                onPress={() => setExpandedId(open ? null : session.id)}
                style={styles.headerTapArea}
              >
                <View style={styles.rowBetween}>
                  <Text style={styles.date}>
                    {formatDateKeyShortBg(session.date)}
                  </Text>
                  <Ionicons
                    name={open ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={COLORS.textMuted}
                  />
                </View>
                <Text style={styles.title}>{session.title}</Text>
                <View style={styles.statsRow}>
                  <Stat
                    icon="time-outline"
                    text={`${session.durationMin ?? '—'} мин`}
                  />
                  <Stat
                    icon="barbell-outline"
                    text={`${volume.toLocaleString('bg-BG')} кг`}
                  />
                  <Stat
                    icon="layers-outline"
                    text={`${getSessionSetCount(session)} серии`}
                  />
                </View>
              </Pressable>

              {open ? (
                <View style={styles.details}>
                  {session.exercises.map((entry) => {
                    const workingNums = computeWorkingSetNumbers(entry.sets);
                    return (
                      <View key={entry.id} style={styles.exBlock}>
                        <Text style={styles.exName}>{entry.exerciseName}</Text>
                        {entry.notes ? (
                          <View style={styles.exNoteRow}>
                            <Ionicons
                              name="document-text-outline"
                              size={12}
                              color={COLORS.protein}
                            />
                            <Text style={styles.exNoteText}>{entry.notes}</Text>
                          </View>
                        ) : null}
                        {entry.sets.map((s, i) => {
                          const badge = getSetTypeBadge(
                            s.setType,
                            workingNums[i]
                          );
                          return (
                            <View key={s.id} style={styles.setRow}>
                              <View
                                style={[
                                  styles.setBadge,
                                  { backgroundColor: badge.bg },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.setBadgeText,
                                    { color: badge.color },
                                  ]}
                                >
                                  {badge.short}
                                </Text>
                              </View>
                              <Text style={styles.setVal}>
                                {formatKg(s.weightKg)} кг × {s.reps} повт.
                              </Text>
                              {s.rpe !== undefined ? (
                                <View style={styles.rpeBadge}>
                                  <Text
                                    style={[
                                      styles.rpeBadgeText,
                                      { color: getRpeColor(s.rpe) },
                                    ]}
                                  >
                                    RPE {s.rpe}
                                  </Text>
                                </View>
                              ) : null}
                              {!s.completed ? (
                                <Text style={styles.skipped}>пропусната</Text>
                              ) : null}
                            </View>
                          );
                        })}
                      </View>
                    );
                  })}
                </View>
              ) : null}

              {/* Quick Actions Bar */}
              <View style={styles.actionsRow}>
                <Pressable
                  onPress={() => handleRepeat(session)}
                  style={({ pressed }) => [
                    styles.repeatBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Ionicons
                    name="refresh"
                    size={15}
                    color={COLORS.accentText}
                  />
                  <Text style={styles.repeatBtnText}>Повтори</Text>
                </Pressable>

                <Pressable
                  onPress={() => setEditingSession(session)}
                  style={({ pressed }) => [
                    styles.editBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Ionicons
                    name="create-outline"
                    size={16}
                    color={COLORS.text}
                  />
                  <Text style={styles.editBtnText}>Редактирай</Text>
                </Pressable>

                <Pressable
                  onPress={() => confirmDelete(session)}
                  style={({ pressed }) => [
                    styles.deleteBtn,
                    pressed && styles.btnPressed,
                  ]}
                  accessibilityLabel={`Изтрий ${session.title}`}
                >
                  <Ionicons
                    name="trash-outline"
                    size={16}
                    color={COLORS.danger}
                  />
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>

      <EditWorkoutSessionModal
        session={editingSession}
        onClose={() => setEditingSession(null)}
      />
    </>
  );
}

function Stat({
  icon,
  text,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  text: string;
}) {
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
    gap: SPACING.md,
  },
  headerTapArea: {
    gap: SPACING.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  date: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  title: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  statsRow: { flexDirection: 'row', gap: SPACING.lg, flexWrap: 'wrap', marginTop: 2 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  details: {
    gap: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.md,
  },
  exBlock: { gap: 4 },
  exName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  exNoteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    backgroundColor: COLORS.proteinMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 3,
  },
  exNoteText: {
    flex: 1,
    color: COLORS.protein,
    fontSize: 12,
    fontWeight: '600',
  },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  setBadge: {
    width: 23,
    height: 23,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  rpeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
  },
  rpeBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  setVal: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  skipped: { color: COLORS.textMuted, fontSize: 11 },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
  },
  repeatBtn: {
    flex: 1.1,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  repeatBtnText: {
    color: COLORS.accentText,
    fontSize: 13,
    fontWeight: '800',
  },
  editBtn: {
    flex: 1,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  editBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  deleteBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: { opacity: 0.85 },
  emptyBox: { alignItems: 'center', gap: SPACING.sm, padding: SPACING.xxxl },
  emptyText: { color: COLORS.textSecondary, fontSize: 14 },
});
