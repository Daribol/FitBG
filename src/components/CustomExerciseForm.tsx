import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { EQUIPMENT_FILTERS, MUSCLE_GROUP_FILTERS } from '../data/exercises';
import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type {
  EquipmentType,
  Exercise,
  MuscleGroup,
  MuscleKey,
} from '../types/fitness';
import {
  DEFAULT_PRIMARY_KEY_BY_GROUP,
  parseInstructionsLines,
  SUB_MUSCLE_OPTIONS_BY_GROUP,
} from '../utils/customExercise';

interface CustomExerciseFormProps {
  initialExercise?: Exercise | null;
  onSaved: (exercise: Exercise) => void;
  onCancel: () => void;
}

export function CustomExerciseForm({
  initialExercise,
  onSaved,
  onCancel,
}: CustomExerciseFormProps) {
  const addCustomExercise = useFitnessStore((s) => s.addCustomExercise);
  const updateCustomExercise = useFitnessStore((s) => s.updateCustomExercise);

  const isEditing = Boolean(initialExercise);

  const [name, setName] = useState<string>(initialExercise?.name ?? '');
  const [nameEn, setNameEn] = useState<string>(
    initialExercise?.nameEn &&
      initialExercise.nameEn !== 'Собствено упражнение'
      ? initialExercise.nameEn
      : ''
  );
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>(
    initialExercise?.muscleGroup ?? 'Гърди'
  );
  const [primaryMuscleKey, setPrimaryMuscleKey] = useState<MuscleKey>(
    initialExercise?.primaryMuscleKey ??
      DEFAULT_PRIMARY_KEY_BY_GROUP[initialExercise?.muscleGroup ?? 'Гърди']
  );
  const [secondaryMuscles, setSecondaryMuscles] = useState<MuscleGroup[]>(
    initialExercise?.secondaryMuscles ?? []
  );
  const [equipment, setEquipment] = useState<EquipmentType>(
    initialExercise?.equipment ?? 'Дъмбели'
  );
  const [notesText, setNotesText] = useState<string>(
    initialExercise?.instructions.join('\n') ?? ''
  );

  const subOptions = SUB_MUSCLE_OPTIONS_BY_GROUP[muscleGroup];
  const canSave = name.trim().length >= 2;

  const handleSelectMuscleGroup = (group: MuscleGroup) => {
    setMuscleGroup(group);
    setPrimaryMuscleKey(DEFAULT_PRIMARY_KEY_BY_GROUP[group]);
    setSecondaryMuscles((prev) => prev.filter((g) => g !== group));
  };

  const toggleSecondaryMuscle = (group: MuscleGroup) => {
    if (group === muscleGroup) return;
    setSecondaryMuscles((prev) =>
      prev.includes(group)
        ? prev.filter((g) => g !== group)
        : [...prev, group]
    );
  };

  const handleSave = () => {
    if (!canSave) return;
    const payload = {
      name: name.trim(),
      nameEn: nameEn.trim() || undefined,
      muscleGroup,
      primaryMuscleKey,
      secondaryMuscles,
      equipment,
      instructions: parseInstructionsLines(notesText),
    };

    if (initialExercise) {
      const updated = updateCustomExercise(initialExercise.id, payload);
      if (updated) onSaved(updated);
      return;
    }

    const created = addCustomExercise(payload);
    onSaved(created);
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.headerTitleRow}>
          <Ionicons name="barbell-outline" size={18} color={COLORS.accent} />
          <Text style={styles.title}>
            {isEditing ? 'Редакция на упражнение' : 'Ново собствено упражнение'}
          </Text>
        </View>
        <Pressable onPress={onCancel} hitSlop={8}>
          <Ionicons name="close" size={20} color={COLORS.textSecondary} />
        </Pressable>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>ИМЕ НА УПРАЖНЕНИЕТО *</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="напр. Хакен клек на машина"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
          selectionColor={COLORS.accent}
          maxLength={60}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>АНГЛИЙСКО ИМЕ (ПО ИЗБОР)</Text>
        <TextInput
          value={nameEn}
          onChangeText={setNameEn}
          placeholder="напр. Machine Hack Squat"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
          selectionColor={COLORS.accent}
          maxLength={60}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>ОСНОВНА МУСКУЛНА ГРУПА</Text>
        <View style={styles.chipWrap}>
          {MUSCLE_GROUP_FILTERS.map((group) => {
            const active = muscleGroup === group;
            return (
              <Pressable
                key={group}
                onPress={() => handleSelectMuscleGroup(group)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {group}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {subOptions ? (
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>КОНКРЕТЕН АКЦЕНТ</Text>
          <View style={styles.chipWrap}>
            {subOptions.map((opt) => {
              const active = primaryMuscleKey === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setPrimaryMuscleKey(opt.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>УРЕД / ТЕЖЕСТ</Text>
        <View style={styles.chipWrap}>
          {EQUIPMENT_FILTERS.map((eq) => {
            const active = equipment === eq;
            return (
              <Pressable
                key={eq}
                onPress={() => setEquipment(eq)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {eq}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>ВТОРИЧНИ МУСКУЛИ (ПО ИЗБОР)</Text>
        <View style={styles.chipWrap}>
          {MUSCLE_GROUP_FILTERS.filter((g) => g !== muscleGroup).map((group) => {
            const selected = secondaryMuscles.includes(group);
            return (
              <Pressable
                key={`sec-${group}`}
                onPress={() => toggleSecondaryMuscle(group)}
                style={[styles.chip, selected && styles.chipSecondaryActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    selected && styles.chipSecondaryTextActive,
                  ]}
                >
                  {group}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>ТЕХНИКА / БЕЛЕЖКИ (ПО ЕДНА НА РЕД)</Text>
        <TextInput
          value={notesText}
          onChangeText={setNotesText}
          placeholder={'Стъпалата на ширината на раменете\nБавно спускане до 90°'}
          placeholderTextColor={COLORS.textMuted}
          style={[styles.input, styles.multilineInput]}
          selectionColor={COLORS.accent}
          multiline
          textAlignVertical="top"
          maxLength={400}
        />
      </View>

      <View style={styles.actionsRow}>
        <Pressable onPress={onCancel} style={styles.cancelBtn}>
          <Text style={styles.cancelBtnText}>Отказ</Text>
        </Pressable>
        <Pressable
          onPress={handleSave}
          disabled={!canSave}
          style={[styles.saveBtn, !canSave && styles.btnDisabled]}
        >
          <Ionicons
            name="checkmark-circle"
            size={18}
            color={COLORS.accentText}
          />
          <Text style={styles.saveBtnText}>
            {isEditing ? 'Запази промените' : 'Създай упражнение'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  title: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  input: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  multilineInput: {
    minHeight: 76,
    paddingVertical: SPACING.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  chipSecondaryActive: {
    backgroundColor: COLORS.accentMuted,
    borderColor: COLORS.accentBorder,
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
  chipSecondaryTextActive: {
    color: COLORS.accent,
    fontWeight: '800',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: 2,
  },
  cancelBtn: {
    height: 46,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  saveBtn: {
    flex: 1,
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveBtnText: {
    color: COLORS.accentText,
    fontSize: 14,
    fontWeight: '800',
  },
  btnDisabled: {
    opacity: 0.4,
  },
});
