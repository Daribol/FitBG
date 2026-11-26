import type {
  ActivityLevel,
  FitnessGoal,
  NutritionCalculationInput,
  NutritionPlan,
  StarterWorkoutSplit,
} from '../types/fitness';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export interface ActivityOption {
  value: ActivityLevel;
  label: string;
  subtitle: string;
  multiplier: number;
}

export const ACTIVITY_OPTIONS: ActivityOption[] = [
  {
    value: 'sedentary',
    label: 'Заседнал начин на живот',
    subtitle: 'Офис работа, минимално движение без тренировки',
    multiplier: 1.2,
  },
  {
    value: 'light',
    label: 'Лека активност',
    subtitle: '1–2 леки тренировки седмично или редовни разходки',
    multiplier: 1.375,
  },
  {
    value: 'moderate',
    label: 'Умерена активност',
    subtitle: '3–4 силови или кардио тренировки седмично',
    multiplier: 1.55,
  },
  {
    value: 'active',
    label: 'Висока активност',
    subtitle: '5–6 интензивни тренировки седмично',
    multiplier: 1.725,
  },
  {
    value: 'very_active',
    label: 'Много висока активност',
    subtitle: 'Ежедневни тежки тренировки или физическа работа',
    multiplier: 1.9,
  },
];

export interface GoalOption {
  value: FitnessGoal;
  label: string;
  shortLabel: string;
  subtitle: string;
  calorieDeltaLabel: string;
}

export const GOAL_OPTIONS: GoalOption[] = [
  {
    value: 'lose',
    label: 'Отслабване и релеф',
    shortLabel: 'Отслабване',
    subtitle: 'Умерен калориен дефицит и висок прием на белтъчини',
    calorieDeltaLabel: '−450 kcal/ден',
  },
  {
    value: 'maintain',
    label: 'Поддържане на форма',
    shortLabel: 'Поддържане',
    subtitle: 'Балансирани калории за стабилно тегло и енергия',
    calorieDeltaLabel: 'Баланс (TDEE)',
  },
  {
    value: 'gain',
    label: 'Качване на мускулна маса',
    shortLabel: 'Мускулна маса',
    subtitle: 'Контролиран излишък за чист мускулен растеж',
    calorieDeltaLabel: '+300 kcal/ден',
  },
];

export function getActivityLabel(level: ActivityLevel): string {
  return (
    ACTIVITY_OPTIONS.find((item) => item.value === level)?.label ??
    'Умерена активност'
  );
}

export function getGoalLabel(goal: FitnessGoal): string {
  return (
    GOAL_OPTIONS.find((item) => item.value === goal)?.shortLabel ?? 'Поддържане'
  );
}

/**
 * Mifflin-St Jeor equation for Basal Metabolic Rate (BMR).
 * Male:   10 * weight(kg) + 6.25 * height(cm) - 5 * age + 5
 * Female: 10 * weight(kg) + 6.25 * height(cm) - 5 * age - 161
 */
export function calculateBMR(
  gender: NutritionCalculationInput['gender'],
  weightKg: number,
  heightCm: number,
  age: number
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(gender === 'male' ? base + 5 : base - 161);
}

export function calculateBMI(weightKg: number, heightCm: number): {
  bmi: number;
  categoryBg: string;
} {
  const heightM = heightCm / 100;
  if (heightM <= 0) {
    return { bmi: 0, categoryBg: 'Невалиден ръст' };
  }
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  let categoryBg = 'Нормално тегло';
  if (bmi < 18.5) categoryBg = 'Поднормено тегло';
  else if (bmi < 25) categoryBg = 'Нормално тегло';
  else if (bmi < 30) categoryBg = 'Наднормено тегло';
  else categoryBg = 'Затлъстяване';

  return { bmi, categoryBg };
}

/** kcal per step per kg of body weight (≈0.046 kcal/step at 80 kg). */
export const STEP_CALORIE_FACTOR = 0.00057;

/**
 * Estimates kcal burned from walking steps based on body weight:
 * steps * weightKg * 0.00057
 */
export function calculateStepCalories(steps: number, weightKg: number): number {
  if (steps <= 0 || weightKg <= 0) return 0;
  return Math.round(steps * weightKg * STEP_CALORIE_FACTOR);
}

