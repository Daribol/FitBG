import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { EQUIPMENT_FILTERS, MUSCLE_GROUP_FILTERS } from '../data/exercises';
import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type { EquipmentType, Exercise, MuscleGroup } from '../types/fitness';
import { CustomExerciseForm } from './CustomExerciseForm';

interface Props {
  /** Tap on the card body. */
  onSelect: (exercise: Exercise) => void;
  /** Tap on the info icon (opens anatomy modal). */
  onInfo?: (exercise: Exercise) => void;
  /** When provided, shows check marks for selected exercises (pick mode). */
  selectedIds?: string[];
  /** Automatically invokes onSelect right after creating a new custom exercise. */
  autoSelectCreated?: boolean;
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ExerciseLibrary({
  onSelect,
  onInfo,
  selectedIds,
  autoSelectCreated = false,
}: Props) {
  const exercises = useFitnessStore((s) => s.exercises);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [onlyCustom, setOnlyCustom] = useState(false);
  const [equipment, setEquipment] = useState<EquipmentType | null>(null);
  const [creatorOpen, setCreatorOpen] = useState(false);

  const customCount = useMemo(
    () => exercises.filter((e) => e.isCustom).length,
    [exercises]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (onlyCustom && !ex.isCustom) return false;
      if (muscle && ex.muscleGroup !== muscle) return false;
      if (equipment && ex.equipment !== equipment) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.nameEn.toLowerCase().includes(q)
      );
    });
  }, [exercises, query, muscle, onlyCustom, equipment]);

  return (
    <View style={styles.wrap}>
      {creatorOpen ? (
        <CustomExerciseForm
          onCancel={() => setCreatorOpen(false)}
          onSaved={(created) => {
            setCreatorOpen(false);
            if (autoSelectCreated) {
              onSelect(created);
            }
          }}
        />
      ) : (
        <Pressable
          onPress={() => setCreatorOpen(true)}
          style={({ pressed }) => [
            styles.createCustomBtn,
            pressed && styles.cardPressed,
          ]}
        >
          <Ionicons name="add-circle" size={20} color={COLORS.accent} />
          <Text style={styles.createCustomText}>
            + Създай собствено упражнение
          </Text>
        </Pressable>
      )}

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={COLORS.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Търси на български или English..."
          placeholderTextColor={COLORS.textMuted}
          style={styles.searchInput}
          selectionColor={COLORS.accent}
          autoCorrect={false}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        keyboardShouldPersistTaps="handled"
      >
        <Chip
          label="Всички мускули"
          active={muscle === null && !onlyCustom}
          onPress={() => {
            setMuscle(null);
            setOnlyCustom(false);
          }}
        />
        {customCount > 0 ? (
          <Chip
            label={`Моите (${customCount})`}
            active={onlyCustom}
            onPress={() => setOnlyCustom((v) => !v)}
          />
        ) : null}
        {MUSCLE_GROUP_FILTERS.map((g) => (
          <Chip
            key={g}
            label={g}
            active={muscle === g}
            onPress={() => setMuscle(muscle === g ? null : g)}
          />
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        keyboardShouldPersistTaps="handled"
      >
        <Chip
          label="Всички уреди"
          active={equipment === null}
          onPress={() => setEquipment(null)}
        />
        {EQUIPMENT_FILTERS.map((e) => (
          <Chip
            key={e}
            label={e}
            active={equipment === e}
            onPress={() => setEquipment(equipment === e ? null : e)}
          />
        ))}
      </ScrollView>

      <Text style={styles.count}>{filtered.length} упражнения</Text>

      {filtered.map((ex) => {
        const selected = selectedIds?.includes(ex.id) ?? false;
        return (
          <Pressable
            key={ex.id}
            onPress={() => onSelect(ex)}
            style={({ pressed }) => [
              styles.card,
              selected && styles.cardSelected,
              pressed && styles.cardPressed,
            ]}
          >
            {selectedIds ? (
              <Ionicons
                name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={selected ? COLORS.accent : COLORS.textMuted}
              />
            ) : null}
            <View style={styles.cardText}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{ex.name}</Text>
                {ex.isCustom ? (
                  <View style={styles.customTag}>
                    <Text style={styles.customTagText}>МОЕ</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.nameEn}>
                {ex.nameEn} · {ex.equipment}
              </Text>
              <View style={styles.badgeRow}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{ex.muscleGroup}</Text>
                </View>
                {ex.secondaryMuscles.slice(0, 2).map((m) => (
                  <View key={m} style={styles.badgeSoft}>
                    <Text style={styles.badgeSoftText}>{m}</Text>
                  </View>
                ))}
              </View>
            </View>
            {onInfo ? (
              <Pressable
                onPress={() => onInfo(ex)}
                hitSlop={10}
                accessibilityLabel="Анатомия и техника"
                style={styles.infoBtn}
              >
                <Ionicons name="body-outline" size={20} color={COLORS.accent} />
              </Pressable>
            ) : (
              <Ionicons
                name="chevron-forward"
                size={18}
                color={COLORS.textMuted}
              />
            )}
          </Pressable>
        );
      })}

      {filtered.length === 0 ? (
        <Text style={styles.empty}>Няма намерени упражнения.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACING.md },
  createCustomBtn: {
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  createCustomText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '800',
  },
  searchBox: {
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 15, fontWeight: '500' },
  chipRow: { gap: SPACING.sm, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  chipText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700' },
  chipTextActive: { color: COLORS.accentText },
  count: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  cardSelected: {
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.surfaceElevated,
  },
  cardPressed: { backgroundColor: COLORS.surfacePressed },
  cardText: { flex: 1, gap: 3 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  name: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  customTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.proteinMuted,
  },
  customTagText: {
    color: COLORS.protein,
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  nameEn: { color: COLORS.textMuted, fontSize: 12, fontWeight: '500' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentMuted,
  },
  badgeText: { color: COLORS.accent, fontSize: 11, fontWeight: '800' },
  badgeSoft: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
  },
  badgeSoftText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  infoBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    padding: SPACING.xl,
  },
});
