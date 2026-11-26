import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Updates from 'expo-updates';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StepperInput } from '../src/components/StepperInput';
import { useCloudSyncStore } from '../src/store/useCloudSyncStore';
import {
  getTodayAiScanStats,
  useFitnessStore,
} from '../src/store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../src/theme/colors';
import type { ActivityLevel, FitnessGoal, Gender } from '../src/types/fitness';
import {
  ACTIVITY_OPTIONS,
  calculateNutritionPlan,
  GOAL_OPTIONS,
} from '../src/utils/nutritionCalculator';

export default function SettingsScreen() {
  const profile = useFitnessStore((s) => s.profile);
  const updateProfile = useFitnessStore((s) => s.updateProfile);
  const overrideGoals = useFitnessStore((s) => s.overrideGoals);
  const resetOnboarding = useFitnessStore((s) => s.resetOnboarding);
  const resetDemoData = useFitnessStore((s) => s.resetDemoData);
  const aiScanUsage = useFitnessStore((s) => s.aiScanUsage);
  const storedAiLimit = useFitnessStore((s) => s.dailyAiScanLimit);
  const setDailyAiScanLimit = useFitnessStore((s) => s.setDailyAiScanLimit);

  const cloudConfigured = useCloudSyncStore((s) => s.isConfigured);
  const cloudUser = useCloudSyncStore((s) => s.user);
  const syncStatus = useCloudSyncStore((s) => s.syncStatus);
  const syncNow = useCloudSyncStore((s) => s.syncNow);

  const [aiLimitDraft, setAiLimitDraft] = useState<number>(storedAiLimit);
  const aiStats = useMemo(
    () => getTodayAiScanStats(aiScanUsage, aiLimitDraft),
    [aiScanUsage, aiLimitDraft]
  );

  // Profile form state
  const [name, setName] = useState(profile.name ?? 'Атлет');
  const [gender, setGender] = useState<Gender>(profile.gender);
  const [age, setAge] = useState<number>(profile.age);
  const [heightCm, setHeightCm] = useState<number>(profile.heightCm);
  const [weightKg, setWeightKg] = useState<number>(profile.weightKg);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile.activityLevel
  );
  const [goal, setGoal] = useState<FitnessGoal>(profile.goal);

  // Goal override state
  const [dailyCalorieGoal, setDailyCalorieGoal] = useState<number>(
    profile.dailyCalorieGoal
  );
  const [proteinGoalG, setProteinGoalG] = useState<number>(
    profile.proteinGoalG
  );
  const [carbsGoalG, setCarbsGoalG] = useState<number>(profile.carbsGoalG);
  const [fatsGoalG, setFatsGoalG] = useState<number>(profile.fatsGoalG);
  const [dailyStepGoal, setDailyStepGoal] = useState<number>(
    profile.dailyStepGoal
  );
  const [isManualOverride, setIsManualOverride] = useState<boolean>(
    Boolean(profile.isManualGoalOverride)
  );
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState<boolean>(false);

  const recommendedPlan = useMemo(
    () =>
      calculateNutritionPlan({
        gender,
        age,
        heightCm,
        weightKg,
        activityLevel,
        goal,
      }),
    [gender, age, heightCm, weightKg, activityLevel, goal]
  );

  const macroCaloriesTotal =
    proteinGoalG * 4 + carbsGoalG * 4 + fatsGoalG * 9;

  const handleApplyAutoPlan = () => {
    setDailyCalorieGoal(recommendedPlan.dailyCalorieGoal);
    setProteinGoalG(recommendedPlan.proteinGoalG);
    setCarbsGoalG(recommendedPlan.carbsGoalG);
    setFatsGoalG(recommendedPlan.fatsGoalG);
    setDailyStepGoal(recommendedPlan.dailyStepGoal);
    setIsManualOverride(false);
    setSavedFeedback('Приложени са автоматичните цели (Mifflin-St Jeor).');
  };

  const handleManualGoalChange =
    (setter: (val: number) => void) => (nextVal: number) => {
      setter(nextVal);
      setIsManualOverride(true);
    };

  const handleSave = () => {
    updateProfile(
      {
        name: name.trim() || 'Атлет',
        gender,
        age,
        heightCm,
        weightKg,
        activityLevel,
        goal,
      },
      !isManualOverride
    );

    if (isManualOverride) {
      overrideGoals({
        dailyCalorieGoal,
        proteinGoalG,
        carbsGoalG,
        fatsGoalG,
        dailyStepGoal,
      });
    }

    setDailyAiScanLimit(aiLimitDraft);

    router.back();
  };

  const handleRestartOnboarding = () => {
    resetOnboarding();
    router.replace('/onboarding');
  };

  const handleResetDemo = () => {
    Alert.alert(
      'Възстановяване на примерни данни',
      'Това ще зареди отново примерните тренировки, храни и крачки, като запази профила ти.',
      [
        { text: 'Отказ', style: 'cancel' },
        {
          text: 'Възстанови',
          style: 'destructive',
          onPress: () => {
            resetDemoData();
            setSavedFeedback('Примерните данни бяха възстановени.');
          },
        },
      ]
    );
  };

  const handleCheckForUpdate = async () => {
    if (Platform.OS === 'web' || !Updates.isEnabled) {
      Alert.alert(
        'Обновяване по въздуха (OTA)',
        'Автоматичните обновления работят в самостоятелния .apk билд на телефона.'
      );
      return;
    }

    setCheckingUpdate(true);
    try {
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable) {
        Alert.alert(
          'Няма нови обновления',
          'Използвате последната налична версия на FitBG.'
        );
        return;
      }

      await Updates.fetchUpdateAsync();
      Alert.alert(
        'Налично е обновление',
        'Новата версия е изтеглена. Рестартиране за прилагане на промените?',
        [
          { text: 'По-късно', style: 'cancel' },
          {
            text: 'Рестартирай сега',
            onPress: () => {
              void Updates.reloadAsync();
            },
          },
        ]
      );
    } catch {
      Alert.alert(
        'Грешка при проверка',
        'Неуспешна връзка със сървъра за обновления. Проверете интернета си и опитайте пак.'
      );
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Modal Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Настройки</Text>
          <Pressable
            onPress={() => router.back()}
            style={styles.closeBtn}
            accessibilityLabel="Затвори настройки"
          >
            <Ionicons name="close" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {savedFeedback ? (
            <View style={styles.feedbackBanner}>
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={COLORS.accent}
              />
              <Text style={styles.feedbackText}>{savedFeedback}</Text>
            </View>
          ) : null}

          {/* Section 0: Account & Cloud Sync */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>АКАУНТ И ОБЛАЧЕН БЕКЪП</Text>
              <View style={styles.modeBadge}>
                <Text style={styles.modeBadgeText}>
                  {cloudUser
                    ? syncStatus === 'syncing'
                      ? 'Синхронизира...'
                      : 'Вписан'
                    : cloudConfigured
                      ? 'Локален режим'
                      : 'Офлайн MVP'}
                </Text>
              </View>
            </View>

            <View style={styles.card}>
              <Pressable
                onPress={() => router.push('/account')}
                style={styles.accountCardRow}
              >
                <View style={styles.accountIconCircle}>
                  <Ionicons
                    name={cloudUser ? 'cloud-done' : 'person-circle-outline'}
                    size={22}
                    color={COLORS.accent}
                  />
                </View>
                <View style={styles.accountTextCol}>
                  <Text style={styles.accountTitle} numberOfLines={1}>
                    {cloudUser
                      ? cloudUser.email ?? 'Активен облачен профил'
                      : 'Вход / Регистрация в облака'}
                  </Text>
                  <Text style={styles.accountSubtitle}>
                    {cloudUser
                      ? 'Архивиране на профил, тренировки, храни и крачки'
                      : 'Синхронизирай данните си между устройства или работи офлайн'}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={COLORS.textMuted}
                />
              </Pressable>

              {cloudUser ? (
                <Pressable
                  onPress={() => {
                    void syncNow().then((res) => {
                      if (res.ok) {
                        setSavedFeedback(
                          'Данните бяха синхронизирани успешно с облака.'
                        );
                      } else if (res.error) {
                        setSavedFeedback(res.error);
                      }
                    });
                  }}
                  disabled={syncStatus === 'syncing'}
                  style={({ pressed }) => [
                    styles.autoCalcBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Ionicons
                    name="sync-outline"
                    size={18}
                    color={COLORS.accent}
                  />
                  <Text style={styles.autoCalcBtnText}>
                    {syncStatus === 'syncing'
                      ? 'Синхронизиране...'
                      : 'Синхронизирай с облака сега'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Section 1: Personal Profile */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ЛИЧЕН ПРОФИЛ</Text>

            <View style={styles.card}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Име</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Име"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.textInput}
                  selectionColor={COLORS.accent}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Пол</Text>
                <View style={styles.rowGap}>
                  {(
                    [
                      { value: 'male', label: 'Мъж', icon: 'male' },
                      { value: 'female', label: 'Жена', icon: 'female' },
                    ] as const
                  ).map((item) => {
                    const active = gender === item.value;
                    return (
                      <Pressable
                        key={item.value}
                        onPress={() => setGender(item.value)}
                        style={[
                          styles.toggleBtn,
                          active && styles.toggleBtnActive,
                        ]}
                      >
                        <Ionicons
                          name={item.icon}
                          size={18}
                          color={
                            active ? COLORS.accentText : COLORS.textSecondary
                          }
                        />
                        <Text
                          style={[
                            styles.toggleText,
                            active && styles.toggleTextActive,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <StepperInput
                label="Възраст"
                value={age}
                unit="год."
                min={14}
                max={95}
                onChange={setAge}
              />

              <StepperInput
                label="Ръст"
                value={heightCm}
                unit="см"
                min={120}
                max={230}
                onChange={setHeightCm}
              />

              <StepperInput
                label="Тегло"
                value={weightKg}
                unit="кг"
                min={35}
                max={250}
                step={0.5}
                allowDecimal
                onChange={setWeightKg}
              />

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Ниво на активност</Text>
                <View style={styles.optionStack}>
                  {ACTIVITY_OPTIONS.map((opt) => {
                    const active = activityLevel === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        onPress={() => setActivityLevel(opt.value)}
                        style={[
                          styles.compactOption,
                          active && styles.compactOptionActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.compactOptionText,
                            active && styles.compactOptionTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                        <Text style={styles.compactOptionMult}>
                          ×{opt.multiplier}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Цел</Text>
                <View style={styles.rowGap}>
                  {GOAL_OPTIONS.map((opt) => {
                    const active = goal === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        onPress={() => setGoal(opt.value)}
                        style={[
                          styles.goalChip,
                          active && styles.toggleBtnActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.goalChipText,
                            active && styles.toggleTextActive,
                          ]}
                        >
                          {opt.shortLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <Pressable
                onPress={handleApplyAutoPlan}
                style={({ pressed }) => [
                  styles.autoCalcBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Ionicons name="calculator" size={18} color={COLORS.accent} />
                <Text style={styles.autoCalcBtnText}>
                  Преизчисли целите ({recommendedPlan.dailyCalorieGoal} kcal)
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Section 2: Manual Targets Override */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>ДНЕВНИ ЦЕЛИ</Text>
              <View style={styles.modeBadge}>
                <Text style={styles.modeBadgeText}>
                  {isManualOverride ? 'Ръчна настройка' : 'Автоматичен план'}
                </Text>
              </View>
            </View>

            <View style={styles.card}>
              <StepperInput
                label="Калории"
                value={dailyCalorieGoal}
                unit="kcal"
                min={1000}
                max={6000}
                step={50}
                onChange={handleManualGoalChange(setDailyCalorieGoal)}
                helperText={`Препоръка: ${recommendedPlan.dailyCalorieGoal}`}
              />

              <StepperInput
                label="Белтъчини"
                value={proteinGoalG}
                unit="г"
                min={30}
                max={400}
                step={5}
                onChange={handleManualGoalChange(setProteinGoalG)}
                helperText={`Препоръка: ${recommendedPlan.proteinGoalG} г`}
              />

              <StepperInput
                label="Въглехидрати"
                value={carbsGoalG}
                unit="г"
                min={0}
                max={800}
                step={5}
                onChange={handleManualGoalChange(setCarbsGoalG)}
                helperText={`Препоръка: ${recommendedPlan.carbsGoalG} г`}
              />

              <StepperInput
                label="Мазнини"
                value={fatsGoalG}
                unit="г"
                min={20}
                max={250}
                step={5}
                onChange={handleManualGoalChange(setFatsGoalG)}
                helperText={`Препоръка: ${recommendedPlan.fatsGoalG} г`}
              />

              <View style={styles.macroSumNote}>
                <Text style={styles.macroSumText}>
                  Енергия от макросите: {macroCaloriesTotal} kcal (4×Б + 4×В +
                  9×М)
                </Text>
              </View>

              <View style={styles.divider} />

              <StepperInput
                label="Дневна цел крачки"
                value={dailyStepGoal}
                unit="крачки"
                min={2000}
                max={30000}
                step={500}
                onChange={handleManualGoalChange(setDailyStepGoal)}
                helperText={`Препоръка: ${recommendedPlan.dailyStepGoal.toLocaleString('bg-BG')}`}
              />
            </View>
          </View>

          {/* Section 3: Utilities */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ПРИЛОЖЕНИЕ И AI СКЕНИРАНЕ</Text>
            <View style={styles.card}>
              <StepperInput
                label="Дневен лимит AI скенер"
                value={aiLimitDraft}
                unit="скан."
                min={1}
                max={30}
                step={1}
                onChange={setAiLimitDraft}
                helperText={`Използвани днес: ${aiStats.usedToday} от ${aiStats.limit}`}
              />

              <View style={styles.divider} />

              <Pressable
                onPress={() => void handleCheckForUpdate()}
                disabled={checkingUpdate}
                style={styles.utilityRow}
              >
                <View style={styles.utilityLeft}>
                  <Ionicons
                    name="cloud-download-outline"
                    size={19}
                    color={COLORS.steps}
                  />
                  <Text style={styles.utilityText}>
                    {checkingUpdate
                      ? 'Проверка за обновление…'
                      : 'Провери за обновление (OTA)'}
                  </Text>
                </View>
                {checkingUpdate ? (
                  <ActivityIndicator size="small" color={COLORS.steps} />
                ) : (
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={COLORS.textMuted}
                  />
                )}
              </Pressable>

              <View style={styles.divider} />

              <Pressable
                onPress={() => router.push('/account')}
                style={styles.utilityRow}
              >
                <View style={styles.utilityLeft}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={19}
                    color={COLORS.protein}
                  />
                  <Text style={styles.utilityText}>
                    Акаунт, поверителност и изтриване на данни
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={COLORS.textMuted}
                />
              </Pressable>

              <View style={styles.divider} />

              <Pressable
                onPress={handleRestartOnboarding}
                style={styles.utilityRow}
              >
                <View style={styles.utilityLeft}>
                  <Ionicons
                    name="sparkles-outline"
                    size={19}
                    color={COLORS.accent}
                  />
                  <Text style={styles.utilityText}>
                    Повтори началното въвеждане
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={COLORS.textMuted}
                />
              </Pressable>

              <View style={styles.divider} />

              <Pressable onPress={handleResetDemo} style={styles.utilityRow}>
                <View style={styles.utilityLeft}>
                  <Ionicons
                    name="refresh-outline"
                    size={19}
                    color={COLORS.danger}
                  />
                  <Text style={[styles.utilityText, { color: COLORS.danger }]}>
                    Възстанови примерните данни
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={COLORS.textMuted}
                />
              </Pressable>
            </View>
          </View>
        </ScrollView>

        {/* Sticky Save Footer */}
        <View style={styles.footer}>
          <Pressable
            onPress={handleSave}
            style={({ pressed }) => [
              styles.saveBtn,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons name="checkmark" size={20} color={COLORS.accentText} />
            <Text style={styles.saveBtnText}>Запази промените</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.lg,
    gap: SPACING.xl,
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
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  section: {
    gap: SPACING.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  modeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
  },
  modeBadgeText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  accountCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  accountIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountTextCol: {
    flex: 1,
    gap: 2,
  },
  accountTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  accountSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  fieldGroup: {
    gap: SPACING.sm,
  },
  fieldLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textInput: {
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '600',
  },
  rowGap: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  toggleBtn: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  toggleBtnActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  toggleText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  toggleTextActive: {
    color: COLORS.accentText,
  },
  optionStack: {
    gap: 6,
  },
  compactOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  compactOptionActive: {
    backgroundColor: COLORS.accentMuted,
    borderColor: COLORS.accent,
  },
  compactOptionText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  compactOptionTextActive: {
    color: COLORS.text,
    fontWeight: '700',
  },
  compactOptionMult: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  goalChip: {
    flex: 1,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  goalChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  autoCalcBtn: {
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
  autoCalcBtnText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: '800',
  },
  macroSumNote: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  macroSumText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  utilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  utilityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  utilityText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  saveBtn: {
    height: 52,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  saveBtnText: {
    color: COLORS.accentText,
    fontSize: 16,
    fontWeight: '800',
  },
  btnPressed: {
    opacity: 0.85,
  },
});
