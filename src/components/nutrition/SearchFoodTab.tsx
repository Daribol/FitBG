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
import {
  buildRecentFoods,
  type RecentFoodEntry,
  resolveFavoriteFoods,
} from '../../utils/quickFoods';

interface SearchFoodTabProps {
  selectedMeal: MealType;
  todayKey: string;
  onFoodAdded: () => void;
}

type SubView = 'catalog' | 'favorites' | 'recent' | 'manual';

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
  const favoriteFoodIds = useFitnessStore((s) => s.favoriteFoodIds);
  const foodLogs = useFitnessStore((s) => s.foodLogs);
  const addFoodLog = useFitnessStore((s) => s.addFoodLog);
  const addCustomFood = useFitnessStore((s) => s.addCustomFood);
  const removeCustomFood = useFitnessStore((s) => s.removeCustomFood);
  const toggleFavoriteFood = useFitnessStore((s) => s.toggleFavoriteFood);

  const [subView, setSubView] = useState<SubView>('catalog');
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    FoodCategoryBg | 'Всички'
  >('Всички');

  // Selected food for custom gram calculation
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
  const [quickAddedCount, setQuickAddedCount] = useState<number>(0);

  const combinedCatalog = useMemo(
    () => [...customFoods, ...STARTER_FOODS_BG],
    [customFoods]
  );

  const favoriteIdSet = useMemo(
    () => new Set(favoriteFoodIds ?? []),
    [favoriteFoodIds]
  );

  const favoriteFoods = useMemo(
    () => resolveFavoriteFoods(favoriteFoodIds ?? [], combinedCatalog),
    [favoriteFoodIds, combinedCatalog]
  );

  const recentFoods = useMemo(
    () => buildRecentFoods(foodLogs, 20),
    [foodLogs]
  );

  const filteredFoods = useMemo(() => {
    const sourceList =
      subView === 'favorites' ? favoriteFoods : combinedCatalog;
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
  }, [subView, favoriteFoods, combinedCatalog, selectedCategory, query]);

  const filteredRecents = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return recentFoods;
    return recentFoods.filter((r) => r.name.toLowerCase().includes(q));
  }, [recentFoods, query]);

  const selectFoodItem = (item: FoodItem, initialGrams?: number) => {
    setSelectedItem(item);
    setPortionGrams(String(initialGrams ?? item.defaultGrams ?? 100));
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

  const handleOneClickAddCatalogFood = (item: FoodItem) => {
    const grams = Math.max(1, Math.round(item.defaultGrams ?? 100));
    const portion = calculateMacrosForGrams(item, grams);
    addFoodLog({
      date: todayKey,
      meal: selectedMeal,
      name: item.name,
      grams: portion.grams,
      calories: portion.calories,
      proteinG: portion.proteinG,
      carbsG: portion.carbsG,
      fatsG: portion.fatsG,
      source: 'manual',
    });
    setQuickAddedCount((c) => c + 1);
    setFeedbackMsg(
      `Добавено в ${selectedMeal}: ${item.name} (${portion.grams}г · ${portion.calories} kcal)`
    );
  };

  const handleOneClickAddRecent = (entry: RecentFoodEntry) => {
    addFoodLog({
      date: todayKey,
      meal: selectedMeal,
      name: entry.name,
      grams: entry.grams,
      calories: entry.calories,
      proteinG: entry.proteinG,
      carbsG: entry.carbsG,
      fatsG: entry.fatsG,
      source: entry.source,
      ingredients: entry.ingredients
        ? entry.ingredients.map((ing) => ({ ...ing }))
        : undefined,
    });
    setQuickAddedCount((c) => c + 1);
    setFeedbackMsg(
      `Добавено в ${selectedMeal}: ${entry.name} (${entry.grams}г · ${entry.calories} kcal)`
    );
  };

  const openRecentInCalculator = (entry: RecentFoodEntry) => {
    const catalogMatch = combinedCatalog.find(
      (f) => f.name.trim().toLowerCase() === entry.key
    );
    if (catalogMatch) {
      selectFoodItem(catalogMatch, entry.grams);
      return;
    }
    const safeGrams = Math.max(1, entry.grams);
    const factor = 100 / safeGrams;
    const synthetic: FoodItem = {
      id: `recent-temp-${entry.key}`,
      name: entry.name,
      caloriesPer100g: Math.round(entry.calories * factor),
      proteinPer100g: roundMacro(entry.proteinG * factor),
      carbsPer100g: roundMacro(entry.carbsG * factor),
      fatsPer100g: roundMacro(entry.fatsG * factor),
      defaultGrams: safeGrams,
    };
    selectFoodItem(synthetic, safeGrams);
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
    setSelectedItem(created);
    setPortionGrams(String(created.defaultGrams ?? 100));
    setFeedbackMsg(`„${created.name}“ е запазена в Мои храни.`);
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

  const renderFoodItemCard = (item: FoodItem) => {
    const isSelected = selectedItem?.id === item.id;
    const isFav = favoriteIdSet.has(item.id);
    const quickGrams = Math.max(1, Math.round(item.defaultGrams ?? 100));
    const quickKcal = Math.round((item.caloriesPer100g * quickGrams) / 100);

    return (
      <Pressable
        key={item.id}
        onPress={() => selectFoodItem(item)}
        style={[styles.foodCard, isSelected && styles.foodCardSelected]}
      >
        <Pressable
          onPress={() => toggleFavoriteFood(item.id)}
          hitSlop={8}
          style={styles.starBtn}
          accessibilityLabel={
            isFav
              ? `Премахни ${item.name} от любими`
              : `Добави ${item.name} в любими`
          }
        >
          <Ionicons
            name={isFav ? 'star' : 'star-outline'}
            size={18}
            color={isFav ? COLORS.carbs : COLORS.textMuted}
          />
        </Pressable>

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
            100г: {item.caloriesPer100g} kcal · П {item.proteinPer100g}г · В{' '}
            {item.carbsPer100g}г · М {item.fatsPer100g}г
          </Text>
        </View>

        <View style={styles.foodCardRightRow}>
          <Pressable
            onPress={() => handleOneClickAddCatalogFood(item)}
            hitSlop={4}
            style={({ pressed }) => [
              styles.quickAddPill,
              pressed && styles.btnPressed,
            ]}
            accessibilityLabel={`Бързо добави ${quickGrams}г ${item.name}`}
          >
            <Ionicons name="add" size={14} color={COLORS.accentText} />
            <View>
              <Text style={styles.quickAddGrams}>{quickGrams}г</Text>
              <Text style={styles.quickAddKcal}>{quickKcal} kcal</Text>
            </View>
          </Pressable>

          {item.isCustom ? (
            <Pressable
              onPress={() => {
                if (selectedItem?.id === item.id) {
                  setSelectedItem(null);
                }
                removeCustomFood(item.id);
              }}
              hitSlop={8}
              style={styles.trashIconBtn}
              accessibilityLabel={`Изтрий ${item.name}`}
            >
              <Ionicons
                name="trash-outline"
                size={16}
                color={COLORS.textMuted}
              />
            </Pressable>
          ) : null}
        </View>
      </Pressable>
    );
  };

  const canStarSelected =
    selectedItem !== null && !selectedItem.id.startsWith('recent-temp-');
  const isSelectedFav =
    canStarSelected && selectedItem
      ? favoriteIdSet.has(selectedItem.id)
      : false;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* 4 Sub-tabs: Каталог / ★ Любими / Последни / + Мои */}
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
            numberOfLines={1}
          >
            Каталог
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setSubView('favorites')}
          style={[
            styles.subTab,
            subView === 'favorites' && styles.subTabActive,
          ]}
        >
          <Text
            style={[
              styles.subTabText,
              subView === 'favorites' && styles.subTabTextActive,
            ]}
            numberOfLines={1}
          >
            ★ Любими{favoriteFoods.length > 0 ? ` (${favoriteFoods.length})` : ''}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setSubView('recent')}
          style={[
            styles.subTab,
            subView === 'recent' && styles.subTabActive,
          ]}
        >
          <Text
            style={[
              styles.subTabText,
              subView === 'recent' && styles.subTabTextActive,
            ]}
            numberOfLines={1}
          >
            Последни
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
            numberOfLines={1}
          >
            + Мои ({customFoods.length})
          </Text>
        </Pressable>
      </View>

      {/* 1-Click Quick Add Confirmation Strip */}
      {feedbackMsg ? (
        <View style={styles.feedbackBanner}>
          <Ionicons name="checkmark-circle" size={18} color={COLORS.accent} />
          <Text style={styles.feedbackText} numberOfLines={2}>
            {feedbackMsg}
          </Text>
          {quickAddedCount > 0 ? (
            <Pressable onPress={onFoodAdded} style={styles.doneQuickBtn}>
              <Text style={styles.doneQuickBtnText}>
                Готово ({quickAddedCount})
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Selected Food Portion Calculator Card */}
      {selectedItem && subView !== 'manual' ? (
        <View style={styles.calculatorCard}>
          <View style={styles.calcHeader}>
            <View style={styles.calcTitleWrap}>
              <Text style={styles.calcLabel}>ИЗБРАНА ХРАНА · ПОРЦИЯ</Text>
              <Text style={styles.calcFoodName}>{selectedItem.name}</Text>
              <Text style={styles.calcPer100}>
                На 100 г: {selectedItem.caloriesPer100g} kcal · П{' '}
                {selectedItem.proteinPer100g}г · В {selectedItem.carbsPer100g}г
                · М {selectedItem.fatsPer100g}г
              </Text>
            </View>
            <View style={styles.calcHeaderActions}>
              {canStarSelected ? (
                <Pressable
                  onPress={() => toggleFavoriteFood(selectedItem.id)}
                  hitSlop={8}
                  style={styles.calcCloseBtn}
                  accessibilityLabel="Превключи любима храна"
                >
                  <Ionicons
                    name={isSelectedFav ? 'star' : 'star-outline'}
                    size={17}
                    color={isSelectedFav ? COLORS.carbs : COLORS.textSecondary}
                  />
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => setSelectedItem(null)}
                hitSlop={8}
                style={styles.calcCloseBtn}
                accessibilityLabel="Затвори избраната храна"
              >
                <Ionicons name="close" size={18} color={COLORS.textSecondary} />
              </Pressable>
            </View>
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
                  style={[styles.gramChip, active && styles.gramChipActive]}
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
                <Text
                  style={[styles.liveMacroValue, { color: COLORS.protein }]}
                >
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
            <Ionicons
              name="checkmark-circle"
              size={20}
              color={COLORS.accentText}
            />
            <Text style={styles.primaryBtnText}>Добави в {selectedMeal}</Text>
          </Pressable>
        </View>
      ) : null}

      {subView === 'manual' ? (
        <>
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
                thumbColor={
                  saveToMyFoods ? COLORS.accent : COLORS.textSecondary
                }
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
              <Text style={styles.primaryBtnText}>Запиши в {selectedMeal}</Text>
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
              <Ionicons
                name="bookmark-outline"
                size={18}
                color={COLORS.accent}
              />
              <Text style={styles.secondaryBtnText}>
                Само запази в „Мои храни“
              </Text>
            </Pressable>
          </View>

          {customFoods.length > 0 ? (
            <View style={styles.myFoodsSection}>
              <Text style={styles.myFoodsHeader}>
                ЗАПАЗЕНИ МОИ ХРАНИ ({customFoods.length})
              </Text>
              <View style={styles.foodList}>
                {customFoods.map(renderFoodItemCard)}
              </View>
            </View>
          ) : null}
        </>
      ) : subView === 'recent' ? (
        <>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={COLORS.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Търси в последните си хранения..."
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

          {filteredRecents.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons
                name="time-outline"
                size={28}
                color={COLORS.textMuted}
              />
              <Text style={styles.emptyTitle}>
                Все още няма последни записани храни
              </Text>
              <Text style={styles.emptySubtitle}>
                Тук автоматично се появяват последните ти ястия за бързо
                повторно добавяне с 1 докосване.
              </Text>
            </View>
          ) : (
            <View style={styles.foodList}>
              {filteredRecents.map((entry) => {
                const isCombo = Boolean(
                  entry.ingredients && entry.ingredients.length > 0
                );
                return (
                  <Pressable
                    key={entry.key}
                    onPress={() => openRecentInCalculator(entry)}
                    style={styles.foodCard}
                  >
                    <View style={styles.recentIconWrap}>
                      <Ionicons
                        name={isCombo ? 'layers-outline' : 'time-outline'}
                        size={17}
                        color={isCombo ? COLORS.accent : COLORS.protein}
                      />
                    </View>

                    <View style={styles.foodCardLeft}>
                      <View style={styles.foodTitleRow}>
                        <Text style={styles.foodTitle} numberOfLines={1}>
                          {entry.name}
                        </Text>
                        {entry.timesLogged > 1 ? (
                          <View style={styles.freqBadge}>
                            <Text style={styles.freqBadgeText}>
                              ×{entry.timesLogged}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.foodMacrosMeta}>
                        Последна порция: {entry.grams}г · П{' '}
                        {Math.round(entry.proteinG)}г · В{' '}
                        {Math.round(entry.carbsG)}г · М{' '}
                        {Math.round(entry.fatsG)}г
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => handleOneClickAddRecent(entry)}
                      hitSlop={4}
                      style={({ pressed }) => [
                        styles.quickAddPill,
                        pressed && styles.btnPressed,
                      ]}
                      accessibilityLabel={`Бързо добави ${entry.name}`}
                    >
                      <Ionicons
                        name="add"
                        size={14}
                        color={COLORS.accentText}
                      />
                      <View>
                        <Text style={styles.quickAddGrams}>{entry.grams}г</Text>
                        <Text style={styles.quickAddKcal}>
                          {entry.calories} kcal
                        </Text>
                      </View>
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          )}
        </>
      ) : (
        <>
          {/* Quick Strip at Top of Catalog (Favorites + Top Recent) */}
          {subView === 'catalog' &&
          !query &&
          selectedCategory === 'Всички' &&
          !selectedItem &&
          (favoriteFoods.length > 0 || recentFoods.length > 0) ? (
            <View style={styles.quickStripWrap}>
              <Text style={styles.quickStripTitle}>
                БЪРЗО 1-КЛИК ДОБАВЯНЕ В {selectedMeal.toUpperCase()}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickStripRow}
                keyboardShouldPersistTaps="handled"
              >
                {favoriteFoods.slice(0, 6).map((fav) => {
                  const g = Math.max(1, Math.round(fav.defaultGrams ?? 100));
                  const kcal = Math.round((fav.caloriesPer100g * g) / 100);
                  return (
                    <Pressable
                      key={`qfav-${fav.id}`}
                      onPress={() => handleOneClickAddCatalogFood(fav)}
                      style={({ pressed }) => [
                        styles.quickChipCard,
                        pressed && styles.btnPressed,
                      ]}
                    >
                      <View style={styles.quickChipTop}>
                        <Ionicons name="star" size={12} color={COLORS.carbs} />
                        <Text style={styles.quickChipName} numberOfLines={1}>
                          {fav.name}
                        </Text>
                      </View>
                      <Text style={styles.quickChipMeta}>
                        + {g}г · {kcal} kcal
                      </Text>
                    </Pressable>
                  );
                })}
                {recentFoods
                  .filter(
                    (r) =>
                      !favoriteFoods.some(
                        (f) => f.name.trim().toLowerCase() === r.key
                      )
                  )
                  .slice(0, 5)
                  .map((rec) => (
                    <Pressable
                      key={`qrec-${rec.key}`}
                      onPress={() => handleOneClickAddRecent(rec)}
                      style={({ pressed }) => [
                        styles.quickChipCard,
                        pressed && styles.btnPressed,
                      ]}
                    >
                      <View style={styles.quickChipTop}>
                        <Ionicons
                          name="time-outline"
                          size={12}
                          color={COLORS.protein}
                        />
                        <Text style={styles.quickChipName} numberOfLines={1}>
                          {rec.name}
                        </Text>
                      </View>
                      <Text style={styles.quickChipMeta}>
                        + {rec.grams}г · {rec.calories} kcal
                      </Text>
                    </Pressable>
                  ))}
              </ScrollView>
            </View>
          ) : null}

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
                  subView === 'favorites'
                    ? 'star-outline'
                    : 'nutrition-outline'
                }
                size={28}
                color={COLORS.textMuted}
              />
              <Text style={styles.emptyTitle}>
                {subView === 'favorites'
                  ? 'Все още нямаш отбелязани любими храни'
                  : 'Няма намерени храни'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {subView === 'favorites'
                  ? 'Натисни звездичката до всяка храна в „Каталог“, за да я закачиш тук за 1-клик добавяне.'
                  : 'Можеш да добавиш нова храна от секцията „+ Мои“.'}
              </Text>
              <Pressable
                onPress={() =>
                  setSubView(subView === 'favorites' ? 'catalog' : 'manual')
                }
                style={styles.emptyActionBtn}
              >
                <Text style={styles.emptyActionText}>
                  {subView === 'favorites'
                    ? 'Към каталога'
                    : '+ Създай моя храна'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.foodList}>
              <Text style={styles.tapHint}>
                Докосни карта за избор на грамаж или зеления бутон за 1-клик
                запис
              </Text>
              {filteredFoods.map(renderFoodItemCard)}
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
    gap: 5,
  },
  subTab: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 4,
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
    fontSize: 11.5,
    fontWeight: '700',
  },
  subTabTextActive: {
    color: COLORS.accent,
    fontWeight: '800',
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.accentMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
  },
  feedbackText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '600',
  },
  doneQuickBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.accent,
  },
  doneQuickBtnText: {
    color: COLORS.accentText,
    fontSize: 12,
    fontWeight: '800',
  },
  quickStripWrap: {
    gap: 6,
  },
  quickStripTitle: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  quickStripRow: {
    gap: 8,
  },
  quickChipCard: {
    maxWidth: 156,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 3,
  },
  quickChipTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  quickChipName: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  quickChipMeta: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '800',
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
  calcHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    width: 32,
    height: 32,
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
    height: 46,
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
  tapHint: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  foodList: {
    gap: SPACING.sm,
  },
  foodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    gap: SPACING.sm,
  },
  foodCardSelected: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.surfaceElevated,
  },
  starBtn: {
    paddingVertical: 4,
    paddingRight: 2,
  },
  recentIconWrap: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foodCardLeft: {
    flex: 1,
    gap: 3,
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
  freqBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.proteinMuted,
  },
  freqBadgeText: {
    color: COLORS.protein,
    fontSize: 10,
    fontWeight: '800',
  },
  foodMacrosMeta: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
  },
  foodCardRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickAddPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
  },
  quickAddGrams: {
    color: COLORS.accentText,
    fontSize: 11,
    fontWeight: '900',
    lineHeight: 13,
  },
  quickAddKcal: {
    color: COLORS.accentText,
    fontSize: 9.5,
    fontWeight: '700',
    lineHeight: 11,
    opacity: 0.85,
  },
  trashIconBtn: {
    padding: 4,
  },
  myFoodsSection: {
    gap: SPACING.sm,
    marginTop: 4,
  },
  myFoodsHeader: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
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
