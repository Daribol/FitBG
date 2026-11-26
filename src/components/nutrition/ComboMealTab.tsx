import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { STARTER_FOODS_BG } from '../../data/foods';
import { useFitnessStore } from '../../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../../theme/colors';
import type { FoodItem, MealType } from '../../types/fitness';
import {
  buildComboName,
  calculateComboTotals,
  createIngredientFromFood,
  getIngredientMacros,
  MAX_COMBO_NAME_LENGTH,
  parseGrams,
  toFoodLogIngredients,
  type ComboIngredient,
} from '../../utils/comboMeal';

interface ComboMealTabProps {
  selectedMeal: MealType;
  todayKey: string;
  onFoodAdded: () => void;
}

const GRAM_STEP = 10;
const MAX_PICKER_RESULTS = 8;

function formatGramsText(value: number): string {
  return String(Math.round(value * 10) / 10);
}

export function ComboMealTab({
  selectedMeal,
  todayKey,
  onFoodAdded,
}: ComboMealTabProps) {
  const customFoods = useFitnessStore((s) => s.customFoods);
  const addFoodLog = useFitnessStore((s) => s.addFoodLog);
  const addCustomFood = useFitnessStore((s) => s.addCustomFood);

  const [ingredients, setIngredients] = useState<ComboIngredient[]>([]);
  const [pickerOpen, setPickerOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [mealName, setMealName] = useState('');
  const [saveToMyFoods, setSaveToMyFoods] = useState(false);
  const rowCounter = useRef(0);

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

  const totals = useMemo(() => calculateComboTotals(ingredients), [ingredients]);
  const canSubmit = totals.grams > 0 && totals.ingredientCount > 0;

  const addIngredient = (food: FoodItem) => {
    rowCounter.current += 1;
    const rowId = `combo-row-${rowCounter.current}`;
    setIngredients((prev) => [...prev, createIngredientFromFood(food, rowId)]);
    setQuery('');
    setPickerOpen(false);
  };

  const updateGrams = (rowId: string, gramsText: string) => {
    setIngredients((prev) =>
      prev.map((item) => (item.rowId === rowId ? { ...item, gramsText } : item))
    );
  };

  const stepGrams = (rowId: string, delta: number) => {
    setIngredients((prev) =>
      prev.map((item) => {
        if (item.rowId !== rowId) return item;
        const next = Math.max(0, parseGrams(item.gramsText) + delta);
        return { ...item, gramsText: formatGramsText(next) };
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

  const handleSubmit = () => {
    if (!canSubmit) return;
    const name = buildComboName(ingredients, mealName);

    if (saveToMyFoods && totals.per100g) {
      addCustomFood({
        name,
        category: 'Добавки и други',
        caloriesPer100g: totals.per100g.caloriesPer100g,
        proteinPer100g: totals.per100g.proteinPer100g,
        carbsPer100g: totals.per100g.carbsPer100g,
        fatsPer100g: totals.per100g.fatsPer100g,
        defaultGrams: totals.grams,
      });
    }

    addFoodLog({
      date: todayKey,
      meal: selectedMeal,
      name,
      grams: totals.grams,
      calories: totals.calories,
      proteinG: totals.proteinG,
      carbsG: totals.carbsG,
      fatsG: totals.fatsG,
      source: 'manual',
      ingredients: toFoodLogIngredients(ingredients),
    });

    onFoodAdded();
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.introCard}>
        <Ionicons name="layers-outline" size={20} color={COLORS.accent} />
        <Text style={styles.introText}>
          Комбинирай няколко храни в едно хранене (напр. овесени ядки +
          протеин на прах). Общото тегло и макросите се преизчисляват
          автоматично.
        </Text>
      </View>

      {/* Ingredient rows */}
      {ingredients.length > 0 ? (
        <View style={styles.list}>
          {ingredients.map((item) => {
            const macros = getIngredientMacros(item);
            return (
              <View key={item.rowId} style={styles.ingredientCard}>
                <View style={styles.ingredientTop}>
                  <View style={styles.ingredientTitleWrap}>
                    <Text style={styles.ingredientName} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={styles.ingredientMeta}>
                      {Math.round(macros.calories)} kcal · П{' '}
                      {Math.round(macros.proteinG * 10) / 10}г · В{' '}
                      {Math.round(macros.carbsG * 10) / 10}г · М{' '}
                      {Math.round(macros.fatsG * 10) / 10}г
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

                <View style={styles.gramsRow}>
                  <Pressable
                    onPress={() => stepGrams(item.rowId, -GRAM_STEP)}
                    style={styles.stepBtn}
                    accessibilityLabel={`Намали ${item.name}`}
                  >
                    <Ionicons name="remove" size={18} color={COLORS.text} />
                  </Pressable>
                  <View style={styles.gramsInputWrap}>
                    <TextInput
                      value={item.gramsText}
                      onChangeText={(text) => updateGrams(item.rowId, text)}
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
                    onPress={() => stepGrams(item.rowId, GRAM_STEP)}
                    style={styles.stepBtn}
                    accessibilityLabel={`Увеличи ${item.name}`}
                  >
                    <Ionicons name="add" size={18} color={COLORS.text} />
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      {/* Ingredient picker */}
      {pickerOpen ? (
        <View style={styles.pickerCard}>
          <View style={styles.pickerHeader}>
            <Text style={styles.sectionHeading}>
              {ingredients.length === 0
                ? 'Избери първата съставка'
                : 'Добави съставка'}
            </Text>
            {ingredients.length > 0 ? (
              <Pressable onPress={() => setPickerOpen(false)} hitSlop={8}>
                <Ionicons
                  name="close"
                  size={20}
                  color={COLORS.textSecondary}
                />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={COLORS.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Търси (овесени ядки, протеин, банан...)"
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

          {pickerResults.length === 0 ? (
            <Text style={styles.emptyText}>
              Няма намерени храни. Новите храни се създават от раздел „Търсене“
              → „+ Ръчен / Нова“ и после се появяват тук.
            </Text>
          ) : (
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
          )}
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

      {/* Live totals */}
      {ingredients.length > 0 ? (
        <View style={styles.totalsCard}>
          <View style={styles.totalsHeader}>
            <View>
              <Text style={styles.totalsLabel}>ОБЩО ЗА ХРАНЕНЕТО</Text>
              <Text style={styles.totalsGrams}>{totals.grams} г</Text>
            </View>
            <View style={styles.kcalBadge}>
              <Text style={styles.kcalValue}>{totals.calories}</Text>
              <Text style={styles.kcalUnit}>kcal</Text>
            </View>
          </View>

          <View style={styles.macrosGrid}>
            <View style={styles.macroBox}>
              <Text style={[styles.macroValue, { color: COLORS.protein }]}>
                {totals.proteinG} г
              </Text>
              <Text style={styles.macroLabel}>Протеини</Text>
            </View>
            <View style={styles.macroBox}>
              <Text style={[styles.macroValue, { color: COLORS.carbs }]}>
                {totals.carbsG} г
              </Text>
              <Text style={styles.macroLabel}>Въглехидр.</Text>
            </View>
            <View style={styles.macroBox}>
              <Text style={[styles.macroValue, { color: COLORS.fats }]}>
                {totals.fatsG} г
              </Text>
              <Text style={styles.macroLabel}>Мазнини</Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Име на храненето (по избор)</Text>
            <TextInput
              value={mealName}
              onChangeText={setMealName}
              placeholder={buildComboName(ingredients, '')}
              placeholderTextColor={COLORS.textMuted}
              style={styles.textInput}
              selectionColor={COLORS.accent}
              maxLength={MAX_COMBO_NAME_LENGTH}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={styles.switchTitle}>Запази в „Мои храни“</Text>
              <Text style={styles.switchSub}>
                Използвай същата комбинация отново с едно докосване
              </Text>
            </View>
            <Switch
              value={saveToMyFoods}
              onValueChange={setSaveToMyFoods}
              trackColor={{ false: COLORS.border, true: COLORS.accentBorder }}
              thumbColor={saveToMyFoods ? COLORS.accent : COLORS.textSecondary}
            />
          </View>

          <Pressable
            onPress={handleSubmit}
            disabled={!canSubmit}
            style={({ pressed }) => [
              styles.primaryBtn,
              !canSubmit && styles.primaryBtnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons
              name="checkmark-circle"
              size={20}
              color={COLORS.accentText}
            />
            <Text style={styles.primaryBtnText}>Добави в {selectedMeal}</Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.md,
  },
  introCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    backgroundColor: COLORS.accentMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.md,
  },
  introText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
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
  gramsRow: {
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
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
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
    fontSize: 16,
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  switchTextWrap: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  switchSub: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  primaryBtn: {
    height: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  primaryBtnDisabled: {
    opacity: 0.4,
  },
  primaryBtnText: {
    color: COLORS.accentText,
    fontSize: 15,
    fontWeight: '800',
  },
  btnPressed: {
    opacity: 0.85,
  },
});
