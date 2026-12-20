import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CircularProgress } from '../../src/components/CircularProgress';
import { MacroProgressBar } from '../../src/components/MacroProgressBar';
import {
  AddFoodModal,
  type AddFoodMode,
} from '../../src/components/nutrition/AddFoodModal';
import { EditFoodLogModal } from '../../src/components/nutrition/EditFoodLogModal';
import { NutritionDateStrip } from '../../src/components/nutrition/NutritionDateStrip';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { useTodayDate } from '../../src/hooks/useTodayDate';
import { useFitnessStore } from '../../src/store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../../src/theme/colors';
import type { FoodLog, FoodSource, MealType } from '../../src/types/fitness';
import {
  formatDateKeyShortBg,
  getDateKeyOffset,
} from '../../src/utils/nutritionCalculator';
import { formatSelectedDateHeaderBg } from '../../src/utils/nutritionCalendar';

const MEALS: {
  type: MealType;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { type: 'Закуска', icon: 'sunny-outline' },
  { type: 'Обяд', icon: 'restaurant-outline' },
  { type: 'Вечеря', icon: 'moon-outline' },
  { type: 'Снакс', icon: 'cafe-outline' },
];

const SOURCE_META: Record<
  FoodSource,
  { label: string; color: string; bg: string }
> = {
  manual: {
    label: 'Ръчно',
    color: COLORS.textSecondary,
    bg: COLORS.surface,
  },
  barcode: {
    label: 'Баркод',
    color: COLORS.accent,
    bg: COLORS.accentMuted,
  },
  ai_photo: {
    label: 'AI Камера',
    color: COLORS.protein,
    bg: COLORS.proteinMuted,
  },
};

function getSuggestedMealByHour(): MealType {
  const hour = new Date().getHours();
  if (hour < 11) return 'Закуска';
  if (hour < 16) return 'Обяд';
  if (hour < 21) return 'Вечеря';
  return 'Снакс';
}

function formatCountLabel(count: number): string {
  if (count === 1) return '1 запис';
  return `${count} записа`;
}

