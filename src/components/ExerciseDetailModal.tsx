import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type { Exercise } from '../types/fitness';
import { formatKg, getPersonalRecord } from '../utils/workoutStats';
import { MuscleAnatomyCard } from './MuscleAnatomyCard';

interface Props {
  exercise: Exercise | null;
  onClose: () => void;
}

export function ExerciseDetailModal({ exercise, onClose }: Props) {
  const sessions = useFitnessStore((s) => s.workoutSessions);
  const pr = useMemo(
    () => (exercise ? getPersonalRecord(sessions, exercise.id) : null),
    [sessions, exercise]
  );

  return (
    <Modal
      visible={exercise !== null}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {exercise ? (
          <>
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.title}>{exercise.name}</Text>
                <Text style={styles.subtitle}>
                  {exercise.nameEn} · {exercise.equipment}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityLabel="Затвори"
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={22} color={COLORS.text} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.prCard}>
                <Ionicons name="trophy" size={22} color={COLORS.accent} />
                <View style={styles.prTextWrap}>
                  <Text style={styles.prLabel}>Личен рекорд</Text>
                  <Text style={styles.prValue}>
                    {pr
                      ? `${formatKg(pr.weightKg)} кг × ${pr.reps} повт.`
                      : 'Все още няма записани серии'}
                  </Text>
                </View>
              </View>

              <MuscleAnatomyCard exercise={exercise} />
            </ScrollView>
          </>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  headerText: { flex: 1, gap: 2 },
  title: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  subtitle: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '500' },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.md,
  },
  prCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  prTextWrap: { flex: 1 },
  prLabel: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  prValue: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
});
