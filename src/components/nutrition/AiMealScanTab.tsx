import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { roundMacro } from '../../data/foods';
import { useTodayDate } from '../../hooks/useTodayDate';
import {
  analyzeMealPhotoWithAi,
  compressMealImageForAi,
  isAiEndpointConfigured,
  recalculateAiItemForGrams,
} from '../../services/aiMealScanner';
import {
  getTodayAiScanStats,
  useFitnessStore,
} from '../../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../../theme/colors';
import type {
  AiRecognizedFoodItem,
  FoodLogIngredient,
  MealType,
} from '../../types/fitness';
import { buildComboName, MAX_COMBO_NAME_LENGTH } from '../../utils/comboMeal';

interface AiMealScanTabProps {
  selectedMeal: MealType;
  todayKey: string;
  onFoodAdded: () => void;
}

interface EditableAiRow {
  id: string;
  name: string;
  gramsText: string;
  caloriesText: string;
  proteinText: string;
  carbsText: string;
  fatsText: string;
  baseItem: AiRecognizedFoodItem;
}

function parseDec(value: string): number {
  const cleaned = value.replace(',', '.').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.max(0, num) : 0;
}

function toEditableRow(item: AiRecognizedFoodItem): EditableAiRow {
  return {
    id: item.id,
    name: item.name,
    gramsText: String(item.grams),
    caloriesText: String(item.calories),
    proteinText: String(item.proteinG),
    carbsText: String(item.carbsG),
    fatsText: String(item.fatsG),
    baseItem: item,
  };
}

