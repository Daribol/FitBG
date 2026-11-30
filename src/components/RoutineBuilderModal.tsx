import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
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
import type { Exercise, MuscleGroup } from '../types/fitness';
import { ExerciseLibrary } from './ExerciseLibrary';

interface Props {
  visible: boolean;
  onClose: () => void;
}

interface Item {
  exerciseId: string;
  sets: number;
}

export function RoutineBuilderModal({ visible, onClose }: Props) {
  const exercises = useFitnessStore((s) => s.exercises);
  const addRoutine = useFitnessStore((s) => s.addRoutine);

  const [name, setName] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [picking, setPicking] = useState(false);

  const reset = () => {
    setName('');
    setItems([]);
    setPicking(false);
  };

  const close = () => {
    reset();
    onClose();
  };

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

  const canSave = name.trim().length > 0 && items.length > 0;

  const save = () => {
    if (!canSave) return;
    const metas = items
      .map((i) => exercises.find((e) => e.id === i.exerciseId))
      .filter((e): e is Exercise => !!e);
    const muscles: MuscleGroup[] = [];
    for (const m of metas) if (!muscles.includes(m.muscleGroup)) muscles.push(m.muscleGroup);
    const totalSets = items.reduce((n, i) => n + i.sets, 0);
    addRoutine({
      title: name.trim(),
      subtitle: `${items.length} упражнения · ${totalSets} серии`,
      level: 'Средно ниво',
      daysPerWeek: 3,
      estimatedMinutes: Math.max(10, Math.round(totalSets * 2.5)),
      targetMuscles: muscles,
      exerciseIds: items.map((i) => i.exerciseId),
      defaultSets: 3,
      defaultReps: '8–12',
      exerciseSets: Object.fromEntries(items.map((i) => [i.exerciseId, i.sets])),
    });
    close();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={picking ? () => setPicking(false) : close}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {picking ? (
          <>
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
          </>
        ) : (
          <>
            <View style={styles.header}>
              <Text style={styles.title}>Нова програма</Text>
              <Pressable onPress={close} style={styles.closeBtn} accessibilityLabel="Затвори">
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
                maxLength={40}
              />

              <Text style={styles.label}>Упражнения ({items.length})</Text>
              {items.map((item, idx) => {
                const ex = exercises.find((e) => e.id === item.exerciseId);
                if (!ex) return null;
                return (
                  <View key={item.exerciseId} style={styles.itemCard}>
                    <Text style={styles.itemIdx}>{idx + 1}</Text>
                    <View style={styles.itemText}>
                      <Text style={styles.itemName} numberOfLines={2}>
                        {ex.name}
                      </Text>
                      <Text style={styles.itemMeta}>{ex.muscleGroup}</Text>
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
                      <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
                    </Pressable>
                  </View>
                );
              })}

              <Pressable onPress={() => setPicking(true)} style={styles.addBtn}>
                <Ionicons name="add-circle-outline" size={20} color={COLORS.accent} />
                <Text style={styles.addBtnText}>Добави упражнения</Text>
              </Pressable>

              <Pressable
                onPress={save}
                disabled={!canSave}
                style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
              >
                <Text style={styles.saveBtnText}>Запази програмата</Text>
              </Pressable>
            </ScrollView>
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.xl,
  },
  title: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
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
  content: { paddingHorizontal: SPACING.xl, paddingBottom: SPACING.xxxl, gap: SPACING.md },
  label: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700', marginTop: SPACING.sm },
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
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  itemIdx: { color: COLORS.accent, fontWeight: '800', width: 18, textAlign: 'center' },
  itemText: { flex: 1, gap: 2 },
  itemName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  itemMeta: { color: COLORS.textMuted, fontSize: 11, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { color: COLORS.text, fontSize: 13, fontWeight: '700', minWidth: 42, textAlign: 'center' },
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
});
