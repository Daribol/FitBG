import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTodayDate } from '../../hooks/useTodayDate';
import { COLORS, RADIUS, SPACING } from '../../theme/colors';
import type { MealType } from '../../types/fitness';
import { formatDateKeyShortBg } from '../../utils/nutritionCalculator';
import { AiMealScanTab } from './AiMealScanTab';
import { BarcodeScannerTab } from './BarcodeScannerTab';
import { ComboMealTab } from './ComboMealTab';
import { SearchFoodTab } from './SearchFoodTab';

export type AddFoodMode = 'search' | 'barcode' | 'ai' | 'combo';

const MEALS: MealType[] = ['Закуска', 'Обяд', 'Вечеря', 'Снакс'];

const MODE_OPTIONS: {
  key: AddFoodMode;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'search', label: 'Търсене', icon: 'search-outline' },
  { key: 'combo', label: 'Комбо', icon: 'layers-outline' },
  { key: 'barcode', label: 'Баркод', icon: 'barcode-outline' },
  { key: 'ai', label: 'AI', icon: 'camera-outline' },
];

interface AddFoodModalProps {
  visible: boolean;
  initialMeal: MealType;
  initialMode?: AddFoodMode;
  todayKey: string;
  onClose: () => void;
}

interface AddFoodModalBodyProps {
  initialMeal: MealType;
  initialMode: AddFoodMode;
  todayKey: string;
  onClose: () => void;
}

function AddFoodModalBody({
  initialMeal,
  initialMode,
  todayKey,
  onClose,
}: AddFoodModalBodyProps) {
  const [selectedMeal, setSelectedMeal] = useState<MealType>(initialMeal);
  const [activeMode, setActiveMode] = useState<AddFoodMode>(initialMode);
  const { todayKey: realTodayKey } = useTodayDate();
  const isHistoricalDate = todayKey !== realTodayKey;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerSubtitle}>
              ДНЕВНИК НА ХРАНЕНЕТО
              {isHistoricalDate
                ? ` · ${formatDateKeyShortBg(todayKey).toUpperCase()}`
                : ''}
            </Text>
            <Text style={styles.headerTitle}>Добави храна</Text>
          </View>
          <Pressable
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityLabel="Затвори"
          >
            <Ionicons name="close" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        {/* Meal Selector ("Закуска" / "Обяд" / "Вечеря" / "Снакс") */}
        <View style={styles.mealRow}>
          {MEALS.map((meal) => {
            const active = selectedMeal === meal;
            return (
              <Pressable
                key={meal}
                onPress={() => setSelectedMeal(meal)}
                style={[styles.mealPill, active && styles.mealPillActive]}
              >
                <Text
                  style={[
                    styles.mealPillText,
                    active && styles.mealPillTextActive,
                  ]}
                >
                  {meal}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* 3 Modes Switcher ("Търсене / Мои", "Баркод", "AI Камера") */}
        <View style={styles.modeTabsBar}>
          {MODE_OPTIONS.map((mode) => {
            const active = activeMode === mode.key;
            return (
              <Pressable
                key={mode.key}
                onPress={() => setActiveMode(mode.key)}
                style={[
                  styles.modeTabBtn,
                  active && styles.modeTabBtnActive,
                ]}
              >
                <Ionicons
                  name={mode.icon}
                  size={16}
                  color={active ? COLORS.accentText : COLORS.textSecondary}
                />
                <Text
                  style={[
                    styles.modeTabText,
                    active && styles.modeTabTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {mode.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Mode Body */}
        <View style={styles.flex}>
          {activeMode === 'search' ? (
            <SearchFoodTab
              selectedMeal={selectedMeal}
              todayKey={todayKey}
              onFoodAdded={onClose}
            />
          ) : null}

          {activeMode === 'combo' ? (
            <ComboMealTab
              selectedMeal={selectedMeal}
              todayKey={todayKey}
              onFoodAdded={onClose}
            />
          ) : null}

          {activeMode === 'barcode' ? (
            <BarcodeScannerTab
              selectedMeal={selectedMeal}
              todayKey={todayKey}
              onFoodAdded={onClose}
            />
          ) : null}

          {activeMode === 'ai' ? (
            <AiMealScanTab
              selectedMeal={selectedMeal}
              todayKey={todayKey}
              onFoodAdded={onClose}
            />
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function AddFoodModal({
  visible,
  initialMeal,
  initialMode = 'search',
  todayKey,
  onClose,
}: AddFoodModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {visible ? (
        <AddFoodModalBody
          initialMeal={initialMeal}
          initialMode={initialMode}
          todayKey={todayKey}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  headerSubtitle: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 23,
    fontWeight: '800',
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
  mealRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: SPACING.xl,
    marginBottom: SPACING.sm,
  },
  mealPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  mealPillActive: {
    backgroundColor: COLORS.accentMuted,
    borderColor: COLORS.accent,
  },
  mealPillText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  mealPillTextActive: {
    color: COLORS.accent,
    fontWeight: '800',
  },
  modeTabsBar: {
    flexDirection: 'row',
    gap: 6,
    marginHorizontal: SPACING.xl,
    marginBottom: SPACING.md,
    padding: 4,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modeTabBtn: {
    flex: 1,
    height: 40,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
  },
  modeTabBtnActive: {
    backgroundColor: COLORS.accent,
  },
  modeTabText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  modeTabTextActive: {
    color: COLORS.accentText,
    fontWeight: '800',
  },
});
