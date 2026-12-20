import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type { Exercise, WorkoutRoutine } from '../types/fitness';
import {
  buildDuplicateRoutineTitle,
  buildRoutinePayload,
  extractRoutineDraftItems,
  MAX_ROUTINE_TITLE_LENGTH,
  moveRoutineItem,
  ROUTINE_LEVEL_OPTIONS,
  ROUTINE_REP_PRESETS,
  type RoutineBuilderMode,
  type RoutineDraftItem,
} from '../utils/routineHelpers';
import { ExerciseLibrary } from './ExerciseLibrary';

interface Props {
  visible: boolean;
  mode?: RoutineBuilderMode;
  initialRoutine?: WorkoutRoutine | null;
  onClose: () => void;
}

interface BodyProps {
  mode: RoutineBuilderMode;
  initialRoutine: WorkoutRoutine | null;
  onClose: () => void;
}

function RoutineBuilderBody({ mode, initialRoutine, onClose }: BodyProps) {
  const exercises = useFitnessStore((s) => s.exercises);
  const addRoutine = useFitnessStore((s) => s.addRoutine);
  const updateRoutine = useFitnessStore((s) => s.updateRoutine);

  const [name, setName] = useState<string>(() => {
    if (mode === 'edit' && initialRoutine) return initialRoutine.title;
    if (mode === 'duplicate' && initialRoutine) {
      return buildDuplicateRoutineTitle(initialRoutine.title);
    }
    return '';
  });

  const [level, setLevel] = useState<WorkoutRoutine['level']>(
    () => initialRoutine?.level ?? 'Средно ниво'
  );

  const [defaultReps, setDefaultReps] = useState<string>(
    () => initialRoutine?.defaultReps || '8–12'
  );

  const [items, setItems] = useState<RoutineDraftItem[]>(() =>
    initialRoutine ? extractRoutineDraftItems(initialRoutine) : []
  );

  const [picking, setPicking] = useState(false);

  const toggleExercise = (ex: Exercise) => {
    setItems((prev) =>
      prev.some((i) => i.exerciseId === ex.id)
        ? prev.filter((i) => i.exerciseId !== ex.id)
        : [...prev, { exerciseId: ex.id, sets: 3 }]
    );
  };

  const changeSets = (exerciseId: string, delta: number) => {
    setItems((prev) =>
      prev.map((i) =>
        i.exerciseId === exerciseId
          ? { ...i, sets: Math.min(10, Math.max(1, i.sets + delta)) }
          : i
      )
    );
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    setItems((prev) => moveRoutineItem(prev, index, direction));
  };

  const canSave = name.trim().length > 0 && items.length > 0;

  const save = () => {
    if (!canSave) return;
    const payload = buildRoutinePayload({
      title: name,
      level,
      defaultReps,
      items,
      catalog: exercises,
      daysPerWeek: initialRoutine?.daysPerWeek ?? 3,
    });

    if (mode === 'edit' && initialRoutine) {
      updateRoutine(initialRoutine.id, payload);
    } else {
      addRoutine(payload);
    }
    onClose();
  };

  const modalTitle =
    mode === 'edit'
      ? 'Редакция на програма'
      : mode === 'duplicate'
        ? 'Копиране на програма'
        : 'Нова програма';

  const saveButtonLabel =
    mode === 'edit'
      ? 'Запази промените'
      : mode === 'duplicate'
        ? 'Запази в Моите програми'
        : 'Запази програмата';

  if (picking) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.title}>Избери упражнения</Text>
          <Pressable onPress={() => setPicking(false)} style={styles.doneBtn}>
            <Text style={styles.doneBtnText}>Готово ({items.length})</Text>
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ExerciseLibrary
            onSelect={toggleExercise}
            selectedIds={items.map((i) => i.exerciseId)}
            autoSelectCreated
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Text style={styles.title}>{modalTitle}</Text>
          <Pressable
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityLabel="Затвори"
          >
            <Ionicons name="close" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.label}>Име на програмата</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="напр. Гърди и трицепс"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
            selectionColor={COLORS.accent}
            maxLength={MAX_ROUTINE_TITLE_LENGTH}
          />

          <View style={styles.optionsSplit}>
            <View style={styles.optionGroup}>
              <Text style={styles.label}>Ниво</Text>
              <View style={styles.chipRow}>
                {ROUTINE_LEVEL_OPTIONS.map((opt) => {
                  const active = level === opt;
                  return (
                    <Pressable
                      key={opt}
                      onPress={() => setLevel(opt)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {opt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.optionGroup}>
              <Text style={styles.label}>Целеви повторения</Text>
              <View style={styles.chipRow}>
                {ROUTINE_REP_PRESETS.map((preset) => {
                  const active = defaultReps === preset;
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => setDefaultReps(preset)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {preset}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          <View style={styles.exercisesHeaderRow}>
            <Text style={styles.label}>Упражнения ({items.length})</Text>
            {items.length > 1 ? (
              <Text style={styles.reorderHint}>Използвай ↑ ↓ за подредба</Text>
            ) : null}
          </View>

          {items.map((item, idx) => {
            const ex = exercises.find((e) => e.id === item.exerciseId);
            if (!ex) return null;
            const canMoveUp = idx > 0;
            const canMoveDown = idx < items.length - 1;
            return (
              <View key={item.exerciseId} style={styles.itemCard}>
                <View style={styles.orderCol}>
                  <Pressable
                    onPress={() => handleMove(idx, -1)}
                    disabled={!canMoveUp}
                    hitSlop={4}
                    style={[styles.orderBtn, !canMoveUp && styles.btnDisabled]}
                    accessibilityLabel="Премести нагоре"
                  >
                    <Ionicons
                      name="chevron-up"
                      size={14}
                      color={COLORS.textSecondary}
                    />
                  </Pressable>
                  <Text style={styles.itemIdx}>{idx + 1}</Text>
                  <Pressable
                    onPress={() => handleMove(idx, 1)}
                    disabled={!canMoveDown}
                    hitSlop={4}
                    style={[
                      styles.orderBtn,
                      !canMoveDown && styles.btnDisabled,
                    ]}
                    accessibilityLabel="Премести надолу"
                  >
                    <Ionicons
                      name="chevron-down"
                      size={14}
                      color={COLORS.textSecondary}
                    />
                  </Pressable>
                </View>

                <View style={styles.itemText}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {ex.name}
                  </Text>
                  <Text style={styles.itemMeta}>
                    {ex.muscleGroup} · {ex.equipment}
                  </Text>
                </View>

                <View style={styles.stepper}>
                  <Pressable
                    onPress={() => changeSets(item.exerciseId, -1)}
                    style={styles.stepBtn}
                    hitSlop={6}
                  >
                    <Ionicons name="remove" size={18} color={COLORS.text} />
                  </Pressable>
                  <Text style={styles.stepValue}>{item.sets} сер.</Text>
                  <Pressable
                    onPress={() => changeSets(item.exerciseId, 1)}
                    style={styles.stepBtn}
                    hitSlop={6}
                  >
                    <Ionicons name="add" size={18} color={COLORS.text} />
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => toggleExercise(ex)}
                  hitSlop={8}
                  accessibilityLabel="Премахни"
                >
                  <Ionicons
                    name="trash-outline"
                    size={20}
                    color={COLORS.danger}
                  />
                </Pressable>
              </View>
            );
          })}

          <Pressable onPress={() => setPicking(true)} style={styles.addBtn}>
            <Ionicons
              name="add-circle-outline"
              size={20}
              color={COLORS.accent}
            />
            <Text style={styles.addBtnText}>Добави упражнения</Text>
          </Pressable>

          <Pressable
            onPress={save}
            disabled={!canSave}
            style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
          >
            <Text style={styles.saveBtnText}>{saveButtonLabel}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function RoutineBuilderModal({
  visible,
  mode = 'create',
  initialRoutine = null,
  onClose,
}: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {visible ? (
        <RoutineBuilderBody
          mode={mode}
          initialRoutine={initialRoutine}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.xl,
  },
  title: { color: COLORS.text, fontSize: 21, fontWeight: '800', flex: 1 },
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
  doneBtn: {
    paddingHorizontal: 16,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: { color: COLORS.accentText, fontWeight: '800', fontSize: 14 },
  content: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.md,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  input: {
    height: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '600',
  },
  optionsSplit: {
    gap: SPACING.md,
  },
  optionGroup: {
    gap: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  chipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextActive: {
    color: COLORS.accentText,
    fontWeight: '800',
  },
  exercisesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  reorderHint: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.sm,
  },
  orderCol: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    gap: 1,
  },
  orderBtn: {
    width: 22,
    height: 18,
    borderRadius: 5,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemIdx: {
    color: COLORS.accent,
    fontSize: 11.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  itemText: { flex: 1, gap: 2 },
  itemName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  itemMeta: { color: COLORS.textMuted, fontSize: 11, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
    minWidth: 40,
    textAlign: 'center',
  },
  addBtn: {
    height: 50,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.accentBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  addBtnText: { color: COLORS.accent, fontWeight: '800', fontSize: 14 },
  saveBtn: {
    height: 54,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  saveBtnDisabled: { opacity: 0.35 },
  saveBtnText: { color: COLORS.accentText, fontWeight: '800', fontSize: 16 },
  btnDisabled: { opacity: 0.25 },
});
