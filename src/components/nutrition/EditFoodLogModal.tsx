import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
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

import { roundMacro, STARTER_FOODS_BG } from '../../data/foods';
import { useFitnessStore } from '../../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../../theme/colors';
import type { FoodItem, FoodLog, MealType } from '../../types/fitness';
import {
  buildComboName,
  calculateComboTotals,
  createIngredientFromFood,
  foodLogToSingleIngredient,
  fromFoodLogIngredients,
  getIngredientMacros,
  MAX_COMBO_NAME_LENGTH,
  parseGrams,
  scaleSingleFoodMacros,
  toFoodLogIngredients,
  type ComboIngredient,
} from '../../utils/comboMeal';

const MEALS: MealType[] = ['Закуска', 'Обяд', 'Вечеря', 'Снакс'];
const QUICK_GRAMS = [50, 100, 150, 200, 250, 300];
const GRAM_STEP = 10;
const MAX_PICKER_RESULTS = 8;

function formatNum(value: number): string {
  return String(Math.round(value * 10) / 10);
}

interface EditFoodLogModalProps {
  log: FoodLog | null;
  onClose: () => void;
}

interface EditFoodLogBodyProps {
  log: FoodLog;
  onClose: () => void;
}

function EditFoodLogBody({ log, onClose }: EditFoodLogBodyProps) {
  const customFoods = useFitnessStore((s) => s.customFoods);
  const updateFoodLog = useFitnessStore((s) => s.updateFoodLog);
  const removeFoodLog = useFitnessStore((s) => s.removeFoodLog);

  const initialComboRows = useMemo(
    () =>
      log.ingredients && log.ingredients.length > 0
        ? fromFoodLogIngredients(log.ingredients)
        : [],
    [log.ingredients]
  );

  const initialAutoComboName = useMemo(
    () =>
      initialComboRows.length > 0 ? buildComboName(initialComboRows, '') : '',
    [initialComboRows]
  );

  const [meal, setMeal] = useState<MealType>(log.meal);
  const [isComboMode, setIsComboMode] = useState<boolean>(
    initialComboRows.length > 0
  );

  // If the stored combo meal used an auto-generated title, keep `customTitle` empty
  // so adding/removing ingredients keeps updating the title automatically unless edited.
  const [nameText, setNameText] = useState<string>(
    initialComboRows.length > 0 && log.name === initialAutoComboName
      ? ''
      : log.name
  );

  // Single-food state
  const [singleGramsText, setSingleGramsText] = useState<string>(
    String(log.grams)
  );
  const [manualMacrosOpen, setManualMacrosOpen] = useState<boolean>(false);
  const [caloriesText, setCaloriesText] = useState<string>(
    String(Math.round(log.calories))
  );
  const [proteinText, setProteinText] = useState<string>(formatNum(log.proteinG));
  const [carbsText, setCarbsText] = useState<string>(formatNum(log.carbsG));
  const [fatsText, setFatsText] = useState<string>(formatNum(log.fatsG));

  // Combo-meal state
  const [ingredients, setIngredients] =
    useState<ComboIngredient[]>(initialComboRows);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [query, setQuery] = useState<string>('');
  const rowCounter = useRef(initialComboRows.length + 1);

  const catalog = useMemo(
    () => [...customFoods, ...STARTER_FOODS_BG],
    [customFoods]
  );

  const pickerResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? catalog.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            (item.brand && item.brand.toLowerCase().includes(q)) ||
            (item.category && item.category.toLowerCase().includes(q))
        )
      : catalog;
    return matches.slice(0, MAX_PICKER_RESULTS);
  }, [catalog, query]);

  // Apply proportional scaling whenever single grams change
  const applySingleGrams = (nextRaw: string) => {
    setSingleGramsText(nextRaw);
    const parsed = parseGrams(nextRaw);
    const scaled = scaleSingleFoodMacros(log, parsed);
    setCaloriesText(String(scaled.calories));
    setProteinText(formatNum(scaled.proteinG));
    setCarbsText(formatNum(scaled.carbsG));
    setFatsText(formatNum(scaled.fatsG));
  };

  const stepSingleGrams = (delta: number) => {
    const next = Math.max(0, parseGrams(singleGramsText) + delta);
    applySingleGrams(formatNum(next));
  };

  const handleConvertToCombo = () => {
    const currentGrams = Math.max(1, Math.round(parseGrams(singleGramsText)));
    const firstRow = foodLogToSingleIngredient(
      {
        id: log.id,
        name: nameText.trim() || log.name,
        grams: currentGrams,
        calories: Math.round(parseGrams(caloriesText)),
        proteinG: roundMacro(parseGrams(proteinText)),
        carbsG: roundMacro(parseGrams(carbsText)),
        fatsG: roundMacro(parseGrams(fatsText)),
      },
      'edit-ing-1'
    );
    rowCounter.current = 2;
    setIngredients([firstRow]);
    setNameText('');
    setIsComboMode(true);
    setPickerOpen(true);
  };

  const addIngredient = (food: FoodItem) => {
    rowCounter.current += 1;
    const rowId = `edit-ing-${rowCounter.current}`;
    setIngredients((prev) => [...prev, createIngredientFromFood(food, rowId)]);
    setQuery('');
    setPickerOpen(false);
  };

  const updateIngredientGrams = (rowId: string, gramsText: string) => {
    setIngredients((prev) =>
      prev.map((item) => (item.rowId === rowId ? { ...item, gramsText } : item))
    );
  };

  const stepIngredientGrams = (rowId: string, delta: number) => {
    setIngredients((prev) =>
      prev.map((item) => {
        if (item.rowId !== rowId) return item;
        const next = Math.max(0, parseGrams(item.gramsText) + delta);
        return { ...item, gramsText: formatNum(next) };
      })
    );
  };

  const removeIngredient = (rowId: string) => {
    setIngredients((prev) => {
      const next = prev.filter((item) => item.rowId !== rowId);
      if (next.length === 0) setPickerOpen(true);
      return next;
    });
  };

  const comboTotals = useMemo(
    () => calculateComboTotals(ingredients),
    [ingredients]
  );

  const singleGramsNum = Math.round(parseGrams(singleGramsText));
  const singleCaloriesNum = Math.round(parseGrams(caloriesText));
  const singleProteinNum = roundMacro(parseGrams(proteinText));
  const singleCarbsNum = roundMacro(parseGrams(carbsText));
  const singleFatsNum = roundMacro(parseGrams(fatsText));

  const canSave = isComboMode
    ? comboTotals.grams > 0 && comboTotals.ingredientCount > 0
    : singleGramsNum > 0 && (nameText.trim().length > 0 || log.name.length > 0);

  const handleSave = () => {
    if (!canSave) return;

    if (isComboMode) {
      const finalName = buildComboName(ingredients, nameText);
      const serialized = toFoodLogIngredients(ingredients);
      updateFoodLog(log.id, {
        meal,
        name: finalName,
        grams: comboTotals.grams,
        calories: comboTotals.calories,
        proteinG: comboTotals.proteinG,
        carbsG: comboTotals.carbsG,
        fatsG: comboTotals.fatsG,
        ingredients: serialized,
      });
    } else {
      updateFoodLog(log.id, {
        meal,
        name: (nameText.trim() || log.name).slice(0, MAX_COMBO_NAME_LENGTH),
        grams: singleGramsNum,
        calories: singleCaloriesNum,
        proteinG: singleProteinNum,
        carbsG: singleCarbsNum,
        fatsG: singleFatsNum,
        ingredients: undefined,
      });
    }

    onClose();
  };

  const handleDelete = () => {
    removeFoodLog(log.id);
    onClose();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerSubtitle}>РЕДАКЦИЯ НА ЗАПИС</Text>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {isComboMode ? 'Комбинирано хранене' : 'Промени храна'}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={handleDelete}
              style={styles.deleteHeaderBtn}
              accessibilityLabel="Изтрий записа"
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

        {/* Meal Switcher */}
        <View style={styles.mealRow}>
          {MEALS.map((m) => {
            const active = meal === m;
            return (
              <Pressable
                key={m}
                onPress={() => setMeal(m)}
                style={[styles.mealPill, active && styles.mealPillActive]}
              >
                <Text
                  style={[
                    styles.mealPillText,
                    active && styles.mealPillTextActive,
                  ]}
                >
                  {m}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {isComboMode ? (
            <>
              {/* Ingredient rows */}
              {ingredients.length > 0 ? (
                <View style={styles.list}>
                  {ingredients.map((item) => {
                    const macros = getIngredientMacros(item);
                    return (
                      <View key={item.rowId} style={styles.ingredientCard}>
                        <View style={styles.ingredientTop}>
                          <View style={styles.ingredientTitleWrap}>
                            <Text
                              style={styles.ingredientName}
                              numberOfLines={2}
                            >
                              {item.name}
                            </Text>
                            <Text style={styles.ingredientMeta}>
                              {Math.round(macros.calories)} kcal · П{' '}
                              {formatNum(macros.proteinG)}г · В{' '}
                              {formatNum(macros.carbsG)}г · М{' '}
                              {formatNum(macros.fatsG)}г
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => removeIngredient(item.rowId)}
                            hitSlop={8}
                            style={styles.removeBtn}
                            accessibilityLabel={`Премахни ${item.name}`}
                          >
                            <Ionicons
                              name="trash-outline"
                              size={17}
                              color={COLORS.danger}
                            />
                          </Pressable>
                        </View>

                        <View style={styles.gramsStepperRow}>
                          <Pressable
                            onPress={() =>
                              stepIngredientGrams(item.rowId, -GRAM_STEP)
                            }
                            style={styles.stepBtn}
                            accessibilityLabel={`Намали ${item.name}`}
                          >
                            <Ionicons
                              name="remove"
                              size={18}
                              color={COLORS.text}
                            />
                          </Pressable>
                          <View style={styles.gramsInputWrap}>
                            <TextInput
                              value={item.gramsText}
                              onChangeText={(t) =>
                                updateIngredientGrams(item.rowId, t)
                              }
                              keyboardType="decimal-pad"
                              placeholder="0"
                              placeholderTextColor={COLORS.textMuted}
                              style={styles.gramsInput}
                              selectionColor={COLORS.accent}
                              maxLength={6}
                            />
                            <Text style={styles.gramsUnit}>г</Text>
                          </View>
                          <Pressable
                            onPress={() =>
                              stepIngredientGrams(item.rowId, GRAM_STEP)
                            }
                            style={styles.stepBtn}
                            accessibilityLabel={`Увеличи ${item.name}`}
                          >
                            <Ionicons
                              name="add"
                              size={18}
                              color={COLORS.text}
                            />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : null}

              {/* Add ingredient picker */}
              {pickerOpen ? (
                <View style={styles.pickerCard}>
                  <View style={styles.pickerHeader}>
                    <Text style={styles.sectionHeading}>Добави съставка</Text>
                    {ingredients.length > 0 ? (
                      <Pressable
                        onPress={() => setPickerOpen(false)}
                        hitSlop={8}
                      >
                        <Ionicons
                          name="close"
                          size={20}
                          color={COLORS.textSecondary}
                        />
                      </Pressable>
                    ) : null}
                  </View>

                  <View style={styles.searchBox}>
                    <Ionicons
                      name="search"
                      size={18}
                      color={COLORS.textMuted}
                    />
                    <TextInput
                      value={query}
                      onChangeText={setQuery}
                      placeholder="Търси храна (протеин, банан, мляко...)"
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.searchInput}
                      selectionColor={COLORS.accent}
                    />
                    {query.length > 0 ? (
                      <Pressable onPress={() => setQuery('')} hitSlop={8}>
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color={COLORS.textMuted}
                        />
                      </Pressable>
                    ) : null}
                  </View>

                  <View style={styles.resultList}>
                    {pickerResults.map((food) => (
                      <Pressable
                        key={food.id}
                        onPress={() => addIngredient(food)}
                        style={({ pressed }) => [
                          styles.resultRow,
                          pressed && styles.btnPressed,
                        ]}
                      >
                        <View style={styles.resultLeft}>
                          <Text style={styles.resultName} numberOfLines={1}>
                            {food.name}
                          </Text>
                          <Text style={styles.resultMeta}>
                            На 100 г · П {food.proteinPer100g}г · В{' '}
                            {food.carbsPer100g}г · М {food.fatsPer100g}г
                          </Text>
                        </View>
                        <Text style={styles.resultKcal}>
                          {food.caloriesPer100g}
                          <Text style={styles.resultKcalUnit}> kcal</Text>
                        </Text>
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
                  style={({ pressed }) => [
                    styles.addIngredientBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Ionicons name="add-circle" size={20} color={COLORS.accent} />
                  <Text style={styles.addIngredientText}>Добави съставка</Text>
                </Pressable>
              )}

              {/* Combo Live Totals */}
              <View style={styles.totalsCard}>
                <View style={styles.totalsHeader}>
                  <View>
                    <Text style={styles.totalsLabel}>ОБЩО ЗА ХРАНЕНЕТО</Text>
                    <Text style={styles.totalsGrams}>{comboTotals.grams} г</Text>
                  </View>
                  <View style={styles.kcalBadge}>
                    <Text style={styles.kcalValue}>{comboTotals.calories}</Text>
                    <Text style={styles.kcalUnit}>kcal</Text>
                  </View>
                </View>

                <View style={styles.macrosGrid}>
                  <View style={styles.macroBox}>
                    <Text style={[styles.macroValue, { color: COLORS.protein }]}>
                      {comboTotals.proteinG} г
                    </Text>
                    <Text style={styles.macroLabel}>Протеини</Text>
                  </View>
                  <View style={styles.macroBox}>
                    <Text style={[styles.macroValue, { color: COLORS.carbs }]}>
                      {comboTotals.carbsG} г
                    </Text>
                    <Text style={styles.macroLabel}>Въглехидр.</Text>
                  </View>
                  <View style={styles.macroBox}>
                    <Text style={[styles.macroValue, { color: COLORS.fats }]}>
                      {comboTotals.fatsG} г
                    </Text>
                    <Text style={styles.macroLabel}>Мазнини</Text>
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    Име на храненето (празно = автоматично от съставките)
                  </Text>
                  <TextInput
                    value={nameText}
                    onChangeText={setNameText}
                    placeholder={buildComboName(ingredients, '')}
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.textInput}
                    selectionColor={COLORS.accent}
                    maxLength={MAX_COMBO_NAME_LENGTH}
                  />
                </View>
              </View>
            </>
          ) : (
            /* Single-food editor */
            <>
              <View style={styles.totalsCard}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Име на храната</Text>
                  <TextInput
                    value={nameText}
                    onChangeText={setNameText}
                    placeholder={log.name}
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.textInput}
                    selectionColor={COLORS.accent}
                    maxLength={MAX_COMBO_NAME_LENGTH}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    Грамове (калориите и макросите се преизчисляват автоматично)
                  </Text>
                  <View style={styles.gramsStepperRow}>
                    <Pressable
                      onPress={() => stepSingleGrams(-GRAM_STEP)}
                      style={styles.stepBtn}
                      accessibilityLabel="Намали грамове"
                    >
                      <Ionicons name="remove" size={18} color={COLORS.text} />
                    </Pressable>
                    <View style={styles.gramsInputWrap}>
                      <TextInput
                        value={singleGramsText}
                        onChangeText={applySingleGrams}
                        keyboardType="decimal-pad"
                        placeholder="100"
                        placeholderTextColor={COLORS.textMuted}
                        style={styles.gramsInput}
                        selectionColor={COLORS.accent}
                        maxLength={6}
                      />
                      <Text style={styles.gramsUnit}>г</Text>
                    </View>
                    <Pressable
                      onPress={() => stepSingleGrams(GRAM_STEP)}
                      style={styles.stepBtn}
                      accessibilityLabel="Увеличи грамове"
                    >
                      <Ionicons name="add" size={18} color={COLORS.text} />
                    </Pressable>
                  </View>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.quickGramsRow}
                >
                  {QUICK_GRAMS.map((g) => {
                    const active = singleGramsNum === g;
                    return (
                      <Pressable
                        key={g}
                        onPress={() => applySingleGrams(String(g))}
                        style={[
                          styles.gramChip,
                          active && styles.gramChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.gramChipText,
                            active && styles.gramChipTextActive,
                          ]}
                        >
                          {g} г
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View style={styles.macrosGrid}>
                  <View style={styles.macroBox}>
                    <Text style={[styles.macroValue, { color: COLORS.calories }]}>
                      {singleCaloriesNum}
                    </Text>
                    <Text style={styles.macroLabel}>kcal</Text>
                  </View>
                  <View style={styles.macroBox}>
                    <Text style={[styles.macroValue, { color: COLORS.protein }]}>
                      {singleProteinNum} г
                    </Text>
                    <Text style={styles.macroLabel}>Протеини</Text>
                  </View>
                  <View style={styles.macroBox}>
                    <Text style={[styles.macroValue, { color: COLORS.carbs }]}>
                      {singleCarbsNum} г
                    </Text>
                    <Text style={styles.macroLabel}>Въглехидр.</Text>
                  </View>
                  <View style={styles.macroBox}>
                    <Text style={[styles.macroValue, { color: COLORS.fats }]}>
                      {singleFatsNum} г
                    </Text>
                    <Text style={styles.macroLabel}>Мазнини</Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => setManualMacrosOpen((prev) => !prev)}
                  style={styles.manualToggleRow}
                >
                  <Text style={styles.manualToggleText}>
                    Ръчна корекция на калории и макроси
                  </Text>
                  <Ionicons
                    name={manualMacrosOpen ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={COLORS.textSecondary}
                  />
                </Pressable>

                {manualMacrosOpen ? (
                  <View style={styles.manualGrid}>
                    <View style={styles.manualCol}>
                      <Text style={styles.fieldLabel}>Калории (kcal)</Text>
                      <TextInput
                        value={caloriesText}
                        onChangeText={setCaloriesText}
                        keyboardType="decimal-pad"
                        style={styles.textInput}
                        selectionColor={COLORS.accent}
                      />
                    </View>
                    <View style={styles.manualCol}>
                      <Text style={[styles.fieldLabel, { color: COLORS.protein }]}>
                        Протеини (г)
                      </Text>
                      <TextInput
                        value={proteinText}
                        onChangeText={setProteinText}
                        keyboardType="decimal-pad"
                        style={styles.textInput}
                        selectionColor={COLORS.accent}
                      />
                    </View>
                    <View style={styles.manualCol}>
                      <Text style={[styles.fieldLabel, { color: COLORS.carbs }]}>
                        Въглехидр. (г)
                      </Text>
                      <TextInput
                        value={carbsText}
                        onChangeText={setCarbsText}
                        keyboardType="decimal-pad"
                        style={styles.textInput}
                        selectionColor={COLORS.accent}
                      />
                    </View>
                    <View style={styles.manualCol}>
                      <Text style={[styles.fieldLabel, { color: COLORS.fats }]}>
                        Мазнини (г)
                      </Text>
                      <TextInput
                        value={fatsText}
                        onChangeText={setFatsText}
                        keyboardType="decimal-pad"
                        style={styles.textInput}
                        selectionColor={COLORS.accent}
                      />
                    </View>
                  </View>
                ) : null}
              </View>

              <Pressable
                onPress={handleConvertToCombo}
                style={({ pressed }) => [
                  styles.addIngredientBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Ionicons
                  name="layers-outline"
                  size={20}
                  color={COLORS.accent}
                />
                <Text style={styles.addIngredientText}>
                  + Добави съставка към това хранене
                </Text>
              </Pressable>
            </>
          )}
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <Pressable
            onPress={handleSave}
            disabled={!canSave}
            style={({ pressed }) => [
              styles.saveBtn,
              !canSave && styles.saveBtnDisabled,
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

export function EditFoodLogModal({ log, onClose }: EditFoodLogModalProps) {
  return (
    <Modal
      visible={log !== null}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {log ? <EditFoodLogBody log={log} onClose={onClose} /> : null}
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
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerSubtitle: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  deleteHeaderBtn: {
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
  mealRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: SPACING.xl,
    marginBottom: SPACING.md,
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
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxl,
    gap: SPACING.md,
  },
  list: {
    gap: SPACING.sm,
  },
  ingredientCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  ingredientTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  ingredientTitleWrap: {
    flex: 1,
    gap: 3,
  },
  ingredientName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  ingredientMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  removeBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.dangerMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gramsStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gramsInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: SPACING.md,
    height: 44,
  },
  gramsInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    paddingVertical: 0,
  },
  gramsUnit: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 6,
  },
  quickGramsRow: {
    gap: 6,
  },
  gramChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  gramChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  gramChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  gramChipTextActive: {
    color: COLORS.accentText,
  },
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
  sectionHeading: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    height: 46,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  resultList: {
    gap: SPACING.xs,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  resultLeft: {
    flex: 1,
    gap: 2,
  },
  resultName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  resultMeta: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  resultKcal: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '800',
  },
  resultKcalUnit: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  addIngredientBtn: {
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
  addIngredientText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '800',
  },
  totalsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1.5,
    borderColor: COLORS.accent,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  totalsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalsLabel: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  totalsGrams: {
    color: COLORS.text,
    fontSize: 26,
    fontWeight: '800',
  },
  kcalBadge: {
    alignItems: 'center',
    backgroundColor: COLORS.caloriesMuted,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  kcalValue: {
    color: COLORS.calories,
    fontSize: 24,
    fontWeight: '800',
  },
  kcalUnit: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  macrosGrid: {
    flexDirection: 'row',
    gap: SPACING.xs,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
  },
  macroBox: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  macroValue: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  macroLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  textInput: {
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  manualToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACING.xs,
  },
  manualToggleText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  manualGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  manualCol: {
    width: '48%',
    gap: 6,
  },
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
  saveBtnDisabled: {
    opacity: 0.4,
  },
  saveBtnText: {
    color: COLORS.accentText,
    fontSize: 15,
    fontWeight: '800',
  },
  btnPressed: {
    opacity: 0.85,
  },
});
