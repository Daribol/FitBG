import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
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
import type {
  Exercise,
  WorkoutExerciseEntry,
  WorkoutSession,
  WorkoutSetType,
} from '../types/fitness';
import { formatDateKeyShortBg } from '../utils/nutritionCalculator';
import {
  computeWorkingSetNumbers,
  cycleSetType,
  getSetTypeBadge,
} from '../utils/setMetadata';
import { parseNumber } from '../utils/workoutStats';

interface EditableSetRow {
  id: string;
  weightText: string;
  repsText: string;
  completed: boolean;
  setType?: WorkoutSetType;
  rpe?: number;
}

interface EditableExerciseBlock {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: WorkoutExerciseEntry['muscleGroup'];
  primaryMuscleKey: WorkoutExerciseEntry['primaryMuscleKey'];
  notesText: string;
  sets: EditableSetRow[];
}

interface EditWorkoutSessionModalProps {
  session: WorkoutSession | null;
  onClose: () => void;
}

function EditWorkoutSessionBody({
  session,
  onClose,
}: {
  session: WorkoutSession;
  onClose: () => void;
}) {
  const catalog = useFitnessStore((s) => s.exercises);
  const updateWorkoutSession = useFitnessStore((s) => s.updateWorkoutSession);
  const removeWorkoutSession = useFitnessStore((s) => s.removeWorkoutSession);

  const [title, setTitle] = useState<string>(session.title);
  const [durationText, setDurationText] = useState<string>(
    session.durationMin !== undefined ? String(session.durationMin) : ''
  );
  const [blocks, setBlocks] = useState<EditableExerciseBlock[]>(() =>
    session.exercises.map((ex) => ({
      id: ex.id,
      exerciseId: ex.exerciseId,
      exerciseName: ex.exerciseName,
      muscleGroup: ex.muscleGroup,
      primaryMuscleKey: ex.primaryMuscleKey,
      notesText: ex.notes ?? '',
      sets:
        ex.sets.length > 0
          ? ex.sets.map((s) => ({
              id: s.id,
              weightText: String(s.weightKg),
              repsText: String(s.reps),
              completed: s.completed,
              setType: s.setType,
              rpe: s.rpe,
            }))
          : [
              {
                id: `${ex.id}-s1`,
                weightText: '0',
                repsText: '10',
                completed: true,
              },
            ],
    }))
  );

  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [query, setQuery] = useState<string>('');
  const idCounter = useRef(1);

  const nextId = (prefix: string) => {
    idCounter.current += 1;
    return `${session.id}-${prefix}-${idCounter.current}`;
  };

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? catalog.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.nameEn.toLowerCase().includes(q) ||
            e.muscleGroup.toLowerCase().includes(q)
        )
      : catalog;
    return matches.slice(0, 10);
  }, [catalog, query]);

  const liveStats = useMemo(() => {
    let totalVolume = 0;
    let completedSets = 0;
    for (const ex of blocks) {
      for (const s of ex.sets) {
        if (!s.completed) continue;
        const w = Math.max(0, parseNumber(s.weightText));
        const r = Math.max(0, Math.round(parseNumber(s.repsText)));
        if (r > 0) {
          completedSets += 1;
          totalVolume += w * r;
        }
      }
    }
    return {
      totalVolume: Math.round(totalVolume),
      completedSets,
    };
  }, [blocks]);

  const updateSetField = (
    blockId: string,
    setId: string,
    patch: Partial<EditableSetRow>
  ) => {
    setBlocks((prev) =>
      prev.map((b) =>
        b.id === blockId
          ? {
              ...b,
              sets: b.sets.map((s) =>
                s.id === setId ? { ...s, ...patch } : s
              ),
            }
          : b
      )
    );
  };

  const addSetToBlock = (blockId: string) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId) return b;
        const last = b.sets[b.sets.length - 1];
        return {
          ...b,
          sets: [
            ...b.sets,
            {
              id: nextId('set'),
              weightText: last?.weightText ?? '0',
              repsText: last?.repsText ?? '10',
              completed: true,
            },
          ],
        };
      })
    );
  };

  const removeSetFromBlock = (blockId: string, setId: string) => {
    setBlocks((prev) =>
      prev.map((b) =>
        b.id === blockId && b.sets.length > 1
          ? { ...b, sets: b.sets.filter((s) => s.id !== setId) }
          : b
      )
    );
  };

  const removeExerciseBlock = (blockId: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== blockId));
  };

  const addExerciseBlock = (ex: Exercise) => {
    setBlocks((prev) => [
      ...prev,
      {
        id: nextId('ex'),
        exerciseId: ex.id,
        exerciseName: ex.name,
        muscleGroup: ex.muscleGroup,
        primaryMuscleKey: ex.primaryMuscleKey,
        notesText: '',
        sets: [
          {
            id: nextId('set'),
            weightText: '0',
            repsText: '10',
            completed: true,
          },
        ],
      },
    ]);
    setQuery('');
    setPickerOpen(false);
  };

  const canSave = blocks.length > 0 && title.trim().length > 0;

  const handleSave = () => {
    if (!canSave) return;

    const parsedDuration = Math.round(parseNumber(durationText));
    const finalExercises: WorkoutExerciseEntry[] = blocks.map((b) => ({
      id: b.id,
      exerciseId: b.exerciseId,
      exerciseName: b.exerciseName,
      muscleGroup: b.muscleGroup,
      primaryMuscleKey: b.primaryMuscleKey,
      notes: b.notesText.trim() || undefined,
      sets: b.sets.map((s, idx) => ({
        id: s.id,
        setNumber: idx + 1,
        weightKg: Math.round(Math.max(0, parseNumber(s.weightText)) * 10) / 10,
        reps: Math.max(0, Math.round(parseNumber(s.repsText))),
        completed: s.completed,
        setType: s.setType && s.setType !== 'working' ? s.setType : undefined,
        rpe: s.rpe,
      })),
    }));

    updateWorkoutSession(session.id, {
      title: title.trim(),
      durationMin: parsedDuration > 0 ? parsedDuration : undefined,
      exercises: finalExercises,
    });

    onClose();
  };

  const confirmDelete = () => {
    Alert.alert(
      'Изтриване на тренировка',
      `Сигурен ли си, че искаш да изтриеш „${session.title}“?`,
      [
        { text: 'Отказ', style: 'cancel' },
        {
          text: 'Изтрий',
          style: 'destructive',
          onPress: () => {
            removeWorkoutSession(session.id);
            onClose();
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerSub}>
              РЕДАКЦИЯ · {formatDateKeyShortBg(session.date).toUpperCase()}
            </Text>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Промени тренировка
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={confirmDelete}
              style={styles.deleteBtn}
              accessibilityLabel="Изтрий тренировката"
            >
              <Ionicons name="trash-outline" size={19} color={COLORS.danger} />
            </Pressable>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Затвори"
            >
              <Ionicons name="close" size={22} color={COLORS.text} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Metadata & Live Stats */}
          <View style={styles.metaCard}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Заглавие на тренировката</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="напр. Бутане А"
                placeholderTextColor={COLORS.textMuted}
                style={styles.textInput}
                selectionColor={COLORS.accent}
                maxLength={60}
              />
            </View>

            <View style={styles.metaBottomRow}>
              <View style={styles.durationCol}>
                <Text style={styles.fieldLabel}>Времетраене (мин)</Text>
                <TextInput
                  value={durationText}
                  onChangeText={setDurationText}
                  keyboardType="number-pad"
                  placeholder="45"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.textInput}
                  selectionColor={COLORS.accent}
                  maxLength={4}
                />
              </View>

              <View style={styles.liveStatBox}>
                <Text style={styles.liveStatVal}>
                  {liveStats.totalVolume.toLocaleString('bg-BG')} кг
                </Text>
                <Text style={styles.liveStatLbl}>
                  Общ обем · {liveStats.completedSets} серии
                </Text>
              </View>
            </View>
          </View>

          {/* Exercise Blocks */}
          {blocks.map((block) => {
            const workNums = computeWorkingSetNumbers(block.sets);
            return (
              <View key={block.id} style={styles.exCard}>
                <View style={styles.exHeader}>
                  <View style={styles.exTitleWrap}>
                    <Text style={styles.exName}>{block.exerciseName}</Text>
                    <Text style={styles.exMuscle}>{block.muscleGroup}</Text>
                  </View>
                  <Pressable
                    onPress={() => removeExerciseBlock(block.id)}
                    hitSlop={8}
                    style={styles.removeExBtn}
                    accessibilityLabel={`Премахни ${block.exerciseName}`}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={16}
                      color={COLORS.danger}
                    />
                  </Pressable>
                </View>

                <TextInput
                  value={block.notesText}
                  onChangeText={(txt) =>
                    setBlocks((prev) =>
                      prev.map((b) =>
                        b.id === block.id ? { ...b, notesText: txt } : b
                      )
                    )
                  }
                  placeholder="Бележка към упражнението (по избор)..."
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.blockNoteInput}
                  selectionColor={COLORS.accent}
                  maxLength={200}
                />

                <View style={styles.tableHeader}>
                  <Text style={[styles.colHeader, { width: 28 }]}>Тип</Text>
                  <Text style={[styles.colHeader, { flex: 1 }]}>
                    Тежест (кг)
                  </Text>
                  <Text style={[styles.colHeader, { flex: 1 }]}>Повт.</Text>
                  <Text
                    style={[
                      styles.colHeader,
                      { width: 64, textAlign: 'right' },
                    ]}
                  >
                    Статус
                  </Text>
                </View>

                {block.sets.map((s, idx) => {
                  const badge = getSetTypeBadge(s.setType, workNums[idx]);
                  return (
                    <View
                      key={s.id}
                      style={[
                        styles.setRow,
                        !s.completed && styles.setRowSkipped,
                      ]}
                    >
                      <Pressable
                        onPress={() =>
                          updateSetField(block.id, s.id, {
                            setType: cycleSetType(s.setType),
                          })
                        }
                        style={[
                          styles.editTypePill,
                          { backgroundColor: badge.bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.editTypeText,
                            { color: badge.color },
                          ]}
                        >
                          {badge.short}
                        </Text>
                      </Pressable>

                      <TextInput
                        value={s.weightText}
                    onChangeText={(t) =>
                      updateSetField(block.id, s.id, { weightText: t })
                    }
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.setInput}
                    selectionColor={COLORS.accent}
                    maxLength={6}
                  />

                  <TextInput
                    value={s.repsText}
                    onChangeText={(t) =>
                      updateSetField(block.id, s.id, { repsText: t })
                    }
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.setInput}
                    selectionColor={COLORS.accent}
                    maxLength={4}
                  />

                  <View style={styles.setActions}>
                    <Pressable
                      onPress={() =>
                        updateSetField(block.id, s.id, {
                          completed: !s.completed,
                        })
                      }
                      hitSlop={6}
                    >
                      <Ionicons
                        name={
                          s.completed ? 'checkmark-circle' : 'ellipse-outline'
                        }
                        size={23}
                        color={s.completed ? COLORS.accent : COLORS.textMuted}
                      />
                    </Pressable>

                    {block.sets.length > 1 ? (
                      <Pressable
                        onPress={() => removeSetFromBlock(block.id, s.id)}
                        hitSlop={6}
                      >
                        <Ionicons
                          name="close-circle-outline"
                          size={20}
                          color={COLORS.textMuted}
                        />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
                  );
                })}

              <Pressable
                onPress={() => addSetToBlock(block.id)}
                style={styles.addSetBtn}
              >
                <Ionicons name="add" size={16} color={COLORS.accent} />
                <Text style={styles.addSetText}>Добави серия</Text>
              </Pressable>
            </View>
            );
          })}

          {/* Exercise Picker */}
          {pickerOpen ? (
            <View style={styles.pickerCard}>
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>Добави упражнение</Text>
                <Pressable onPress={() => setPickerOpen(false)} hitSlop={8}>
                  <Ionicons
                    name="close"
                    size={20}
                    color={COLORS.textSecondary}
                  />
                </Pressable>
              </View>

              <View style={styles.searchBox}>
                <Ionicons name="search" size={17} color={COLORS.textMuted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Търси упражнение (лежанка, клек, тяга...)"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.searchInput}
                  selectionColor={COLORS.accent}
                />
              </View>

              <View style={styles.pickerList}>
                {filteredCatalog.map((ex) => (
                  <Pressable
                    key={ex.id}
                    onPress={() => addExerciseBlock(ex)}
                    style={styles.pickerRow}
                  >
                    <View style={styles.flex}>
                      <Text style={styles.pickerExName}>{ex.name}</Text>
                      <Text style={styles.pickerExMeta}>
                        {ex.muscleGroup} · {ex.equipment}
                      </Text>
                    </View>
                    <Ionicons
                      name="add-circle-outline"
                      size={20}
                      color={COLORS.accent}
                    />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            <Pressable
              onPress={() => setPickerOpen(true)}
              style={styles.addExerciseBtn}
            >
              <Ionicons name="add-circle" size={20} color={COLORS.accent} />
              <Text style={styles.addExerciseText}>+ Добави упражнение</Text>
            </Pressable>
          )}
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <Pressable
            onPress={handleSave}
            disabled={!canSave}
            style={({ pressed }) => [
              styles.saveBtn,
              !canSave && styles.btnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons
              name="checkmark-circle"
              size={20}
              color={COLORS.accentText}
            />
            <Text style={styles.saveBtnText}>Запази промените</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function EditWorkoutSessionModal({
  session,
  onClose,
}: EditWorkoutSessionModalProps) {
  return (
    <Modal
      visible={session !== null}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {session ? (
        <EditWorkoutSessionBody session={session} onClose={onClose} />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    gap: SPACING.md,
  },
  headerLeft: { flex: 1 },
  headerSub: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  headerTitle: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  headerActions: { flexDirection: 'row', gap: SPACING.sm },
  deleteBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxl,
    gap: SPACING.md,
  },
  metaCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  fieldGroup: { gap: 6 },
  fieldLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  textInput: {
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  metaBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: SPACING.md,
  },
  durationCol: { flex: 1, gap: 6 },
  liveStatBox: {
    flex: 1.2,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  liveStatVal: { color: COLORS.accent, fontSize: 14, fontWeight: '800' },
  liveStatLbl: { color: COLORS.textMuted, fontSize: 10, fontWeight: '600' },
  exCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  exHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  exTitleWrap: { flex: 1, gap: 2 },
  exName: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  exMuscle: { color: COLORS.textMuted, fontSize: 11, fontWeight: '600' },
  removeExBtn: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.dangerMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockNoteInput: {
    height: 38,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.sm,
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '600',
  },
  editTypePill: {
    width: 28,
    height: 36,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editTypeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingTop: 4,
  },
  colHeader: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  setRowSkipped: { opacity: 0.55 },
  setIdx: {
    width: 28,
    height: 36,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 36,
    overflow: 'hidden',
  },
  setInput: {
    flex: 1,
    height: 38,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
    paddingVertical: 0,
  },
  setActions: {
    width: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  addSetBtn: {
    marginTop: 4,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addSetText: { color: COLORS.accent, fontSize: 12, fontWeight: '800' },
  pickerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    height: 44,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  pickerList: { gap: SPACING.xs },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  pickerExName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  pickerExMeta: { color: COLORS.textSecondary, fontSize: 11 },
  addExerciseBtn: {
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  addExerciseText: { color: COLORS.accent, fontSize: 14, fontWeight: '800' },
  footer: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  saveBtn: {
    height: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  saveBtnText: { color: COLORS.accentText, fontSize: 15, fontWeight: '800' },
  btnPressed: { opacity: 0.85 },
  btnDisabled: { opacity: 0.4 },
});
