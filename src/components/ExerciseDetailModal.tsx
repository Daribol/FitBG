import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type { Exercise } from '../types/fitness';
import { formatKg, getPersonalRecord } from '../utils/workoutStats';
import { CustomExerciseForm } from './CustomExerciseForm';
import { MuscleAnatomyCard } from './MuscleAnatomyCard';

interface Props {
  exercise: Exercise | null;
  onClose: () => void;
}

export function ExerciseDetailModal({ exercise, onClose }: Props) {
  const sessions = useFitnessStore((s) => s.workoutSessions);
  const exercises = useFitnessStore((s) => s.exercises);
  const removeCustomExercise = useFitnessStore((s) => s.removeCustomExercise);

  const [editing, setEditing] = useState(false);

  // Always display live store version if edited in place
  const liveExercise = useMemo(() => {
    if (!exercise) return null;
    return exercises.find((e) => e.id === exercise.id) ?? exercise;
  }, [exercise, exercises]);

  const pr = useMemo(
    () => (liveExercise ? getPersonalRecord(sessions, liveExercise.id) : null),
    [sessions, liveExercise]
  );

  const handleClose = () => {
    setEditing(false);
    onClose();
  };

  const handleDeleteCustom = () => {
    if (!liveExercise) return;
    Alert.alert(
      'Изтриване на упражнение',
      `Да изтрия ли „${liveExercise.name}“? Записаните минали тренировки ще останат в историята.`,
      [
        { text: 'Отказ', style: 'cancel' },
        {
          text: 'Изтрий',
          style: 'destructive',
          onPress: () => {
            removeCustomExercise(liveExercise.id);
            handleClose();
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={liveExercise !== null}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={editing ? () => setEditing(false) : handleClose}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {liveExercise ? (
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.header}>
              <View style={styles.headerText}>
                <View style={styles.titleRow}>
                  <Text style={styles.title}>{liveExercise.name}</Text>
                </View>
                <View style={styles.subtitleRow}>
                  {liveExercise.isCustom ? (
                    <View style={styles.customPill}>
                      <Text style={styles.customPillText}>МОЕ УПРАЖНЕНИЕ</Text>
                    </View>
                  ) : null}
                  <Text style={styles.subtitle}>
                    {liveExercise.nameEn} · {liveExercise.equipment}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={handleClose}
                accessibilityLabel="Затвори"
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={22} color={COLORS.text} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {editing ? (
                <CustomExerciseForm
                  initialExercise={liveExercise}
                  onSaved={() => setEditing(false)}
                  onCancel={() => setEditing(false)}
                />
              ) : (
                <>
                  {liveExercise.isCustom ? (
                    <View style={styles.customActionsRow}>
                      <Pressable
                        onPress={() => setEditing(true)}
                        style={styles.editCustomBtn}
                      >
                        <Ionicons
                          name="create-outline"
                          size={17}
                          color={COLORS.accent}
                        />
                        <Text style={styles.editCustomText}>Редактирай</Text>
                      </Pressable>
                      <Pressable
                        onPress={handleDeleteCustom}
                        style={styles.deleteCustomBtn}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={17}
                          color={COLORS.danger}
                        />
                        <Text style={styles.deleteCustomText}>Изтрий</Text>
                      </Pressable>
                    </View>
                  ) : null}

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

                  <MuscleAnatomyCard exercise={liveExercise} />
                </>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  headerText: { flex: 1, gap: 5 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  title: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  customPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  customPillText: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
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
  customActionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  editCustomBtn: {
    flex: 1,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  editCustomText: {
    color: COLORS.accent,
    fontSize: 13.5,
    fontWeight: '800',
  },
  deleteCustomBtn: {
    height: 42,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerMuted,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteCustomText: {
    color: COLORS.danger,
    fontSize: 13.5,
    fontWeight: '800',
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
