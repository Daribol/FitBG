import { Ionicons } from '@expo/vector-icons';
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from 'expo-camera';
import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { calculateMacrosForGrams, roundMacro } from '../../data/foods';
import {
  fetchOpenFoodFactsProduct,
  normalizeBarcode,
} from '../../services/openFoodFacts';
import { useFitnessStore } from '../../store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../../theme/colors';
import type { FoodItem, MealType } from '../../types/fitness';

interface BarcodeScannerTabProps {
  selectedMeal: MealType;
  todayKey: string;
  onFoodAdded: () => void;
}

type ScanViewState =
  | { kind: 'scanning' }
  | { kind: 'loading'; barcode: string }
  | { kind: 'found'; item: FoodItem; fromLocalCache: boolean }
  | { kind: 'fallback_form'; barcode: string; reasonBg: string };

const QUICK_GRAMS = [50, 100, 150, 200, 250];

function parseDec(value: string): number {
  const cleaned = value.replace(',', '.').trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.max(0, num) : 0;
}

export function BarcodeScannerTab({
  selectedMeal,
  todayKey,
  onFoodAdded,
}: BarcodeScannerTabProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const barcodeFoods = useFitnessStore((s) => s.barcodeFoods);
  const saveBarcodeFood = useFitnessStore((s) => s.saveBarcodeFood);
  const addFoodLog = useFitnessStore((s) => s.addFoodLog);

  const [viewState, setViewState] = useState<ScanViewState>({
    kind: 'scanning',
  });
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [cameraMountError, setCameraMountError] = useState<string | null>(null);
  const [manualBarcode, setManualBarcode] = useState('');

  // Found product portion state
  const [portionGrams, setPortionGrams] = useState('100');

  // Fallback form state (when barcode is not in Open Food Facts)
  const [fbName, setFbName] = useState('');
  const [fbCal100, setFbCal100] = useState('');
  const [fbProt100, setFbProt100] = useState('');
  const [fbCarbs100, setFbCarbs100] = useState('');
  const [fbFats100, setFbFats100] = useState('');
  const [fbPortionGrams, setFbPortionGrams] = useState('100');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const scanLockRef = useRef(false);

  const lookupBarcode = async (rawCode: string) => {
    const code = normalizeBarcode(rawCode);
    if (!code) return;

    scanLockRef.current = true;
    setSavedNotice(null);

    // 1. Check locally saved barcode cache first
    const cached = barcodeFoods[code];
    if (cached) {
      setPortionGrams(String(cached.defaultGrams ?? 100));
      setViewState({ kind: 'found', item: cached, fromLocalCache: true });
      return;
    }

    // 2. Query Open Food Facts v2 API
    setViewState({ kind: 'loading', barcode: code });
    const result = await fetchOpenFoodFactsProduct(code);

    if (result.status === 'found') {
      setPortionGrams(String(result.item.defaultGrams ?? 100));
      setViewState({
        kind: 'found',
        item: result.item,
        fromLocalCache: false,
      });
      return;
    }

    // Not found or offline -> prepare fallback form
    setFbName('');
    setFbCal100('');
    setFbProt100('');
    setFbCarbs100('');
    setFbFats100('');
    setFbPortionGrams('100');
    setViewState({
      kind: 'fallback_form',
      barcode: code,
      reasonBg:
        result.status === 'not_found'
          ? `Продуктът с баркод ${code} не беше открит в Open Food Facts.`
          : result.messageBg,
    });
  };

  const handleBarcodeScanned = (event: BarcodeScanningResult) => {
    if (scanLockRef.current || viewState.kind !== 'scanning') return;
    if (!event.data) return;
    void lookupBarcode(event.data);
  };

  const resetScanner = () => {
    scanLockRef.current = false;
    setSavedNotice(null);
    setViewState({ kind: 'scanning' });
  };

  const foundMacros = useMemo(() => {
    if (viewState.kind !== 'found') return null;
    return calculateMacrosForGrams(viewState.item, parseDec(portionGrams));
  }, [viewState, portionGrams]);

  const handleAddFoundItem = () => {
    if (viewState.kind !== 'found' || !foundMacros || foundMacros.grams <= 0) {
      return;
    }

    addFoodLog({
      date: todayKey,
      meal: selectedMeal,
      name: viewState.item.name,
      grams: foundMacros.grams,
      calories: foundMacros.calories,
      proteinG: foundMacros.proteinG,
      carbsG: foundMacros.carbsG,
      fatsG: foundMacros.fatsG,
      source: 'barcode',
    });

    onFoodAdded();
  };

  const fallbackPreview = useMemo(() => {
    const p100 = parseDec(fbProt100);
    const c100 = parseDec(fbCarbs100);
    const f100 = parseDec(fbFats100);
    const rawCal100 = parseDec(fbCal100);
    const cal100 = rawCal100 > 0 ? rawCal100 : p100 * 4 + c100 * 4 + f100 * 9;
    const grams = parseDec(fbPortionGrams);

    return {
      cal100: Math.round(cal100),
      p100: roundMacro(p100),
      c100: roundMacro(c100),
      f100: roundMacro(f100),
      portion: calculateMacrosForGrams(
        {
          caloriesPer100g: cal100,
          proteinPer100g: p100,
          carbsPer100g: c100,
          fatsPer100g: f100,
        },
        grams
      ),
    };
  }, [fbCal100, fbProt100, fbCarbs100, fbFats100, fbPortionGrams]);

  const canSubmitFallback =
    fbName.trim().length > 0 &&
    fallbackPreview.cal100 > 0 &&
    fallbackPreview.portion.grams > 0;

  const handleSaveFallback = (alsoAddToMeal: boolean) => {
    if (viewState.kind !== 'fallback_form' || !canSubmitFallback) return;

    const saved = saveBarcodeFood(viewState.barcode, {
      name: fbName.trim(),
      category: 'Добавки и други',
      caloriesPer100g: fallbackPreview.cal100,
      proteinPer100g: fallbackPreview.p100,
      carbsPer100g: fallbackPreview.c100,
      fatsPer100g: fallbackPreview.f100,
      defaultGrams: fallbackPreview.portion.grams,
    });

    if (alsoAddToMeal) {
      addFoodLog({
        date: todayKey,
        meal: selectedMeal,
        name: saved.name,
        grams: fallbackPreview.portion.grams,
        calories: fallbackPreview.portion.calories,
        proteinG: fallbackPreview.portion.proteinG,
        carbsG: fallbackPreview.portion.carbsG,
        fatsG: fallbackPreview.portion.fatsG,
        source: 'barcode',
      });
      onFoodAdded();
    } else {
      setPortionGrams(String(saved.defaultGrams ?? 100));
      setSavedNotice(
        `Продуктът е запазен локално за баркод ${viewState.barcode}.`
      );
      setViewState({ kind: 'found', item: saved, fromLocalCache: true });
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {savedNotice ? (
        <View style={styles.savedBanner}>
          <Ionicons name="checkmark-circle" size={18} color={COLORS.accent} />
          <Text style={styles.savedBannerText}>{savedNotice}</Text>
        </View>
      ) : null}

      {/* STATE 1: Live Camera Scanner */}
      {viewState.kind === 'scanning' ? (
        <>
          {permission === null ? (
            <View style={styles.permissionCard}>
              <ActivityIndicator size="large" color={COLORS.accent} />
              <Text style={styles.permissionSub}>
                Проверка на достъпа до камерата...
              </Text>
            </View>
          ) : !permission.granted ? (
            <View style={styles.permissionCard}>
              <View style={styles.permissionIconCircle}>
                <Ionicons
                  name="barcode-outline"
                  size={30}
                  color={COLORS.accent}
                />
              </View>
              <Text style={styles.permissionTitle}>
                Разреши достъп до камерата
              </Text>
              <Text style={styles.permissionSub}>
                За да сканираш EAN-13, EAN-8 и UPC баркодове на хранителни
                продукти, е необходимо разрешение за камерата.
              </Text>

              {permission.canAskAgain ? (
                <Pressable
                  onPress={() => void requestPermission()}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Ionicons
                    name="camera"
                    size={18}
                    color={COLORS.accentText}
                  />
                  <Text style={styles.primaryBtnText}>Разреши камерата</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => {
                    if (Platform.OS !== 'web') {
                      void Linking.openSettings();
                    }
                  }}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Ionicons
                    name="settings-outline"
                    size={18}
                    color={COLORS.accent}
                  />
                  <Text style={styles.secondaryBtnText}>
                    Отвори настройките на устройството
                  </Text>
                </Pressable>
              )}
            </View>
          ) : cameraMountError ? (
            <View style={styles.permissionCard}>
              <Ionicons
                name="warning-outline"
                size={28}
                color={COLORS.warning}
              />
              <Text style={styles.permissionTitle}>
                Камерата не е налична на това устройство
              </Text>
              <Text style={styles.permissionSub}>
                Използвай полето по-долу за ръчно въвеждане на баркод.
              </Text>
            </View>
          ) : (
            <View style={styles.scannerWrapper}>
              <CameraView
                style={styles.camera}
                facing="back"
                enableTorch={torchEnabled}
                barcodeScannerSettings={{
                  barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'],
                }}
                onBarcodeScanned={handleBarcodeScanned}
                onMountError={(e) =>
                  setCameraMountError(
                    e.message || 'Неуспешно стартиране на камерата'
                  )
                }
              />

              {/* Framing overlay */}
              <View style={styles.scannerOverlay} pointerEvents="box-none">
                <View style={styles.scannerTopRow}>
                  <View style={styles.scannerHintPill}>
                    <Ionicons
                      name="scan-outline"
                      size={14}
                      color={COLORS.accent}
                    />
                    <Text style={styles.scannerHintText}>
                      Насочи към баркода (EAN / UPC)
                    </Text>
                  </View>

                  {Platform.OS !== 'web' ? (
                    <Pressable
                      onPress={() => setTorchEnabled((v) => !v)}
                      style={[
                        styles.torchBtn,
                        torchEnabled && styles.torchBtnActive,
                      ]}
                      accessibilityLabel="Фенерче"
                    >
                      <Ionicons
                        name={torchEnabled ? 'flash' : 'flash-outline'}
                        size={18}
                        color={
                          torchEnabled ? COLORS.accentText : COLORS.text
                        }
                      />
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.reticleBox}>
                  <View style={[styles.corner, styles.cornerTL]} />
                  <View style={[styles.corner, styles.cornerTR]} />
                  <View style={[styles.corner, styles.cornerBL]} />
                  <View style={[styles.corner, styles.cornerBR]} />
                  <View style={styles.scanLaserLine} />
                </View>

                <Text style={styles.scannerFooterCaption}>
                  Данни от Open Food Facts + твои локални продукти
                </Text>
              </View>
            </View>
          )}

          {/* Manual barcode lookup box (great for Expo Go / simulator / worn labels) */}
          <View style={styles.manualCodeCard}>
            <Text style={styles.manualCodeLabel}>
              Или въведи баркод ръчно
            </Text>
            <View style={styles.manualCodeRow}>
              <TextInput
                value={manualBarcode}
                onChangeText={setManualBarcode}
                keyboardType="number-pad"
                placeholder="напр. 3017620422003"
                placeholderTextColor={COLORS.textMuted}
                style={styles.manualCodeInput}
                selectionColor={COLORS.accent}
              />
              <Pressable
                onPress={() => void lookupBarcode(manualBarcode)}
                disabled={!normalizeBarcode(manualBarcode)}
                style={({ pressed }) => [
                  styles.lookupBtn,
                  !normalizeBarcode(manualBarcode) && styles.primaryBtnDisabled,
                  pressed && styles.btnPressed,
                ]}
              >
                <Ionicons
                  name="search"
                  size={18}
                  color={COLORS.accentText}
                />
                <Text style={styles.lookupBtnText}>Провери</Text>
              </Pressable>
            </View>
          </View>
        </>
      ) : null}

      {/* STATE 2: Loading Open Food Facts */}
      {viewState.kind === 'loading' ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={COLORS.accent} />
          <Text style={styles.loadingTitle}>Търсене на продукт...</Text>
          <Text style={styles.loadingSub}>
            Баркод: {viewState.barcode} · Open Food Facts
          </Text>
        </View>
      ) : null}

      {/* STATE 3: Product Found */}
      {viewState.kind === 'found' ? (
        <View style={styles.resultCard}>
          <View style={styles.resultTopRow}>
            <View style={styles.sourcePill}>
              <Ionicons
                name={
                  viewState.fromLocalCache
                    ? 'bookmark'
                    : 'globe-outline'
                }
                size={13}
                color={COLORS.accent}
              />
              <Text style={styles.sourcePillText}>
                {viewState.fromLocalCache
                  ? 'Локално запазен продукт'
                  : 'Open Food Facts'}
              </Text>
            </View>
            {viewState.item.barcode ? (
              <Text style={styles.barcodeMono}>#{viewState.item.barcode}</Text>
            ) : null}
          </View>

          <Text style={styles.foundTitle}>{viewState.item.name}</Text>
          <Text style={styles.foundPer100}>
            На 100 г: {viewState.item.caloriesPer100g} kcal · Протеини{' '}
            {viewState.item.proteinPer100g} г · Въглехидрати{' '}
            {viewState.item.carbsPer100g} г · Мазнини{' '}
            {viewState.item.fatsPer100g} г
          </Text>

          <View style={styles.gramsRow}>
            <Text style={styles.gramsLabel}>Грамове</Text>
            <View style={styles.gramsInputBox}>
              <TextInput
                value={portionGrams}
                onChangeText={setPortionGrams}
                keyboardType="decimal-pad"
                style={styles.gramsInput}
                selectionColor={COLORS.accent}
              />
              <Text style={styles.gramsUnit}>г</Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickRow}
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

          {foundMacros ? (
            <View style={styles.macroSummaryRow}>
              <View style={styles.macroBox}>
                <Text style={styles.macroBoxVal}>{foundMacros.calories}</Text>
                <Text style={styles.macroBoxLbl}>kcal</Text>
              </View>
              <View style={styles.macroBox}>
                <Text style={[styles.macroBoxVal, { color: COLORS.protein }]}>
                  {foundMacros.proteinG} г
                </Text>
                <Text style={styles.macroBoxLbl}>Протеини</Text>
              </View>
              <View style={styles.macroBox}>
                <Text style={[styles.macroBoxVal, { color: COLORS.carbs }]}>
                  {foundMacros.carbsG} г
                </Text>
                <Text style={styles.macroBoxLbl}>Въглехидр.</Text>
              </View>
              <View style={styles.macroBox}>
                <Text style={[styles.macroBoxVal, { color: COLORS.fats }]}>
                  {foundMacros.fatsG} г
                </Text>
                <Text style={styles.macroBoxLbl}>Мазнини</Text>
              </View>
            </View>
          ) : null}

          <Pressable
            onPress={handleAddFoundItem}
            disabled={!foundMacros || foundMacros.grams <= 0}
            style={({ pressed }) => [
              styles.primaryBtn,
              (!foundMacros || foundMacros.grams <= 0) &&
                styles.primaryBtnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons
              name="checkmark-circle"
              size={20}
              color={COLORS.accentText}
            />
            <Text style={styles.primaryBtnText}>
              Добави в {selectedMeal}
            </Text>
          </Pressable>

          <Pressable
            onPress={resetScanner}
            style={({ pressed }) => [
              styles.secondaryBtn,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons name="scan-outline" size={18} color={COLORS.accent} />
            <Text style={styles.secondaryBtnText}>Сканирай друг баркод</Text>
          </Pressable>
        </View>
      ) : null}

      {/* STATE 4: Friendly Fallback Form when Barcode Not Found */}
      {viewState.kind === 'fallback_form' ? (
        <View style={styles.fallbackCard}>
          <View style={styles.fallbackAlert}>
            <Ionicons
              name="information-circle"
              size={22}
              color={COLORS.warning}
            />
            <View style={styles.fallbackAlertTextWrap}>
              <Text style={styles.fallbackAlertTitle}>
                Нов продукт ({viewState.barcode})
              </Text>
              <Text style={styles.fallbackAlertSub}>
                {viewState.reasonBg} Въведи данните за 100 г веднъж и ще го
                запазим локално за бъдещи сканирания.
              </Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Име на продукта</Text>
            <TextInput
              value={fbName}
              onChangeText={setFbName}
              placeholder="напр. Протеинов пудинг ванилия"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
              selectionColor={COLORS.accent}
            />
          </View>

          <Text style={styles.per100Heading}>
            Хранителни стойности на 100 г (от етикета)
          </Text>

          <View style={styles.twoColRow}>
            <View style={styles.halfCol}>
              <Text style={styles.fieldLabel}>Калории / 100 г</Text>
              <TextInput
                value={fbCal100}
                onChangeText={setFbCal100}
                keyboardType="decimal-pad"
                placeholder="Авто от макроси"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
                selectionColor={COLORS.accent}
              />
            </View>
            <View style={styles.halfCol}>
              <Text style={[styles.fieldLabel, { color: COLORS.protein }]}>
                Протеини / 100 г
              </Text>
              <TextInput
                value={fbProt100}
                onChangeText={setFbProt100}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
                selectionColor={COLORS.accent}
              />
            </View>
          </View>

          <View style={styles.twoColRow}>
            <View style={styles.halfCol}>
              <Text style={[styles.fieldLabel, { color: COLORS.carbs }]}>
                Въглехидр. / 100 г
              </Text>
              <TextInput
                value={fbCarbs100}
                onChangeText={setFbCarbs100}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
                selectionColor={COLORS.accent}
              />
            </View>
            <View style={styles.halfCol}>
              <Text style={[styles.fieldLabel, { color: COLORS.fats }]}>
                Мазнини / 100 г
              </Text>
              <TextInput
                value={fbFats100}
                onChangeText={setFbFats100}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
                selectionColor={COLORS.accent}
              />
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.gramsRow}>
            <Text style={styles.gramsLabel}>Порция за запис сега (г)</Text>
            <View style={styles.gramsInputBox}>
              <TextInput
                value={fbPortionGrams}
                onChangeText={setFbPortionGrams}
                keyboardType="decimal-pad"
                style={styles.gramsInput}
                selectionColor={COLORS.accent}
              />
              <Text style={styles.gramsUnit}>г</Text>
            </View>
          </View>

          <View style={styles.macroSummaryRow}>
            <View style={styles.macroBox}>
              <Text style={styles.macroBoxVal}>
                {fallbackPreview.portion.calories}
              </Text>
              <Text style={styles.macroBoxLbl}>kcal</Text>
            </View>
            <View style={styles.macroBox}>
              <Text style={[styles.macroBoxVal, { color: COLORS.protein }]}>
                {fallbackPreview.portion.proteinG} г
              </Text>
              <Text style={styles.macroBoxLbl}>Протеини</Text>
            </View>
            <View style={styles.macroBox}>
              <Text style={[styles.macroBoxVal, { color: COLORS.carbs }]}>
                {fallbackPreview.portion.carbsG} г
              </Text>
              <Text style={styles.macroBoxLbl}>Въглехидр.</Text>
            </View>
            <View style={styles.macroBox}>
              <Text style={[styles.macroBoxVal, { color: COLORS.fats }]}>
                {fallbackPreview.portion.fatsG} г
              </Text>
              <Text style={styles.macroBoxLbl}>Мазнини</Text>
            </View>
          </View>

          <Pressable
            onPress={() => handleSaveFallback(true)}
            disabled={!canSubmitFallback}
            style={({ pressed }) => [
              styles.primaryBtn,
              !canSubmitFallback && styles.primaryBtnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons name="save-outline" size={18} color={COLORS.accentText} />
            <Text style={styles.primaryBtnText}>
              Запази и добави в {selectedMeal}
            </Text>
          </Pressable>

          <View style={styles.twoColRow}>
            <Pressable
              onPress={() => handleSaveFallback(false)}
              disabled={!canSubmitFallback}
              style={({ pressed }) => [
                styles.secondaryBtn,
                styles.flexOne,
                !canSubmitFallback && styles.primaryBtnDisabled,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.secondaryBtnText}>Само запази</Text>
            </Pressable>

            <Pressable
              onPress={resetScanner}
              style={({ pressed }) => [
                styles.ghostBtn,
                styles.flexOne,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.ghostBtnText}>Нов скан</Text>
            </Pressable>
          </View>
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
  savedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.accentMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    padding: SPACING.md,
  },
  savedBannerText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
  permissionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  permissionIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  permissionSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  scannerWrapper: {
    height: 290,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  scannerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'space-between',
    padding: SPACING.md,
    backgroundColor: 'rgba(9, 11, 14, 0.25)',
  },
  scannerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scannerHintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(9, 11, 14, 0.82)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  scannerHintText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  torchBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(9, 11, 14, 0.82)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  torchBtnActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  reticleBox: {
    alignSelf: 'center',
    width: '78%',
    height: 130,
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: COLORS.accent,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 10,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 10,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 10,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 10,
  },
  scanLaserLine: {
    height: 2,
    backgroundColor: 'rgba(198, 255, 51, 0.75)',
    marginHorizontal: 14,
  },
  scannerFooterCaption: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  manualCodeCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  manualCodeLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  manualCodeRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  manualCodeInput: {
    flex: 1,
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
  lookupBtn: {
    paddingHorizontal: 16,
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  lookupBtnText: {
    color: COLORS.accentText,
    fontSize: 14,
    fontWeight: '800',
  },
  loadingCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xxxl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  loadingTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  loadingSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  resultCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1.5,
    borderColor: COLORS.accent,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  resultTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  sourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentMuted,
  },
  sourcePillText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '800',
  },
  barcodeMono: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  foundTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: '800',
  },
  foundPer100: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: -4,
  },
  gramsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  gramsLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  gramsInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: SPACING.md,
    height: 44,
    minWidth: 115,
  },
  gramsInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'right',
    paddingVertical: 0,
  },
  gramsUnit: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },
  quickRow: {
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
  macroSummaryRow: {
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
  macroBoxVal: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  macroBoxLbl: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  fallbackCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  fallbackAlert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    padding: SPACING.md,
  },
  fallbackAlertTextWrap: {
    flex: 1,
    gap: 3,
  },
  fallbackAlertTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  fallbackAlertSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  per100Heading: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    height: 44,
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
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  primaryBtn: {
    height: 48,
    paddingHorizontal: SPACING.lg,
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
    paddingHorizontal: SPACING.md,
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
  ghostBtn: {
    height: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  flexOne: {
    flex: 1,
  },
  btnPressed: {
    opacity: 0.85,
  },
});
