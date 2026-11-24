import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { EQUIPMENT_FILTERS, MUSCLE_GROUP_FILTERS } from '../data/exercises';
import { useFitnessStore } from '../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../theme/colors';
import type { EquipmentType, Exercise, MuscleGroup } from '../types/fitness';

interface Props {
  /** Tap on the card body. */
  onSelect: (exercise: Exercise) => void;
  /** Tap on the info icon (opens anatomy modal). */
  onInfo?: (exercise: Exercise) => void;
  /** When provided, shows check marks for selected exercises (pick mode). */
  selectedIds?: string[];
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
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function ExerciseLibrary({ onSelect, onInfo, selectedIds }: Props) {
  const exercises = useFitnessStore((s) => s.exercises);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [equipment, setEquipment] = useState<EquipmentType | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (muscle && ex.muscleGroup !== muscle) return false;
      if (equipment && ex.equipment !== equipment) return false;
      if (!q) return true;
      return ex.name.toLowerCase().includes(q) || ex.nameEn.toLowerCase().includes(q);
    });
  }, [exercises, query, muscle, equipment]);

  return (
    <View style={styles.wrap}>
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
        <Chip label="Всички мускули" active={muscle === null} onPress={() => setMuscle(null)} />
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
        <Chip label="Всички уреди" active={equipment === null} onPress={() => setEquipment(null)} />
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
              <Text style={styles.name}>{ex.name}</Text>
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
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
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
  cardSelected: { borderColor: COLORS.accentBorder, backgroundColor: COLORS.surfaceElevated },
  cardPressed: { backgroundColor: COLORS.surfacePressed },
  cardText: { flex: 1, gap: 3 },
  name: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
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
  badgeSoftText: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '600' },
  infoBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', padding: SPACING.xl },
});