/** Approximate walking distance in km; stride length ≈ 0.415 × height. */
export function calculateStepDistanceKm(steps: number, heightCm: number): number {
  if (steps <= 0) return 0;
  const strideM = (heightCm > 0 ? heightCm : 170) * 0.415 / 100;
  return (steps * strideM) / 1000;
}

/**
 * Remaining calories = Goal - Consumed + Burned (steps burn adds allowance).
 */
export function calculateRemainingCalories(
  goal: number,
  consumed: number,
  burned: number
): number {
  return Math.round(goal - consumed + burned);
}

/** Epley estimated one-rep max. */
export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

export function getRecommendedStepGoal(
  goal: FitnessGoal,
  activityLevel: ActivityLevel
): number {
  const baseByGoal: Record<FitnessGoal, number> = {
    lose: 10000,
    maintain: 8500,
    gain: 7500,
  };

  let steps = baseByGoal[goal];
  if (activityLevel === 'sedentary') {
    steps = Math.max(7000, steps - 1000);
  } else if (activityLevel === 'active' || activityLevel === 'very_active') {
    steps += 1500;
  }

  return Math.round(steps / 500) * 500;
}

export function getSuggestedWorkoutSplit(
  goal: FitnessGoal,
  activityLevel: ActivityLevel
): StarterWorkoutSplit {
  if (activityLevel === 'sedentary' || activityLevel === 'light') {
    return {
      name: 'Цяло тяло (3 дни)',
      frequency: '3 тренировки / седмица',
      description:
        'Идеален старт за изграждане на техника, сила и постоянство без претоварване.',
      days: [
        {
          dayLabel: 'Ден 1',
          focus: 'Цяло тяло A',
          details: 'Клек, Лежанка, Гребане с щанга, Раменна преса, Планк',
        },
        {
          dayLabel: 'Ден 2',
          focus: 'Цяло тяло B',
          details: 'Румънска тяга, Набирания / Скрипец, Напади, Бицепс и Трицепс',
        },
        {
          dayLabel: 'Ден 3',
          focus: 'Цяло тяло C',
          details: 'Лег преса, Полулег с дъмбели, Гребане на кабел, Корем',
        },
      ],
    };
  }

  if (goal === 'gain' || activityLevel === 'active' || activityLevel === 'very_active') {
    return {
      name: 'Push / Pull / Legs (5 дни)',
      frequency: '5 тренировки / седмица',
      description:
        'Оптимален обем за мускулна хипертрофия и прогресивно натоварване.',
      days: [
        {
          dayLabel: 'Ден 1',
          focus: 'Push (Бутащи)',
          details: 'Гърди, предно/средно рамо и трицепс',
        },
        {
          dayLabel: 'Ден 2',
          focus: 'Pull (Дърпащи)',
          details: 'Гръб, задно рамо и бицепс',
        },
        {
          dayLabel: 'Ден 3',
          focus: 'Legs (Крака)',
          details: 'Квадрицепс, задно бедро, седалище, прасци и корем',
        },
        {
          dayLabel: 'Ден 4',
          focus: 'Горна част',
          details: 'Фокус върху гърди, гръб и рамене с умерен обем',
        },
        {
          dayLabel: 'Ден 5',
          focus: 'Долна част + Корем',
          details: 'Силови упражнения за бедра, седалище и ядро',
        },
      ],
    };
  }

  return {
    name: 'Горна / Долна част (4 дни)',
    frequency: '4 тренировки / седмица',
    description:
      'Отличен баланс между сила, възстановяване и изгаряне на калории.',
    days: [
      {
        dayLabel: 'Ден 1',
        focus: 'Горна част A',
        details: 'Лежанка, Гребане с щанга, Раменна преса, Сгъване за бицепс',
      },
      {
        dayLabel: 'Ден 2',
        focus: 'Долна част A',
        details: 'Клек с щанга, Румънска тяга, Лег преса, Прасци',
      },
      {
        dayLabel: 'Ден 3',
        focus: 'Горна част B',
        details: 'Полулег с дъмбели, Горен скрипец, Странично разтваряне, Трицепс',
      },
      {
        dayLabel: 'Ден 4',
        focus: 'Долна част B',
        details: 'Български клек, Хип тръст, Бедрено сгъване, Корем',
      },
    ],
  };
}

/**
 * Full Mifflin-St Jeor + Activity Multiplier + Goal Adjustment calculator.
 */