export default function NutritionScreen() {
  const userProfile = useFitnessStore((s) => s.profile);
  const foodLogs = useFitnessStore((s) => s.foodLogs);
  const dailyActivities = useFitnessStore((s) => s.dailyActivities);
  const removeFoodLog = useFitnessStore((s) => s.removeFoodLog);
  const copyFoodLogsFromDate = useFitnessStore((s) => s.copyFoodLogsFromDate);
  const addWater = useFitnessStore((s) => s.addWater);

  const { todayKey, todayFormatted } = useTodayDate();

  const [selectedOffset, setSelectedOffset] = useState<number>(0);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalMeal, setModalMeal] = useState<MealType>('Обяд');
  const [modalMode, setModalMode] = useState<AddFoodMode>('search');
  const [editingLog, setEditingLog] = useState<FoodLog | null>(null);

  const selectedDateInfo = useMemo(
    () => formatSelectedDateHeaderBg(selectedOffset, todayKey),
    [selectedOffset, todayKey]
  );
  const selectedDateKey = selectedDateInfo.dateKey;
  const prevDateKey = useMemo(
    () => getDateKeyOffset(selectedOffset - 1, todayKey),
    [selectedOffset, todayKey]
  );
  const prevDayShortLabel =
    selectedOffset === 0 ? 'вчера' : formatDateKeyShortBg(prevDateKey);

  const todaysLogs = useMemo(
    () => foodLogs.filter((item) => item.date === selectedDateKey),
    [foodLogs, selectedDateKey]
  );

  const prevDayLogs = useMemo(
    () => foodLogs.filter((item) => item.date === prevDateKey),
    [foodLogs, prevDateKey]
  );

  const prevDayCalories = useMemo(
    () =>
      Math.round(prevDayLogs.reduce((sum, item) => sum + item.calories, 0)),
    [prevDayLogs]
  );

  const totals = useMemo(() => {
    return todaysLogs.reduce(
      (acc, item) => ({
        calories: acc.calories + item.calories,
        proteinG: acc.proteinG + item.proteinG,
        carbsG: acc.carbsG + item.carbsG,
        fatsG: acc.fatsG + item.fatsG,
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatsG: 0 }
    );
  }, [todaysLogs]);

  const calorieGoal = userProfile.dailyCalorieGoal;
  const remainingCalories = calorieGoal - totals.calories;
  const isOverGoal = remainingCalories < 0;
  const calorieProgress =
    calorieGoal > 0 ? Math.min(1, totals.calories / calorieGoal) : 0;

  const todayWaterMl = dailyActivities[selectedDateKey]?.waterMl ?? 0;
  const waterGoalMl = Math.max(
    1500,
    Math.round((userProfile.weightKg * 35) / 100) * 100
  );
  const waterProgress =
    waterGoalMl > 0 ? Math.min(1, todayWaterMl / waterGoalMl) : 0;

  const openModal = (meal: MealType, mode: AddFoodMode = 'search') => {
    setModalMeal(meal);
    setModalMode(mode);
    setModalVisible(true);
  };

  const handleCopyFullPreviousDay = () => {
    if (prevDayLogs.length === 0) return;
    if (todaysLogs.length > 0) {
      Alert.alert(
        'Копиране на хранения',
        `Да добавя ли ${formatCountLabel(prevDayLogs.length)} (${prevDayCalories} kcal) от ${prevDayShortLabel} към текущия ден?`,
        [
          { text: 'Отказ', style: 'cancel' },
          {
            text: 'Копирай',
            onPress: () => copyFoodLogsFromDate(prevDateKey, selectedDateKey),
          },
        ]
      );
      return;
    }
    copyFoodLogsFromDate(prevDateKey, selectedDateKey);
  };

  const headerSubtitleDate =
    selectedOffset === 0 ? todayFormatted : selectedDateInfo.primary;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Хранене"
        subtitle={`${headerSubtitleDate} · Цел ${calorieGoal} kcal`}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <NutritionDateStrip
          foodLogs={foodLogs}
          todayKey={todayKey}
          selectedOffset={selectedOffset}
          calorieGoal={calorieGoal}
          onSelectOffset={setSelectedOffset}
        />

        {/* Yazio-style Daily Calorie & Macro Progress Card */}
        <View style={styles.summaryCard}>
          <View style={styles.calorieHeroRow}>
            <View style={styles.calorieStatCol}>
              <Text style={styles.statValue}>
                {Math.round(totals.calories)}
              </Text>
              <Text style={styles.statLabel}>Приети kcal</Text>
            </View>

            <CircularProgress
              size={136}
              strokeWidth={11}
              progress={calorieProgress}
              color={isOverGoal ? COLORS.danger : COLORS.accent}
            >
              <Text
                style={[
                  styles.ringBigNumber,
                  isOverGoal && { color: COLORS.danger },
                ]}
              >
                {Math.abs(Math.round(remainingCalories))}
              </Text>
              <Text style={styles.ringCaption}>
                {isOverGoal ? 'kcal над целта' : 'остават kcal'}
              </Text>
            </CircularProgress>

            <View style={styles.calorieStatCol}>
              <Text style={styles.statValue}>{calorieGoal}</Text>
              <Text style={styles.statLabel}>Цел kcal</Text>
            </View>
          </View>

          {/* Linear progress bar with percentage */}
          <View style={styles.calorieBarWrap}>
            <View style={styles.calorieBarTrack}>
              <View
                style={[
                  styles.calorieBarFill,
                  {
                    width: `${Math.round(calorieProgress * 100)}%`,
                    backgroundColor: isOverGoal ? COLORS.danger : COLORS.accent,
                  },
                ]}
              />
            </View>
            <Text style={styles.calorieBarPct}>
              {calorieGoal > 0
                ? `${Math.round((totals.calories / calorieGoal) * 100)}% от дневната цел`
                : '0%'}
            </Text>
          </View>

          <View style={styles.divider} />

          {/* 3 Bulgarian Macro Progress Bars */}
          <View style={styles.macroList}>
            <MacroProgressBar
              label="Протеини (г)"
              currentG={totals.proteinG}
              goalG={userProfile.proteinGoalG}
              color={COLORS.protein}
            />
            <MacroProgressBar
              label="Въглехидрати (г)"
              currentG={totals.carbsG}
              goalG={userProfile.carbsGoalG}
              color={COLORS.carbs}
            />
            <MacroProgressBar
              label="Мазнини (г)"
              currentG={totals.fatsG}
              goalG={userProfile.fatsGoalG}
              color={COLORS.fats}
            />
          </View>
        </View>

        {/* Quick 3-Mode Entry Strip */}
        <View style={styles.quickModesRow}>
          <Pressable
            onPress={() => openModal(getSuggestedMealByHour(), 'search')}
            style={({ pressed }) => [
              styles.modeCardPrimary,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons name="search" size={20} color={COLORS.accentText} />
            <Text style={styles.modeTitlePrimary}>Търсене / Мои</Text>
            <Text style={styles.modeSubPrimary}>Каталог и ръчно</Text>
          </Pressable>

          <Pressable
            onPress={() => openModal(getSuggestedMealByHour(), 'barcode')}
            style={({ pressed }) => [
              styles.modeCard,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons name="barcode-outline" size={21} color={COLORS.accent} />
            <Text style={styles.modeTitle}>Баркод</Text>
            <Text style={styles.modeSub}>Скенер</Text>
          </Pressable>

          <Pressable
            onPress={() => openModal(getSuggestedMealByHour(), 'ai')}
            style={({ pressed }) => [
              styles.modeCard,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons name="camera-outline" size={21} color={COLORS.protein} />
            <Text style={styles.modeTitle}>AI Камера</Text>
            <Text style={styles.modeSub}>По снимка</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => openModal(getSuggestedMealByHour(), 'combo')}
          style={({ pressed }) => [
            styles.comboEntryCard,
            pressed && styles.btnPressed,
          ]}
          accessibilityLabel="Създай комбинирано хранене"
        >
          <View style={styles.comboEntryIconBox}>
            <Ionicons name="layers-outline" size={20} color={COLORS.accent} />
          </View>
          <View style={styles.comboEntryTextWrap}>
            <Text style={styles.comboEntryTitle}>Комбинирано хранене</Text>
            <Text style={styles.comboEntrySub}>
              Няколко храни в едно, напр. овесени ядки + протеин
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={COLORS.textMuted}
          />
        </Pressable>

        {/* Water Intake Widget */}
        <View style={styles.waterCard}>
          <View style={styles.waterHeader}>
            <View style={styles.waterTitleRow}>
              <View style={styles.waterIconBox}>
                <Ionicons name="water" size={18} color={COLORS.water} />
              </View>
              <View>
                <Text style={styles.waterTitle}>Прием на вода</Text>
                <Text style={styles.waterSub}>
                  {todayWaterMl} / {waterGoalMl} мл (
                  {(todayWaterMl / 1000).toFixed(2)} л)
                </Text>
              </View>
            </View>

            <View style={styles.waterPctBadge}>
              <Text style={styles.waterPctText}>
                {Math.round(waterProgress * 100)}%
              </Text>
            </View>
          </View>

          <View style={styles.waterTrack}>
            <View
              style={[
                styles.waterFill,
                { width: `${Math.round(waterProgress * 100)}%` },
              ]}
            />
          </View>

          <View style={styles.waterButtonsRow}>
            <Pressable
              onPress={() => addWater(-250, selectedDateKey)}
              disabled={todayWaterMl <= 0}
              style={({ pressed }) => [
                styles.waterMinusBtn,
                todayWaterMl <= 0 && styles.btnDisabled,
                pressed && styles.btnPressed,
              ]}
              accessibilityLabel="Намали вода с 250 мл"
            >
              <Ionicons
                name="remove"
                size={16}
                color={COLORS.textSecondary}
              />
            </Pressable>

            <Pressable
              onPress={() => addWater(250, selectedDateKey)}
              style={({ pressed }) => [
                styles.waterQuickBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <Ionicons name="water-outline" size={16} color={COLORS.water} />
              <Text style={styles.waterQuickBtnText}>+250 мл</Text>
            </Pressable>

            <Pressable
              onPress={() => addWater(500, selectedDateKey)}
              style={({ pressed }) => [
                styles.waterQuickBtnStrong,
                pressed && styles.btnPressed,
              ]}
            >
              <Ionicons name="water" size={16} color={COLORS.accentText} />
              <Text style={styles.waterQuickBtnStrongText}>+500 мл</Text>
            </Pressable>
          </View>
        </View>

        {/* Copy Full Day from Yesterday / Previous Day */}
        {prevDayLogs.length > 0 ? (
          <Pressable
            onPress={handleCopyFullPreviousDay}
            style={({ pressed }) => [
              styles.copyDayCard,
              pressed && styles.btnPressed,
            ]}
            accessibilityLabel={`Копирай всички ястия от ${prevDayShortLabel}`}
          >
            <View style={styles.copyDayIconBox}>
              <Ionicons name="copy-outline" size={18} color={COLORS.protein} />
            </View>
            <View style={styles.copyDayTextCol}>
              <Text style={styles.copyDayTitle}>
                Копирай всички от {prevDayShortLabel}
              </Text>
              <Text style={styles.copyDaySub}>
                {formatCountLabel(prevDayLogs.length)} · {prevDayCalories} kcal
              </Text>
            </View>
            <View style={styles.copyDayBadge}>
              <Text style={styles.copyDayBadgeText}>Копирай</Text>
            </View>
          </Pressable>
        ) : null}

        {/* 4 Meal Sections: "Закуска", "Обяд", "Вечеря", "Снакс" */}
        {MEALS.map(({ type: meal, icon }) => {
          const mealItems = todaysLogs.filter((item) => item.meal === meal);
          const mealCalories = mealItems.reduce(
            (sum, item) => sum + item.calories,
            0
          );
          const mealProtein = mealItems.reduce(
            (sum, item) => sum + item.proteinG,
            0
          );
          const prevMealItems = prevDayLogs.filter(
            (item) => item.meal === meal
          );
          const prevMealCalories = Math.round(
            prevMealItems.reduce((sum, item) => sum + item.calories, 0)
          );

          return (
            <View key={meal} style={styles.mealCard}>
              <View style={styles.mealHeader}>
                <View style={styles.mealHeaderLeft}>
                  <View style={styles.mealIconWrap}>
                    <Ionicons name={icon} size={18} color={COLORS.accent} />
                  </View>
                  <View>
                    <Text style={styles.mealTitle}>{meal}</Text>
                    <Text style={styles.mealMeta}>
                      {formatCountLabel(mealItems.length)} ·{' '}
                      {Math.round(mealCalories)} kcal
                      {mealItems.length > 0
                        ? ` · П ${Math.round(mealProtein)}г`
                        : ''}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => openModal(meal, 'search')}
                  style={({ pressed }) => [
                    styles.mealAddBtn,
                    pressed && styles.btnPressed,
                  ]}
                  accessibilityLabel={`Добави храна в ${meal}`}
                >
                  <Text style={styles.mealAddBtnText}>+ Добави</Text>
                </Pressable>
              </View>

              {prevMealItems.length > 0 ? (
                <Pressable
                  onPress={() =>
                    copyFoodLogsFromDate(prevDateKey, selectedDateKey, meal)
                  }
                  style={({ pressed }) => [
                    styles.copyMealRow,
                    pressed && styles.btnPressed,
                  ]}
                  accessibilityLabel={`Копирай ${meal.toLowerCase()} от ${prevDayShortLabel}`}
                >
                  <Ionicons
                    name="copy-outline"
                    size={14}
                    color={COLORS.protein}
                  />
                  <Text style={styles.copyMealText} numberOfLines={1}>
                    Копирай от {prevDayShortLabel} (
                    {formatCountLabel(prevMealItems.length)} ·{' '}
                    {prevMealCalories} kcal)
                  </Text>
                </Pressable>
              ) : null}

              {mealItems.length === 0 ? (
                <Text style={styles.mealEmpty}>
                  Няма записани храни за {meal.toLowerCase()}
                </Text>
              ) : (
                <View style={styles.mealItemsList}>
                  {mealItems.map((item) => {
                    const isCombo = Boolean(
                      item.ingredients && item.ingredients.length > 0
                    );
                    const src = isCombo
                      ? {
                          label: `Комбо · ${item.ingredients?.length ?? 0}`,
                          color: COLORS.accent,
                          bg: COLORS.accentMuted,
                        }
                      : SOURCE_META[item.source];
                    return (
                      <View key={item.id} style={styles.foodRow}>
                        <Pressable
                          onPress={() => setEditingLog(item)}
                          style={({ pressed }) => [
                            styles.foodInfo,
                            pressed && styles.btnPressed,
                          ]}
                          accessibilityLabel={`Редактирай ${item.name}`}
                        >
                          <View style={styles.foodNameRow}>
                            <Text style={styles.foodName} numberOfLines={1}>
                              {item.name}
                            </Text>
                            <View
                              style={[
                                styles.sourceTag,
                                { backgroundColor: src.bg },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.sourceTagText,
                                  { color: src.color },
                                ]}
                              >
                                {src.label}
                              </Text>
                            </View>
                          </View>

                          <Text style={styles.foodMacrosText}>
                            {item.grams} г · П {Math.round(item.proteinG)}г · В{' '}
                            {Math.round(item.carbsG)}г · М{' '}
                            {Math.round(item.fatsG)}г
                          </Text>

                          {isCombo && item.ingredients ? (
                            <Text
                              style={styles.foodIngredientsHint}
                              numberOfLines={1}
                            >
                              {item.ingredients
                                .map((ing) => `${ing.name.split('(')[0].trim()} ${ing.grams}г`)
                                .join(' · ')}
                            </Text>
                          ) : null}
                        </Pressable>

                        <View style={styles.foodRight}>
                          <Pressable
                            onPress={() => setEditingLog(item)}
                            hitSlop={6}
                            style={styles.kcalEditWrap}
                          >
                            <Text style={styles.foodKcal}>
                              {Math.round(item.calories)}
                              <Text style={styles.foodKcalUnit}> kcal</Text>
                            </Text>
                            <Ionicons
                              name="create-outline"
                              size={15}
                              color={COLORS.textSecondary}
                            />
                          </Pressable>
                          <Pressable
                            onPress={() => removeFoodLog(item.id)}
                            hitSlop={8}
                            style={styles.deleteBtn}
                            accessibilityLabel={`Изтрий ${item.name}`}
                          >
                            <Ionicons
                              name="trash-outline"
                              size={16}
                              color={COLORS.textMuted}
                            />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>

      <AddFoodModal
        visible={modalVisible}
        initialMeal={modalMeal}
        initialMode={modalMode}
        todayKey={selectedDateKey}
        onClose={() => setModalVisible(false)}
      />

      <EditFoodLogModal
        log={editingLog}
        onClose={() => setEditingLog(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.md,
  },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  calorieHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  calorieStatCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  statLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  ringBigNumber: {
    color: COLORS.text,
    fontSize: 26,
    fontWeight: '900',
  },
  ringCaption: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  calorieBarWrap: {
    gap: 6,
  },
  calorieBarTrack: {
    height: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  calorieBarFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
  },
  calorieBarPct: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'right',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  macroList: {
    gap: SPACING.sm,
  },
  quickModesRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  modeCardPrimary: {
    flex: 1.25,
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    gap: 3,
  },
  modeTitlePrimary: {
    color: COLORS.accentText,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  modeSubPrimary: {
    color: '#1E293B',
    fontSize: 11,
    fontWeight: '600',
  },
  modeCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 3,
  },
  modeTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  modeSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  comboEntryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.md,
  },
  comboEntryIconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  comboEntryTextWrap: {
    flex: 1,
    gap: 2,
  },
  comboEntryTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  comboEntrySub: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  waterCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  waterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  waterTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  waterIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.waterMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  waterSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  waterPctBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.waterMuted,
  },
  waterPctText: {
    color: COLORS.water,
    fontSize: 12,
    fontWeight: '800',
  },
  waterTrack: {
    height: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  waterFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.water,
  },
  waterButtonsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  waterMinusBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterQuickBtn: {
    flex: 1,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.waterMuted,
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  waterQuickBtnText: {
    color: COLORS.water,
    fontSize: 14,
    fontWeight: '800',
  },
  waterQuickBtnStrong: {
    flex: 1,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.water,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  waterQuickBtnStrongText: {
    color: COLORS.accentText,
    fontSize: 14,
    fontWeight: '800',
  },
  copyDayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },
  copyDayIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.proteinMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyDayTextCol: {
    flex: 1,
    gap: 1,
  },
  copyDayTitle: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '800',
  },
  copyDaySub: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  copyDayBadge: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.proteinMuted,
  },
  copyDayBadgeText: {
    color: COLORS.protein,
    fontSize: 12,
    fontWeight: '800',
  },
  copyMealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.proteinMuted,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.28)',
  },
  copyMealText: {
    color: COLORS.protein,
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  mealCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  mealHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  mealHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  mealIconWrap: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
  },
  mealMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  mealAddBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  mealAddBtnText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '800',
  },
  mealEmpty: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontStyle: 'italic',
    marginTop: 2,
  },
  mealItemsList: {
    gap: SPACING.sm,
    marginTop: 4,
  },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  foodInfo: {
    flex: 1,
    gap: 4,
  },
  foodNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  foodName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  sourceTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sourceTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  foodMacrosText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  foodIngredientsHint: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  foodRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  kcalEditWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  foodKcal: {
    color: COLORS.accent,
    fontSize: 15,
    fontWeight: '800',
  },
  foodKcalUnit: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  deleteBtn: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    opacity: 0.85,
  },
  btnDisabled: {
    opacity: 0.35,
  },
});
