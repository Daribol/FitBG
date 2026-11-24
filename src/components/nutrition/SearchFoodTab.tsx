import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  calculateMacrosForGrams,
  FOOD_CATEGORIES_BG,
  roundMacro,
  STARTER_FOODS_BG,
} from '../../data/foods';
import { useFitnessStore } from '../../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../../theme/colors';
import type { FoodCategoryBg, FoodItem, MealType } from '../../types/fitness';

interface SearchFoodTabProps {
  selectedMeal: MealType;
  todayKey: string;
  onFoodAdded: () => void;
}

type SubView = 'catalog' | 'my_foods' | 'manual';

const QUICK_GRAMS = [50, 100, 150, 200, 250, 300];

function parseDec(value: string): number {
  const cleaned = value.replace(',', '.').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.max(0, num) : 0;
}

export function SearchFoodTab({
  selectedMeal,
  todayKey,
  onFoodAdded,
}: SearchFoodTabProps) {
  const customFoods = useFitnessStore((s) => s.customFoods);
  const addFoodLog = useFitnessStore((s) => s.addFoodLog);
  const addCustomFood = useFitnessStore((s) => s.addCustomFood);
  const removeCustomFood = useFitnessStore((s) => s.removeCustomFood);

  const [subView, setSubView] = useState<SubView>('catalog');
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    FoodCategoryBg | 'Всички'
  >('Всички');

  // Selected catalog/custom food for gram calculation
  const [selectedItem, setSelectedItem] = useState<FoodItem | null>(null);
  const [portionGrams, setPortionGrams] = useState('150');

  // Manual entry / Create Custom Food form state
  const [manualName, setManualName] = useState('');
  const [manualGrams, setManualGrams] = useState('100');
  const [manualCalories, setManualCalories] = useState('');
  const [manualProtein, setManualProtein] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualFats, setManualFats] = useState('');
  const [saveToMyFoods, setSaveToMyFoods] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const combinedCatalog = useMemo(
    () => [...customFoods, ...STARTER_FOODS_BG],
    [customFoods]
  );

  const filteredFoods = useMemo(() => {
    const sourceList = subView === 'my_foods' ? customFoods : combinedCatalog;
    const q = query.trim().toLowerCase();

    return sourceList.filter((item) => {
      if (
        subView === 'catalog' &&
        selectedCategory !== 'Всички' &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.brand && item.brand.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q))
      );
    });
  }, [subView, customFoods, combinedCatalog, selectedCategory, query]);

  const selectFoodItem = (item: FoodItem) => {
    setSelectedItem(item);
    setPortionGrams(String(item.defaultGrams ?? 100));
    setFeedbackMsg(null);
  };

  const calculatedPortion = useMemo(() => {
    if (!selectedItem) return null;
    return calculateMacrosForGrams(selectedItem, parseDec(portionGrams));
  }, [selectedItem, portionGrams]);

  const handleLogSelectedFood = () => {
    if (!selectedItem || !calculatedPortion || calculatedPortion.grams <= 0) {
      return;
    }

    addFoodLog({
      date: todayKey,
      meal: selectedMeal,
      name: selectedItem.name,
      grams: calculatedPortion.grams,
      calories: calculatedPortion.calories,
      proteinG: calculatedPortion.proteinG,
      carbsG: calculatedPortion.carbsG,
      fatsG: calculatedPortion.fatsG,
      source: 'manual',
    });

    onFoodAdded();
  };

  const manualCanSubmit = useMemo(() => {
    const nameOk = manualName.trim().length > 0;
    const gramsNum = parseDec(manualGrams);
    const calNum = parseDec(manualCalories);
    const macroKcal =
      parseDec(manualProtein) * 4 +
      parseDec(manualCarbs) * 4 +
      parseDec(manualFats) * 9;
    return nameOk && gramsNum > 0 && (calNum > 0 || macroKcal > 0);
  }, [
    manualName,
    manualGrams,
    manualCalories,
    manualProtein,
    manualCarbs,
    manualFats,
  ]);

  const handleSaveOnlyToMyFoods = () => {
    if (!manualCanSubmit) return;
    const gramsNum = Math.max(1, parseDec(manualGrams));
    const p = parseDec(manualProtein);
    const c = parseDec(manualCarbs);
    const f = parseDec(manualFats);
    const rawCal = parseDec(manualCalories);
    const cal = rawCal > 0 ? rawCal : p * 4 + c * 4 + f * 9;
    const scaleTo100 = 100 / gramsNum;

    const created = addCustomFood({
      name: manualName.trim(),
      category: 'Добавки и други',
      caloriesPer100g: Math.round(cal * scaleTo100),
      proteinPer100g: roundMacro(p * scaleTo100),
      carbsPer100g: roundMacro(c * scaleTo100),
      fatsPer100g: roundMacro(f * scaleTo100),
      defaultGrams: Math.round(gramsNum),
    });

    setManualName('');
    setManualGrams('100');
    setManualCalories('');
    setManualProtein('');
    setManualCarbs('');
    setManualFats('');
    setSubView('my_foods');
    setSelectedItem(created);
    setPortionGrams(String(created.defaultGrams ?? 100));
    setFeedbackMsg(`"${created.name}" е запазена в Мои храни.`);
  };

  const handleManualLogAndOptionalSave = () => {
    if (!manualCanSubmit) return;
    const trimmed = manualName.trim();
    const gramsNum = Math.max(1, Math.round(parseDec(manualGrams)));
    const p = roundMacro(parseDec(manualProtein));
    const c = roundMacro(parseDec(manualCarbs));
    const f = roundMacro(parseDec(manualFats));
    const rawCal = parseDec(manualCalories);
    const cal = Math.round(rawCal > 0 ? rawCal : p * 4 + c * 4 + f * 9);

    if (saveToMyFoods) {
      const scaleTo100 = 100 / gramsNum;
      addCustomFood({
        name: trimmed,
        category: 'Добавки и други',
        caloriesPer100g: Math.round(cal * scaleTo100),
        proteinPer100g: roundMacro(p * scaleTo100),
        carbsPer100g: roundMacro(c * scaleTo100),
        fatsPer100g: roundMacro(f * scaleTo100),
        defaultGrams: gramsNum,
      });
    }

    addFoodLog({
      date: todayKey,
      meal: selectedMeal,
      name: trimmed,
      grams: gramsNum,
      calories: cal,
      proteinG: p,
      carbsG: c,
      fatsG: f,
      source: 'manual',
    });

    onFoodAdded();
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Sub-mode switcher: Каталог / Мои храни / Ръчен запис */}
      <View style={styles.subTabsRow}>
        <Pressable
          onPress={() => setSubView('catalog')}
          style={[
            styles.subTab,
            subView === 'catalog' && styles.subTabActive,
          ]}
        >
          <Text
            style={[
              styles.subTabText,
              subView === 'catalog' && styles.subTabTextActive,
            ]}
          >
            Каталог ({combinedCatalog.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setSubView('my_foods')}
          style={[
            styles.subTab,
            subView === 'my_foods' && styles.subTabActive,
          ]}
        >
          <Text
            style={[
              styles.subTabText,
              subView === 'my_foods' && styles.subTabTextActive,
            ]}
          >
            Мои храни ({customFoods.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setSelectedItem(null);
            setSubView('manual');
          }}
          style={[
            styles.subTab,
            subView === 'manual' && styles.subTabActive,
          ]}
        >
          <Text
            style={[
              styles.subTabText,
              subView === 'manual' && styles.subTabTextActive,
            ]}
          >
            + Ръчен / Нова
          </Text>
        </Pressable>
      </View>

      {feedbackMsg ? (
        <View style={styles.feedbackBanner}>
          <Ionicons name="checkmark-circle" size={18} color={COLORS.accent} />
          <Text style={styles.feedbackText}>{feedbackMsg}</Text>
        </View>
      ) : null}

      {/* Selected Food Portion Calculator Card */}
      {selectedItem && subView !== 'manual' ? (
        <View style={styles.calculatorCard}>
          <View style={styles.calcHeader}>
            <View style={styles.calcTitleWrap}>
              <Text style={styles.calcLabel}>ИЗБРАНА ХРАНА</Text>
              <Text style={styles.calcFoodName}>{selectedItem.name}</Text>
              <Text style={styles.calcPer100}>
                На 100 г: {selectedItem.caloriesPer100g} kcal · П{' '}
                {selectedItem.proteinPer100g}г · В {selectedItem.carbsPer100g}г
                · М {selectedItem.fatsPer100g}г
              </Text>
            </View>
            <Pressable
              onPress={() => setSelectedItem(null)}
              hitSlop={8}
              style={styles.calcCloseBtn}
              accessibilityLabel="Затвори избраната храна"
            >
              <Ionicons name="close" size={18} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.gramsRow}>
            <Text style={styles.gramsFieldLabel}>Грамове</Text>
            <View style={styles.gramsInputWrap}>
              <TextInput
                value={portionGrams}
                onChangeText={setPortionGrams}
                keyboardType="decimal-pad"
                placeholder="100"
                placeholderTextColor={COLORS.textMuted}
                style={styles.gramsInput}
                selectionColor={COLORS.accent}
              />
              <Text style={styles.gramsUnit}>г</Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickGramsRow}
          >
            {QUICK_GRAMS.map((g) => {
              const active = Math.round(parseDec(portionGrams)) === g;
              return (
                <Pressable
                  key={g}
                  onPress={() => setPortionGrams(String(g))}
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

          {calculatedPortion ? (
            <View style={styles.liveMacrosGrid}>
              <View style={styles.liveMacroBox}>
                <Text style={styles.liveMacroValue}>
                  {calculatedPortion.calories}
                </Text>
                <Text style={styles.liveMacroLabel}>kcal</Text>
              </View>
              <View style={styles.liveMacroBox}>
                <Text style={[styles.liveMacroValue, { color: COLORS.protein }]}>
                  {calculatedPortion.proteinG} г
                </Text>
                <Text style={styles.liveMacroLabel}>Протеини</Text>
              </View>
              <View style={styles.liveMacroBox}>
                <Text style={[styles.liveMacroValue, { color: COLORS.carbs }]}>
                  {calculatedPortion.carbsG} г
                </Text>
                <Text style={styles.liveMacroLabel}>Въглехидр.</Text>
              </View>
              <View style={styles.liveMacroBox}>
                <Text style={[styles.liveMacroValue, { color: COLORS.fats }]}>
                  {calculatedPortion.fatsG} г
                </Text>
                <Text style={styles.liveMacroLabel}>Мазнини</Text>
              </View>
            </View>
          ) : null}

          <Pressable
            onPress={handleLogSelectedFood}
            disabled={!calculatedPortion || calculatedPortion.grams <= 0}
            style={({ pressed }) => [
              styles.primaryBtn,
              (!calculatedPortion || calculatedPortion.grams <= 0) &&
                styles.primaryBtnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons name="checkmark-circle" size={20} color={COLORS.accentText} />
            <Text style={styles.primaryBtnText}>
              Добави в {selectedMeal}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {subView === 'manual' ? (
        <View style={styles.manualCard}>
          <Text style={styles.sectionHeading}>
            Бърз ръчен запис / Нова моя храна
          </Text>
          <Text style={styles.sectionSubtext}>
            Въведи стойностите за порцията (напр. 100 г за лесно запазване в
            „Мои храни“).
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Име на храната / ястието</Text>
            <TextInput
              value={manualName}
              onChangeText={setManualName}
              placeholder="напр. Домашен протеинов кекс"
              placeholderTextColor={COLORS.textMuted}
              style={styles.textInput}
              selectionColor={COLORS.accent}
            />
          </View>

          <View style={styles.twoColRow}>
            <View style={styles.halfCol}>
              <Text style={styles.fieldLabel}>Грамове (г)</Text>
              <TextInput
                value={manualGrams}
                onChangeText={setManualGrams}
                keyboardType="decimal-pad"
                placeholder="100"
                placeholderTextColor={COLORS.textMuted}
                style={styles.textInput}
                selectionColor={COLORS.accent}
              />
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.fieldLabel}>Калории (kcal)</Text>
              <TextInput
                value={manualCalories}
                onChangeText={setManualCalories}
                keyboardType="decimal-pad"
                placeholder="Авто от макроси"
                placeholderTextColor={COLORS.textMuted}
                style={styles.textInput}
                selectionColor={COLORS.accent}
              />
            </View>
          </View>

          <View style={styles.threeColRow}>
            <View style={styles.thirdCol}>
              <Text style={[styles.fieldLabel, { color: COLORS.protein }]}>
                Протеини (г)
              </Text>
              <TextInput
                value={manualProtein}
                onChangeText={setManualProtein}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.textMuted}
                style={styles.textInput}
                selectionColor={COLORS.accent}
              />
            </View>
            <View style={styles.thirdCol}>
              <Text style={[styles.fieldLabel, { color: COLORS.carbs }]}>
                Въглехидр. (г)
              </Text>
              <TextInput
                value={manualCarbs}
                onChangeText={setManualCarbs}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.textMuted}
                style={styles.textInput}
                selectionColor={COLORS.accent}
              />
            </View>
            <View style={styles.thirdCol}>
              <Text style={[styles.fieldLabel, { color: COLORS.fats }]}>
                Мазнини (г)
              </Text>
              <TextInput
                value={manualFats}
                onChangeText={setManualFats}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.textMuted}
                style={styles.textInput}
                selectionColor={COLORS.accent}
              />
            </View>
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={styles.switchTitle}>Запази и в „Мои храни“</Text>
              <Text style={styles.switchSub}>
                Автоматично преизчислява хранителните стойности на 100 г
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
            onPress={handleManualLogAndOptionalSave}
            disabled={!manualCanSubmit}
            style={({ pressed }) => [
              styles.primaryBtn,
              !manualCanSubmit && styles.primaryBtnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons name="add-circle" size={20} color={COLORS.accentText} />
            <Text style={styles.primaryBtnText}>
              Запиши в {selectedMeal}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleSaveOnlyToMyFoods}
            disabled={!manualCanSubmit}
            style={({ pressed }) => [
              styles.secondaryBtn,
              !manualCanSubmit && styles.primaryBtnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons name="bookmark-outline" size={18} color={COLORS.accent} />
            <Text style={styles.secondaryBtnText}>
              Само запази в „Мои храни“
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* Search input */}
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={COLORS.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Търси храна (напр. пилешко филе, извара, ориз)..."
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

          {/* Category filter chips in Catalog view */}
          {subView === 'catalog' ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryRow}
            >
              {(['Всички', ...FOOD_CATEGORIES_BG] as const).map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setSelectedCategory(cat)}
                    style={[
                      styles.categoryChip,
                      active && styles.categoryChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        active && styles.categoryChipTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* Food items list */}
          {filteredFoods.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons
                name={
                  subView === 'my_foods'
                    ? 'bookmark-outline'
                    : 'nutrition-outline'
                }
                size={28}
                color={COLORS.textMuted}
              />
              <Text style={styles.emptyTitle}>
                {subView === 'my_foods'
                  ? 'Все още нямаш запазени свои храни'
                  : 'Няма намерени храни'}
              </Text>
              <Text style={styles.emptySubtitle}>
                Можеш да добавиш нова храна от секцията „+ Ръчен / Нова“.
              </Text>
              <Pressable
                onPress={() => setSubView('manual')}
                style={styles.emptyActionBtn}
              >
                <Text style={styles.emptyActionText}>+ Създай моя храна</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.foodList}>
              {filteredFoods.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => selectFoodItem(item)}
                    style={[
                      styles.foodCard,
                      isSelected && styles.foodCardSelected,
                    ]}
                  >
                    <View style={styles.foodCardLeft}>
                      <View style={styles.foodTitleRow}>
                        <Text style={styles.foodTitle} numberOfLines={1}>
                          {item.name}
                        </Text>
                        {item.isCustom ? (
                          <View style={styles.customBadge}>
                            <Text style={styles.customBadgeText}>Моя</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.foodMacrosMeta}>
                        На 100 г · П {item.proteinPer100g}г · В{' '}
                        {item.carbsPer100g}г · М {item.fatsPer100g}г
                      </Text>
                    </View>

                    <View style={styles.foodCardRight}>
                      <Text style={styles.foodKcal}>
                        {item.caloriesPer100g}
                        <Text style={styles.foodKcalUnit}> kcal</Text>
                      </Text>
                      {item.isCustom ? (
                        <Pressable
                          onPress={() => {
                            if (selectedItem?.id === item.id) {
                              setSelectedItem(null);
                            }
                            removeCustomFood(item.id);
                          }}
                          hitSlop={8}
                          accessibilityLabel={`Изтрий ${item.name}`}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={16}
                            color={COLORS.textMuted}
                          />
                        </Pressable>
                      ) : (
                        <Ionicons
                          name={
                            isSelected ? 'checkmark-circle' : 'add-circle-outline'
                          }
                          size={20}
                          color={
                            isSelected ? COLORS.accent : COLORS.textSecondary
                          }
                        />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.md,
  },
  subTabsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  subTab: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTabActive: {
    backgroundColor: COLORS.accentMuted,
    borderColor: COLORS.accent,
  },
  subTabText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  subTabTextActive: {
    color: COLORS.accent,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.accentMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.md,
  },
  feedbackText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
  calculatorCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1.5,
    borderColor: COLORS.accent,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  calcHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  calcTitleWrap: {
    flex: 1,
    gap: 2,
  },
  calcLabel: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  calcFoodName: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
  },
  calcPer100: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  calcCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gramsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  gramsFieldLabel: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  gramsInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: SPACING.md,
    height: 44,
    minWidth: 120,
  },
  gramsInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'right',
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
  liveMacrosGrid: {
    flexDirection: 'row',
    gap: SPACING.xs,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
  },
  liveMacroBox: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  liveMacroValue: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  liveMacroLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    height: 48,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  categoryRow: {
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  categoryChipActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  categoryChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  categoryChipTextActive: {
    color: COLORS.accentText,
  },
  foodList: {
    gap: SPACING.sm,
  },
  foodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  foodCardSelected: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.surfaceElevated,
  },
  foodCardLeft: {
    flex: 1,
    gap: 4,
  },
  foodTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  foodTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  customBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: COLORS.accentMuted,
  },
  customBadgeText: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: '800',
  },
  foodMacrosMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  foodCardRight: {
    alignItems: 'flex-end',
    gap: 6,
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
  manualCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  sectionHeading: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
  },
  sectionSubtext: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: -6,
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
  twoColRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  halfCol: {
    flex: 1,
    gap: 6,
  },
  threeColRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  thirdCol: {
    flex: 1,
    gap: 6,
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
    height: 48,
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
  secondaryBtn: {
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  secondaryBtnText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '800',
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyActionBtn: {
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  emptyActionText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '800',
  },
  btnPressed: {
    opacity: 0.85,
  },
});
