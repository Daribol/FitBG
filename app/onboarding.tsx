import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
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
import { useFitnessStore } from '../src/store/useFitnessStore';
import { COLORS, RADIUS, SPACING } from '../src/theme/colors';
import type { ActivityLevel, FitnessGoal, Gender } from '../src/types/fitness';
import {
  ACTIVITY_OPTIONS,
  calculateBMI,
  calculateNutritionPlan,
  GOAL_OPTIONS,
} from '../src/utils/nutritionCalculator';

const TOTAL_STEPS = 5;

export default function OnboardingScreen() {
  const existingProfile = useFitnessStore((s) => s.profile);
  const completeOnboarding = useFitnessStore((s) => s.completeOnboarding);

  const [step, setStep] = useState<number>(1);
  const [name, setName] = useState<string>(
    existingProfile.name === 'Атлет' ? '' : existingProfile.name ?? ''
  );
  const [gender, setGender] = useState<Gender>(existingProfile.gender);
  const [age, setAge] = useState<number>(existingProfile.age);
  const [heightCm, setHeightCm] = useState<number>(existingProfile.heightCm);
  const [weightKg, setWeightKg] = useState<number>(existingProfile.weightKg);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    existingProfile.activityLevel
  );
  const [goal, setGoal] = useState<FitnessGoal>(existingProfile.goal);

  const bmiInfo = useMemo(
    () => calculateBMI(weightKg, heightCm),
    [weightKg, heightCm]
  );

  const plan = useMemo(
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

  const macroPercentages = useMemo(() => {
    const totalCal =
      plan.proteinGoalG * 4 + plan.carbsGoalG * 4 + plan.fatsGoalG * 9;
    if (totalCal <= 0) return { p: 30, c: 45, f: 25 };
    const p = Math.round(((plan.proteinGoalG * 4) / totalCal) * 100);
    const f = Math.round(((plan.fatsGoalG * 9) / totalCal) * 100);
    const c = Math.max(0, 100 - p - f);
    return { p, c, f };
  }, [plan]);

  const handleNext = () => {
    if (step < TOTAL_STEPS) {
      setStep((s) => s + 1);
      return;
    }

    completeOnboarding({
      name: name.trim() || 'Атлет',
      gender,
      age,
      heightCm,
      weightKg,
      activityLevel,
      goal,
    });
    router.replace('/(tabs)');
  };

  const handleBack = () => {
    if (step > 1) {
      setStep((s) => s - 1);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Top bar with progress */}
        <View style={styles.topBar}>
          <Pressable
            onPress={handleBack}
            disabled={step === 1}
            style={[styles.backBtn, step === 1 && styles.backBtnDisabled]}
            accessibilityLabel="Назад"
          >
            <Ionicons
              name="chevron-back"
              size={22}
              color={step === 1 ? COLORS.textMuted : COLORS.text}
            />
          </Pressable>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${(step / TOTAL_STEPS) * 100}%` },
              ]}
            />
          </View>

          <Text style={styles.stepIndicator}>
            {step}/{TOTAL_STEPS}
          </Text>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {step === 1 && (
            <View style={styles.stepSection}>
              <Text style={styles.badge}>СТЪПКА 1 · ОСНОВНИ ДАННИ</Text>
              <Text style={styles.heading}>Нека настроим твоя профил</Text>
              <Text style={styles.description}>
                Използваме формулата на Mifflin-St Jeor за прецизно изчисляване
                на дневните ти калории, макроси и цел за крачки.
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Име или прякор (по избор)</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="напр. Георги или Мария"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.textInput}
                  selectionColor={COLORS.accent}
                  maxLength={28}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Пол</Text>
                <View style={styles.genderRow}>
                  <Pressable
                    onPress={() => setGender('male')}
                    style={[
                      styles.genderCard,
                      gender === 'male' && styles.cardSelected,
                    ]}
                  >
                    <Ionicons
                      name="male"
                      size={28}
                      color={
                        gender === 'male' ? COLORS.accent : COLORS.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.genderText,
                        gender === 'male' && styles.textSelected,
                      ]}
                    >
                      Мъж
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setGender('female')}
                    style={[
                      styles.genderCard,
                      gender === 'female' && styles.cardSelected,
                    ]}
                  >
                    <Ionicons
                      name="female"
                      size={28}
                      color={
                        gender === 'female' ? COLORS.accent : COLORS.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.genderText,
                        gender === 'female' && styles.textSelected,
                      ]}
                    >
                      Жена
                    </Text>
                  </Pressable>
                </View>
              </View>

              <StepperInput
                label="Възраст"
                value={age}
                unit="год."
                min={14}
                max={95}
                step={1}
                onChange={setAge}
              />
            </View>
          )}

          {step === 2 && (
            <View style={styles.stepSection}>
              <Text style={styles.badge}>СТЪПКА 2 · ТЕЛЕСНИ МЕРКИ</Text>
              <Text style={styles.heading}>Какви са твоите ръст и тегло?</Text>
              <Text style={styles.description}>
                Тези данни определят базовия ти метаболизъм (BMR) и изгорените
                калории от крачките ти.
              </Text>

              <View style={styles.cardBox}>
                <StepperInput
                  label="Ръст"
                  value={heightCm}
                  unit="см"
                  min={120}
                  max={230}
                  step={1}
                  onChange={setHeightCm}
                />

                <View style={styles.divider} />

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
              </View>

              <View style={styles.bmiCard}>
                <View>
                  <Text style={styles.bmiTitle}>Индекс на телесна маса (ИТМ)</Text>
                  <Text style={styles.bmiSub}>{bmiInfo.categoryBg}</Text>
                </View>
                <View style={styles.bmiPill}>
                  <Text style={styles.bmiValue}>{bmiInfo.bmi}</Text>
                </View>
              </View>
            </View>
          )}

          {step === 3 && (
            <View style={styles.stepSection}>
              <Text style={styles.badge}>СТЪПКА 3 · АКТИВНОСТ</Text>
              <Text style={styles.heading}>Колко си активен през седмицата?</Text>
              <Text style={styles.description}>
                Избери нивото, което най-точно описва ежедневието и тренировките
                ти.
              </Text>

              <View style={styles.optionList}>
                {ACTIVITY_OPTIONS.map((option) => {
                  const selected = activityLevel === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => setActivityLevel(option.value)}
                      style={[styles.optionCard, selected && styles.cardSelected]}
                    >
                      <View style={styles.optionHeader}>
                        <Text
                          style={[
                            styles.optionTitle,
                            selected && styles.textSelected,
                          ]}
                        >
                          {option.label}
                        </Text>
                        <View
                          style={[
                            styles.multiplierPill,
                            selected && styles.multiplierPillSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.multiplierText,
                              selected && styles.multiplierTextSelected,
                            ]}
                          >
                            ×{option.multiplier}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.optionSubtitle}>{option.subtitle}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {step === 4 && (
            <View style={styles.stepSection}>
              <Text style={styles.badge}>СТЪПКА 4 · ОСНОВНА ЦЕЛ</Text>
              <Text style={styles.heading}>Каква е твоята главна цел?</Text>
              <Text style={styles.description}>
                Можеш да промениш целта или да зададеш ръчни стойности по всяко
                време в Настройки.
              </Text>

              <View style={styles.optionList}>
                {GOAL_OPTIONS.map((option) => {
                  const selected = goal === option.value;
                  const iconName =
                    option.value === 'lose'
                      ? 'flame-outline'
                      : option.value === 'gain'
                        ? 'barbell-outline'
                        : 'shield-checkmark-outline';
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => setGoal(option.value)}
                      style={[
                        styles.goalCard,
                        selected && styles.cardSelected,
                      ]}
                    >
                      <View
                        style={[
                          styles.goalIconWrap,
                          selected && styles.goalIconWrapSelected,
                        ]}
                      >
                        <Ionicons
                          name={iconName}
                          size={24}
                          color={selected ? COLORS.accentText : COLORS.accent}
                        />
                      </View>
                      <View style={styles.goalBody}>
                        <View style={styles.optionHeader}>
                          <Text
                            style={[
                              styles.optionTitle,
                              selected && styles.textSelected,
                            ]}
                          >
                            {option.label}
                          </Text>
                        </View>
                        <Text style={styles.optionSubtitle}>
                          {option.subtitle}
                        </Text>
                        <Text style={styles.goalDelta}>
                          {option.calorieDeltaLabel}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {step === 5 && (
            <View style={styles.stepSection}>
              <Text style={styles.badge}>СТЪПКА 5 · ПЕРСОНАЛЕН ПЛАН</Text>
              <Text style={styles.heading}>Твоят дневен план е готов</Text>
              <Text style={styles.description}>
                Изчислен специално според твоите мерки, активност и цел.
              </Text>

              {/* Calorie Hero */}
              <View style={styles.planHeroCard}>
                <Text style={styles.planHeroLabel}>ДНЕВНА ЦЕЛ КАЛОРИИ</Text>
                <View style={styles.planCalRow}>
                  <Text style={styles.planCalValue}>
                    {plan.dailyCalorieGoal}
                  </Text>
                  <Text style={styles.planCalUnit}>kcal</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>BMR: {plan.bmr} kcal</Text>
                  <Text style={styles.metaDot}>•</Text>
                  <Text style={styles.metaText}>TDEE: {plan.tdee} kcal</Text>
                </View>

                {/* Macros Grid */}
                <View style={styles.macroGrid}>
                  <View style={styles.macroCard}>
                    <View
                      style={[styles.macroDot, { backgroundColor: COLORS.protein }]}
                    />
                    <Text style={styles.macroName}>Белтъчини</Text>
                    <Text style={styles.macroGrams}>{plan.proteinGoalG} г</Text>
                    <Text style={styles.macroPct}>{macroPercentages.p}%</Text>
                  </View>

                  <View style={styles.macroCard}>
                    <View
                      style={[styles.macroDot, { backgroundColor: COLORS.carbs }]}
                    />
                    <Text style={styles.macroName}>Въглехидрати</Text>
                    <Text style={styles.macroGrams}>{plan.carbsGoalG} г</Text>
                    <Text style={styles.macroPct}>{macroPercentages.c}%</Text>
                  </View>

                  <View style={styles.macroCard}>
                    <View
                      style={[styles.macroDot, { backgroundColor: COLORS.fats }]}
                    />
                    <Text style={styles.macroName}>Мазнини</Text>
                    <Text style={styles.macroGrams}>{plan.fatsGoalG} г</Text>
                    <Text style={styles.macroPct}>{macroPercentages.f}%</Text>
                  </View>
                </View>
              </View>

              {/* Steps & Water row */}
              <View style={styles.twoColRow}>
                <View style={styles.smallStatCard}>
                  <Ionicons name="footsteps" size={20} color={COLORS.steps} />
                  <Text style={styles.smallStatValue}>
                    {plan.dailyStepGoal.toLocaleString('bg-BG')}
                  </Text>
                  <Text style={styles.smallStatLabel}>Цел крачки / ден</Text>
                </View>

                <View style={styles.smallStatCard}>
                  <Ionicons name="water" size={20} color={COLORS.water} />
                  <Text style={styles.smallStatValue}>
                    {(plan.waterGoalMl / 1000).toFixed(1)} л
                  </Text>
                  <Text style={styles.smallStatLabel}>Препоръчана вода</Text>
                </View>
              </View>

              {/* Suggested Starter Workout Split */}
              <View style={styles.splitCard}>
                <View style={styles.splitHeader}>
                  <View style={styles.splitTitleWrap}>
                    <Text style={styles.splitBadge}>ПРЕПОРЪЧАНА ПРОГРАМА</Text>
                    <Text style={styles.splitName}>{plan.starterSplit.name}</Text>
                  </View>
                  <View style={styles.splitFreqPill}>
                    <Text style={styles.splitFreqText}>
                      {plan.starterSplit.frequency}
                    </Text>
                  </View>
                </View>
                <Text style={styles.splitDesc}>
                  {plan.starterSplit.description}
                </Text>

                <View style={styles.splitDays}>
                  {plan.starterSplit.days.map((d) => (
                    <View key={d.dayLabel} style={styles.splitDayRow}>
                      <View style={styles.splitDayTag}>
                        <Text style={styles.splitDayTagText}>{d.dayLabel}</Text>
                      </View>
                      <View style={styles.splitDayContent}>
                        <Text style={styles.splitDayFocus}>{d.focus}</Text>
                        <Text style={styles.splitDayDetails}>{d.details}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Bottom CTA */}
        <View style={styles.footer}>
          <Pressable
            onPress={handleNext}
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed && styles.primaryBtnPressed,
            ]}
          >
            <Text style={styles.primaryBtnText}>
              {step === TOTAL_STEPS ? 'Запази плана и започни' : 'Напред'}
            </Text>
            <Ionicons
              name={step === TOTAL_STEPS ? 'checkmark-circle' : 'arrow-forward'}
              size={20}
              color={COLORS.accentText}
            />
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    gap: SPACING.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnDisabled: {
    opacity: 0.35,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accent,
  },
  stepIndicator: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    minWidth: 28,
    textAlign: 'right',
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxxl,
  },
  stepSection: {
    gap: SPACING.lg,
    paddingTop: SPACING.sm,
  },
  badge: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heading: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  description: {
    color: COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 22,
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
    height: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '600',
  },
  genderRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  genderCard: {
    flex: 1,
    height: 108,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  cardSelected: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentMuted,
  },
  genderText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '700',
  },
  textSelected: {
    color: COLORS.text,
  },
  cardBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  bmiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  bmiTitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  bmiSub: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
  },
  bmiPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  bmiValue: {
    color: COLORS.accent,
    fontSize: 18,
    fontWeight: '800',
  },
  optionList: {
    gap: SPACING.md,
  },
  optionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: 6,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  optionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  optionSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  multiplierPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
  },
  multiplierPillSelected: {
    backgroundColor: COLORS.accent,
  },
  multiplierText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  multiplierTextSelected: {
    color: COLORS.accentText,
  },
  goalCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  goalIconWrap: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalIconWrapSelected: {
    backgroundColor: COLORS.accent,
  },
  goalBody: {
    flex: 1,
    gap: 4,
  },
  goalDelta: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  planHeroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1.5,
    borderColor: COLORS.accentBorder,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  planHeroLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  planCalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  planCalValue: {
    color: COLORS.accent,
    fontSize: 46,
    fontWeight: '900',
    letterSpacing: -1,
  },
  planCalUnit: {
    color: COLORS.textSecondary,
    fontSize: 18,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  metaText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  metaDot: {
    color: COLORS.textMuted,
  },
  macroGrid: {
    flexDirection: 'row',
    width: '100%',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  macroCard: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    alignItems: 'center',
    gap: 4,
  },
  macroDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  macroName: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  macroGrams: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  macroPct: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  smallStatCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: 6,
  },
  smallStatValue: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
  },
  smallStatLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  splitCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  splitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  splitTitleWrap: {
    flex: 1,
    gap: 2,
  },
  splitBadge: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  splitName: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  splitFreqPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceElevated,
  },
  splitFreqText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  splitDesc: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  splitDays: {
    gap: SPACING.sm,
  },
  splitDayRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  splitDayTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.accentMuted,
  },
  splitDayTagText: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '800',
  },
  splitDayContent: {
    flex: 1,
    gap: 2,
  },
  splitDayFocus: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  splitDayDetails: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  footer: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  primaryBtn: {
    height: 54,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  primaryBtnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  primaryBtnText: {
    color: COLORS.accentText,
    fontSize: 16,
    fontWeight: '800',
  },
});