export function calculateNutritionPlan(
  input: NutritionCalculationInput
): NutritionPlan {
  const safeAge = Math.max(14, Math.min(95, Math.round(input.age)));
  const safeHeight = Math.max(120, Math.min(230, Math.round(input.heightCm)));
  const safeWeight = Math.max(35, Math.min(250, Number(input.weightKg)));

  const bmr = calculateBMR(input.gender, safeWeight, safeHeight, safeAge);
  const multiplier = ACTIVITY_MULTIPLIERS[input.activityLevel];
  const tdee = Math.round(bmr * multiplier);

  // Goal calorie adjustment
  let targetCalories = tdee;
  if (input.goal === 'lose') {
    const deficit = Math.min(550, Math.max(350, Math.round(tdee * 0.18)));
    targetCalories = tdee - deficit;
  } else if (input.goal === 'gain') {
    targetCalories = tdee + 300;
  }

  // Healthy minimum calorie floor
  const minCalories = input.gender === 'male' ? 1500 : 1200;
  const dailyCalorieGoal = Math.max(
    minCalories,
    Math.round(targetCalories / 10) * 10
  );

  // Protein: 2.0 g/kg for fat loss (muscle preservation), 1.8 g/kg for maintain/gain
  const proteinMultiplier = input.goal === 'lose' ? 2.0 : 1.8;
  const maxProteinG = Math.round((dailyCalorieGoal * 0.4) / 4);
  const proteinGoalG = Math.min(
    maxProteinG,
    Math.max(70, Math.round(safeWeight * proteinMultiplier))
  );

  // Fats: ~25% of calories, minimum 0.7 g/kg for hormonal health
  const fatsByPercent = Math.round((dailyCalorieGoal * 0.25) / 9);
  const minFatsG = Math.round(safeWeight * 0.7);
  const maxFatsG = Math.round((dailyCalorieGoal * 0.35) / 9);
  const fatsGoalG = Math.min(maxFatsG, Math.max(minFatsG, fatsByPercent));

  // Carbs: remaining calories
  const usedCalories = proteinGoalG * 4 + fatsGoalG * 9;
  const remainingCalories = Math.max(200, dailyCalorieGoal - usedCalories);
  const carbsGoalG = Math.round(remainingCalories / 4);

  const dailyStepGoal = getRecommendedStepGoal(input.goal, input.activityLevel);
  const waterGoalMl = Math.round((safeWeight * 35) / 100) * 100;
  const { bmi, categoryBg } = calculateBMI(safeWeight, safeHeight);
  const starterSplit = getSuggestedWorkoutSplit(input.goal, input.activityLevel);

  return {
    bmr,
    tdee,
    dailyCalorieGoal,
    proteinGoalG,
    carbsGoalG,
    fatsGoalG,
    dailyStepGoal,
    waterGoalMl,
    bmi,
    bmiCategoryBg: categoryBg,
    starterSplit,
  };
}

export function getTodayDateKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDateKeyOffset(
  daysOffset: number,
  baseDateKey?: string
): string {
  let date = new Date();
  if (baseDateKey) {
    const [y, m, d] = baseDateKey.split('-').map(Number);
    if (y && m && d) {
      date = new Date(y, m - 1, d, 12, 0, 0);
    }
  }
  date.setDate(date.getDate() + daysOffset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const BG_DAYS = [
  'Неделя',
  'Понеделник',
  'Вторник',
  'Сряда',
  'Четвъртък',
  'Петък',
  'Събота',
];

const BG_MONTHS = [
  'януари',
  'февруари',
  'март',
  'април',
  'май',
  'юни',
  'юли',
  'август',
  'септември',
  'октомври',
  'ноември',
  'декември',
];

export function formatBulgarianDate(date: Date = new Date()): string {
  const dayName = BG_DAYS[date.getDay()];
  const dayNum = date.getDate();
  const monthName = BG_MONTHS[date.getMonth()];
  return `${dayName}, ${dayNum} ${monthName}`;
}

export function formatDateKeyShortBg(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const monthIdx = Number(parts[1]) - 1;
  const dayNum = Number(parts[2]);
  const month = BG_MONTHS[monthIdx]?.slice(0, 3) ?? parts[1];
  return `${dayNum} ${month}`;
}