export function AiMealScanTab({
  selectedMeal,
  todayKey,
  onFoodAdded,
}: AiMealScanTabProps) {
  const addFoodLog = useFitnessStore((s) => s.addFoodLog);
  const aiScanUsage = useFitnessStore((s) => s.aiScanUsage);
  const dailyAiScanLimit = useFitnessStore((s) => s.dailyAiScanLimit);
  const { todayKey: realTodayKey } = useTodayDate();
  const aiQuota = useMemo(
    () => getTodayAiScanStats(aiScanUsage, dailyAiScanLimit, realTodayKey),
    [aiScanUsage, dailyAiScanLimit, realTodayKey]
  );
  const endpointConfigured = isAiEndpointConfigured();

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const [showLiveCamera, setShowLiveCamera] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [capturingPhoto, setCapturingPhoto] = useState(false);

  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [summaryNote, setSummaryNote] = useState<string | null>(null);
  const [isMockResult, setIsMockResult] = useState(false);
  const [rows, setRows] = useState<EditableAiRow[]>([]);

  const processCapturedImage = async (
    uri: string,
    fallbackBase64?: string | null
  ) => {
    setShowLiveCamera(false);
    setPreviewUri(uri);
    setAnalyzing(true);
    setErrorMessage(null);
    setRows([]);

    try {
      const compressed = await compressMealImageForAi(uri, fallbackBase64);
      setPreviewUri(compressed.uri);
      const scanResult = await analyzeMealPhotoWithAi(compressed.base64, {
        skipCompression: true,
      });
      setIsMockResult(scanResult.isMock);
      setSummaryNote(scanResult.summaryBg ?? null);
      if (scanResult.items.length === 0) {
        setErrorMessage(
          scanResult.summaryBg ||
            'На снимката не беше разпозната храна. Опитай с по-ясна снимка на чинията.'
        );
      } else {
        setRows(scanResult.items.map(toEditableRow));
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Неуспешен AI анализ на снимката. Опитай отново.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleOpenCamera = async () => {
    if (aiQuota.isLimitReached) {
      setErrorMessage(
        `Дневният лимит за AI сканиране (${aiQuota.limit}/${aiQuota.limit}) е изчерпан за днес.`
      );
      return;
    }
    setErrorMessage(null);
    if (!cameraPermission?.granted) {
      const perm = await requestCameraPermission();
      if (!perm.granted) {
        setErrorMessage(
          'Нужен е достъп до камерата за заснемане на ястие. Можеш да избереш и снимка от галерията.'
        );
        return;
      }
    }
    setCameraReady(false);
    setShowLiveCamera(true);
  };

  const handleShutterCapture = async () => {
    if (!cameraRef.current || !cameraReady || capturingPhoto) return;
    setCapturingPhoto(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: true,
        shutterSound: false,
      });
      if (photo?.uri) {
        await processCapturedImage(photo.uri, photo.base64);
      }
    } catch {
      setShowLiveCamera(false);
      setErrorMessage(
        'Камерата не успя да заснеме кадър на това устройство. Опитай „Избери от галерия“.'
      );
    } finally {
      setCapturingPhoto(false);
    }
  };

  const handlePickFromGallery = async () => {
    if (aiQuota.isLimitReached) {
      setErrorMessage(
        `Дневният лимит за AI сканиране (${aiQuota.limit}/${aiQuota.limit}) е изчерпан за днес.`
      );
      return;
    }
    setErrorMessage(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        await processCapturedImage(asset.uri, asset.base64);
      }
    } catch {
      setErrorMessage('Неуспешно отваряне на галерията.');
    }
  };

  const handleDemoScan = async () => {
    if (aiQuota.isLimitReached) {
      setErrorMessage(
        `Дневният лимит за AI сканиране (${aiQuota.limit}/${aiQuota.limit}) е изчерпан за днес.`
      );
      return;
    }
    setShowLiveCamera(false);
    setPreviewUri(null);
    setAnalyzing(true);
    setErrorMessage(null);
    setRows([]);

    try {
      const scanResult = await analyzeMealPhotoWithAi('demo-meal-photo-base64', {
        skipCompression: true,
      });
      setIsMockResult(scanResult.isMock);
      setSummaryNote(scanResult.summaryBg ?? null);
      if (scanResult.items.length === 0) {
        setErrorMessage(
          scanResult.summaryBg ||
            'На снимката не беше разпозната храна. Опитай с по-ясна снимка на чинията.'
        );
      } else {
        setRows(scanResult.items.map(toEditableRow));
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Неуспешен тест на AI скенера.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGramsChange = (rowId: string, nextGramsText: string) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const gramsNum = parseDec(nextGramsText);
        const scaled = recalculateAiItemForGrams(row.baseItem, gramsNum);
        return {
          ...row,
          gramsText: nextGramsText,
          caloriesText: String(scaled.calories),
          proteinText: String(scaled.proteinG),
          carbsText: String(scaled.carbsG),
          fatsText: String(scaled.fatsG),
        };
      })
    );
  };

  const handleFieldChange = (
    rowId: string,
    field: 'name' | 'caloriesText' | 'proteinText' | 'carbsText' | 'fatsText',
    value: string
  ) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const updated = { ...row, [field]: value };
        const grams = Math.max(1, parseDec(updated.gramsText));
        const scaleTo100 = 100 / grams;
        return {
          ...updated,
          baseItem: {
            ...updated.baseItem,
            name: updated.name,
            caloriesPer100g: Math.round(
              parseDec(updated.caloriesText) * scaleTo100
            ),
            proteinPer100g: roundMacro(
              parseDec(updated.proteinText) * scaleTo100
            ),
            carbsPer100g: roundMacro(parseDec(updated.carbsText) * scaleTo100),
            fatsPer100g: roundMacro(parseDec(updated.fatsText) * scaleTo100),
          },
        };
      })
    );
  };

  const handleRemoveRow = (rowId: string) => {
    setRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const handleAddEmptyRow = () => {
    const id = `ai-manual-${Date.now()}`;
    const blank: AiRecognizedFoodItem = {
      id,
      name: 'Допълнителна съставка',
      grams: 100,
      estimatedGrams: 100,
      calories: 120,
      proteinG: 10,
      carbsG: 10,
      fatsG: 4,
      caloriesPer100g: 120,
      proteinPer100g: 10,
      carbsPer100g: 10,
      fatsPer100g: 4,
    };
    setRows((prev) => [...prev, toEditableRow(blank)]);
  };

  const mealTotals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        grams: acc.grams + Math.round(parseDec(r.gramsText)),
        calories: acc.calories + Math.round(parseDec(r.caloriesText)),
        proteinG: roundMacro(acc.proteinG + parseDec(r.proteinText)),
        carbsG: roundMacro(acc.carbsG + parseDec(r.carbsText)),
        fatsG: roundMacro(acc.fatsG + parseDec(r.fatsText)),
      }),
      { grams: 0, calories: 0, proteinG: 0, carbsG: 0, fatsG: 0 }
    );
  }, [rows]);

  const validRows = useMemo(
    () =>
      rows.filter(
        (r) => r.name.trim().length > 0 && parseDec(r.gramsText) > 0
      ),
    [rows]
  );

  const handleSaveAllItems = () => {
    if (validRows.length === 0) return;

    for (const r of validRows) {
      addFoodLog({
        date: todayKey,
        meal: selectedMeal,
        name: r.name.trim(),
        grams: Math.max(1, Math.round(parseDec(r.gramsText))),
        calories: Math.max(0, Math.round(parseDec(r.caloriesText))),
        proteinG: roundMacro(parseDec(r.proteinText)),
        carbsG: roundMacro(parseDec(r.carbsText)),
        fatsG: roundMacro(parseDec(r.fatsText)),
        source: 'ai_photo',
      });
    }

    onFoodAdded();
  };

  const handleSaveAsCombo = () => {
    if (validRows.length === 0) return;

    const ingredients: FoodLogIngredient[] = validRows.map((r) => ({
      foodId: r.id,
      name: r.name.trim(),
      grams: Math.max(1, Math.round(parseDec(r.gramsText))),
      caloriesPer100g: r.baseItem.caloriesPer100g,
      proteinPer100g: r.baseItem.proteinPer100g,
      carbsPer100g: r.baseItem.carbsPer100g,
      fatsPer100g: r.baseItem.fatsPer100g,
    }));

    const title = summaryNote?.trim()
      ? summaryNote.trim().slice(0, MAX_COMBO_NAME_LENGTH)
      : buildComboName(
          validRows.map((r) => ({
            rowId: r.id,
            foodId: r.id,
            name: r.name.trim(),
            gramsText: r.gramsText,
            caloriesPer100g: r.baseItem.caloriesPer100g,
            proteinPer100g: r.baseItem.proteinPer100g,
            carbsPer100g: r.baseItem.carbsPer100g,
            fatsPer100g: r.baseItem.fatsPer100g,
          })),
          ''
        );

    addFoodLog({
      date: todayKey,
      meal: selectedMeal,
      name: title,
      grams: Math.max(1, mealTotals.grams),
      calories: Math.max(0, mealTotals.calories),
      proteinG: mealTotals.proteinG,
      carbsG: mealTotals.carbsG,
      fatsG: mealTotals.fatsG,
      source: 'ai_photo',
      ingredients,
    });

    onFoodAdded();
  };

  const resetCapture = () => {
    setShowLiveCamera(false);
    setPreviewUri(null);
    setRows([]);
    setErrorMessage(null);
    setSummaryNote(null);
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Daily AI Quota & Mode Status Bar */}
      <View style={styles.quotaBar}>
        <View
          style={[
            styles.quotaPill,
            aiQuota.isLimitReached && styles.quotaPillExhausted,
          ]}
        >
          <Ionicons
            name={
              aiQuota.isLimitReached
                ? 'lock-closed-outline'
                : 'flash-outline'
            }
            size={14}
            color={aiQuota.isLimitReached ? COLORS.danger : COLORS.accent}
          />
          <Text
            style={[
              styles.quotaText,
              aiQuota.isLimitReached && { color: COLORS.danger },
            ]}
          >
            Оставащи днес: {aiQuota.remaining} от {aiQuota.limit}
          </Text>
        </View>

        <View
          style={[
            styles.modeBadge,
            !endpointConfigured && styles.modeBadgeMock,
          ]}
        >
          <Text
            style={[
              styles.modeBadgeText,
              !endpointConfigured && { color: COLORS.carbs },
            ]}
          >
            {endpointConfigured ? 'Сървърен AI' : 'Демо режим'}
          </Text>
        </View>
      </View>

      {/* Live Camera Viewfinder Mode */}
      {showLiveCamera ? (
        <View style={styles.cameraCard}>
          <CameraView
            ref={cameraRef}
            style={styles.cameraView}
            facing="back"
            onCameraReady={() => setCameraReady(true)}
            onMountError={() => {
              setShowLiveCamera(false);
              setErrorMessage(
                'Камерата не е достъпна на това устройство. Използвай галерията по-долу.'
              );
            }}
          />
          <View style={styles.cameraControls}>
            <Pressable
              onPress={() => setShowLiveCamera(false)}
              style={styles.camCancelBtn}
            >
              <Ionicons name="close" size={20} color={COLORS.text} />
              <Text style={styles.camCancelText}>Отказ</Text>
            </Pressable>

            <Pressable
              onPress={() => void handleShutterCapture()}
              disabled={!cameraReady || capturingPhoto}
              style={[
                styles.shutterOuter,
                (!cameraReady || capturingPhoto) && styles.primaryBtnDisabled,
              ]}
              accessibilityLabel="Заснеми снимка"
            >
              <View style={styles.shutterInner} />
            </Pressable>

            <Pressable
              onPress={() => {
                setShowLiveCamera(false);
                void handlePickFromGallery();
              }}
              style={styles.camCancelBtn}
            >
              <Ionicons name="images-outline" size={18} color={COLORS.accent} />
              <Text style={[styles.camCancelText, { color: COLORS.accent }]}>
                Галерия
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Capture / Pick Buttons when no active camera */}
      {!showLiveCamera && rows.length === 0 && !analyzing ? (
        <View style={styles.heroCard}>
          <View style={styles.heroIconWrap}>
            <Ionicons name="sparkles" size={28} color={COLORS.accent} />
          </View>
          <Text style={styles.heroTitle}>AI Скенер за ястия</Text>
          <Text style={styles.heroSub}>
            Снимай чинията си отгоре или избери снимка от галерията. Снимката се
            компресира автоматично и се анализира за калории и макроси.
          </Text>

          {aiQuota.isLimitReached ? (
            <View style={styles.limitReachedCard}>
              <Ionicons
                name="hourglass-outline"
                size={20}
                color={COLORS.danger}
              />
              <View style={styles.disclaimerTextCol}>
                <Text style={styles.limitReachedTitle}>
                  Дневният AI лимит е достигнат ({aiQuota.usedToday}/
                  {aiQuota.limit})
                </Text>
                <Text style={styles.limitReachedBody}>
                  Нови AI сканирания ще бъдат налични след полунощ. Можеш веднага
                  да добавиш храна през „Търсене / Мои“ или „Баркод“, или да
                  промениш дневния лимит от Настройки.
                </Text>
              </View>
            </View>
          ) : null}

          <Pressable
            onPress={() => void handleOpenCamera()}
            disabled={aiQuota.isLimitReached}
            style={({ pressed }) => [
              styles.primaryBtn,
              styles.fullWidth,
              aiQuota.isLimitReached && styles.primaryBtnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons name="camera" size={20} color={COLORS.accentText} />
            <Text style={styles.primaryBtnText}>Снимай с камера</Text>
          </Pressable>

          <Pressable
            onPress={() => void handlePickFromGallery()}
            disabled={aiQuota.isLimitReached}
            style={({ pressed }) => [
              styles.secondaryBtn,
              styles.fullWidth,
              aiQuota.isLimitReached && styles.primaryBtnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons name="images-outline" size={19} color={COLORS.accent} />
            <Text style={styles.secondaryBtnText}>Избери от галерия</Text>
          </Pressable>

          {!endpointConfigured ? (
            <Pressable
              onPress={() => void handleDemoScan()}
              disabled={aiQuota.isLimitReached}
              style={({ pressed }) => [
                styles.demoLinkBtn,
                aiQuota.isLimitReached && styles.primaryBtnDisabled,
                pressed && styles.btnPressed,
              ]}
            >
              <Ionicons
                name="flask-outline"
                size={15}
                color={COLORS.textSecondary}
              />
              <Text style={styles.demoLinkText}>
                Бърз тест с примерно фитнес ястие
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Image Preview */}
      {previewUri ? (
        <View style={styles.previewCard}>
          <Image source={{ uri: previewUri }} style={styles.previewImage} />
          {!analyzing ? (
            <Pressable onPress={resetCapture} style={styles.retakeBadge}>
              <Ionicons name="camera-reverse-outline" size={15} color={COLORS.text} />
              <Text style={styles.retakeBadgeText}>Нова снимка</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Loading State */}
      {analyzing ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={COLORS.accent} />
          <Text style={styles.loadingTitle}>AI анализира ястието...</Text>
          <Text style={styles.loadingSub}>
            Оценка на продуктите, грамажите и макронутриентите
          </Text>
        </View>
      ) : null}

      {/* Error State */}
      {errorMessage ? (
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle" size={20} color={COLORS.danger} />
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {/* Recognized Meal Items Editor */}
      {rows.length > 0 && !analyzing ? (
        <>
          {/* Required Bulgarian Disclaimer */}
          <View style={styles.disclaimerBox}>
            <Ionicons
              name="information-circle"
              size={20}
              color={COLORS.protein}
            />
            <View style={styles.disclaimerTextCol}>
              <Text style={styles.disclaimerTitle}>
                Приблизителна AI оценка
                {isMockResult ? ' · Демо режим' : ''}
              </Text>
              <Text style={styles.disclaimerBody}>
                Хранителните стойности от AI анализа са приблизителни оценки.
                Провери и коригирай грамажа или макросите преди запис.
              </Text>
              {summaryNote ? (
                <Text style={styles.disclaimerNote}>{summaryNote}</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.itemsHeaderRow}>
            <Text style={styles.itemsHeaderTitle}>
              РАЗПОЗНАТИ СЪСТАВКИ ({rows.length})
            </Text>
            {!previewUri ? (
              <Pressable onPress={resetCapture}>
                <Text style={styles.resetLink}>Смени снимка</Text>
              </Pressable>
            ) : null}
          </View>

          {rows.map((row, idx) => (
            <View key={row.id} style={styles.itemEditorCard}>
              <View style={styles.itemTopRow}>
                <View style={styles.itemIndexBadge}>
                  <Text style={styles.itemIndexText}>{idx + 1}</Text>
                </View>
                <TextInput
                  value={row.name}
                  onChangeText={(val) => handleFieldChange(row.id, 'name', val)}
                  placeholder="Име на храната"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.itemNameInput}
                  selectionColor={COLORS.accent}
                />
                <Pressable
                  onPress={() => handleRemoveRow(row.id)}
                  hitSlop={8}
                  accessibilityLabel="Премахни съставка"
                >
                  <Ionicons
                    name="trash-outline"
                    size={18}
                    color={COLORS.danger}
                  />
                </Pressable>
              </View>

              <View style={styles.twoColRow}>
                <View style={styles.halfCol}>
                  <Text style={styles.miniLabel}>Грамове (мащабира авто.)</Text>
                  <TextInput
                    value={row.gramsText}
                    onChangeText={(val) => handleGramsChange(row.id, val)}
                    keyboardType="decimal-pad"
                    style={styles.miniInputAccent}
                    selectionColor={COLORS.accent}
                  />
                </View>
                <View style={styles.halfCol}>
                  <Text style={styles.miniLabel}>Калории (kcal)</Text>
                  <TextInput
                    value={row.caloriesText}
                    onChangeText={(val) =>
                      handleFieldChange(row.id, 'caloriesText', val)
                    }
                    keyboardType="decimal-pad"
                    style={styles.miniInput}
                    selectionColor={COLORS.accent}
                  />
                </View>
              </View>

              <View style={styles.threeColRow}>
                <View style={styles.thirdCol}>
                  <Text style={[styles.miniLabel, { color: COLORS.protein }]}>
                    Протеини (г)
                  </Text>
                  <TextInput
                    value={row.proteinText}
                    onChangeText={(val) =>
                      handleFieldChange(row.id, 'proteinText', val)
                    }
                    keyboardType="decimal-pad"
                    style={styles.miniInput}
                    selectionColor={COLORS.accent}
                  />
                </View>
                <View style={styles.thirdCol}>
                  <Text style={[styles.miniLabel, { color: COLORS.carbs }]}>
                    Въглехидр. (г)
                  </Text>
                  <TextInput
                    value={row.carbsText}
                    onChangeText={(val) =>
                      handleFieldChange(row.id, 'carbsText', val)
                    }
                    keyboardType="decimal-pad"
                    style={styles.miniInput}
                    selectionColor={COLORS.accent}
                  />
                </View>
                <View style={styles.thirdCol}>
                  <Text style={[styles.miniLabel, { color: COLORS.fats }]}>
                    Мазнини (г)
                  </Text>
                  <TextInput
                    value={row.fatsText}
                    onChangeText={(val) =>
                      handleFieldChange(row.id, 'fatsText', val)
                    }
                    keyboardType="decimal-pad"
                    style={styles.miniInput}
                    selectionColor={COLORS.accent}
                  />
                </View>
              </View>
            </View>
          ))}

          <Pressable onPress={handleAddEmptyRow} style={styles.addRowBtn}>
            <Ionicons name="add-circle-outline" size={18} color={COLORS.accent} />
            <Text style={styles.addRowBtnText}>+ Добави още съставка</Text>
          </Pressable>

          {/* Combined Meal Totals */}
          <View style={styles.totalSummaryCard}>
            <Text style={styles.totalSummaryTitle}>ОБЩО ЗА ЯСТИЕТО</Text>
            <View style={styles.totalGrid}>
              <View style={styles.totalCell}>
                <Text style={styles.totalVal}>{mealTotals.calories}</Text>
                <Text style={styles.totalLbl}>kcal</Text>
              </View>
              <View style={styles.totalCell}>
                <Text style={[styles.totalVal, { color: COLORS.protein }]}>
                  {mealTotals.proteinG} г
                </Text>
                <Text style={styles.totalLbl}>Протеини</Text>
              </View>
              <View style={styles.totalCell}>
                <Text style={[styles.totalVal, { color: COLORS.carbs }]}>
                  {mealTotals.carbsG} г
                </Text>
                <Text style={styles.totalLbl}>Въглехидр.</Text>
              </View>
              <View style={styles.totalCell}>
                <Text style={[styles.totalVal, { color: COLORS.fats }]}>
                  {mealTotals.fatsG} г
                </Text>
                <Text style={styles.totalLbl}>Мазнини</Text>
              </View>
            </View>
          </View>

          <Pressable
            onPress={handleSaveAllItems}
            disabled={validRows.length === 0}
            style={({ pressed }) => [
              styles.primaryBtn,
              validRows.length === 0 && styles.primaryBtnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons
              name="checkmark-done"
              size={20}
              color={COLORS.accentText}
            />
            <Text style={styles.primaryBtnText}>
              {validRows.length === 1
                ? `Запиши храната в ${selectedMeal}`
                : `Запиши ${validRows.length} храни поотделно`}
            </Text>
          </Pressable>

          {validRows.length > 1 ? (
            <Pressable
              onPress={handleSaveAsCombo}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <Ionicons name="layers-outline" size={19} color={COLORS.accent} />
              <Text style={styles.secondaryBtnText}>
                Запиши като 1 комбинирано хранене ({mealTotals.grams} г)
              </Text>
            </Pressable>
          ) : null}
        </>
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
  quotaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  quotaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  quotaPillExhausted: {
    backgroundColor: COLORS.dangerMuted,
    borderColor: COLORS.danger,
  },
  quotaText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
  },
  modeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.proteinMuted,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  modeBadgeMock: {
    backgroundColor: COLORS.carbsMuted,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  modeBadgeText: {
    color: COLORS.protein,
    fontSize: 11,
    fontWeight: '800',
  },
  limitReachedCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    backgroundColor: COLORS.dangerMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.danger,
    padding: SPACING.md,
  },
  limitReachedTitle: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '800',
  },
  limitReachedBody: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 17,
  },
  cameraCard: {
    height: 360,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#000',
  },
  cameraView: {
    flex: 1,
  },
  cameraControls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    backgroundColor: 'rgba(9, 11, 14, 0.78)',
  },
  camCancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  camCancelText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  shutterOuter: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 4,
    borderColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.text,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  heroIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: '800',
  },
  heroSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  fullWidth: {
    width: '100%',
  },
  demoLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  demoLinkText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  previewCard: {
    height: 190,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  previewImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  retakeBadge: {
    position: 'absolute',
    right: SPACING.md,
    bottom: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(9, 11, 14, 0.85)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  retakeBadgeText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  loadingCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  loadingTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  loadingSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    textAlign: 'center',
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.dangerMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.danger,
    padding: SPACING.md,
  },
  errorText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 18,
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    backgroundColor: COLORS.proteinMuted,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    padding: SPACING.md,
  },
  disclaimerTextCol: {
    flex: 1,
    gap: 3,
  },
  disclaimerTitle: {
    color: COLORS.protein,
    fontSize: 12,
    fontWeight: '800',
  },
  disclaimerBody: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 17,
  },
  disclaimerNote: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  itemsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemsHeaderTitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  resetLink: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  itemEditorCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  itemIndexBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemIndexText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
  },
  itemNameInput: {
    flex: 1,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.sm,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  halfCol: {
    flex: 1,
    gap: 4,
  },
  threeColRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  thirdCol: {
    flex: 1,
    gap: 4,
  },
  miniLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  miniInput: {
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.sm,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  miniInputAccent: {
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: SPACING.sm,
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '800',
  },
  addRowBtn: {
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.accentBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addRowBtnText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '800',
  },
  totalSummaryCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  totalSummaryTitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  totalGrid: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  totalCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  totalVal: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '900',
  },
  totalLbl: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  primaryBtn: {
    height: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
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
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
  },
  secondaryBtnText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '800',
  },
  btnPressed: {
    opacity: 0.85,
  },
});
