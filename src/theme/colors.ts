export const COLORS = {
  // Backgrounds
  bg: '#090B0E',
  surface: '#12161C',
  surfaceElevated: '#1A2029',
  surfacePressed: '#222A36',

  // Borders
  border: '#242C38',
  borderStrong: '#334155',

  // Primary brand accent (high-contrast electric lime for gym readability)
  accent: '#C6FF33',
  accentMuted: 'rgba(198, 255, 51, 0.14)',
  accentBorder: 'rgba(198, 255, 51, 0.35)',
  accentText: '#090B0E',

  // Semantic & macro colors
  protein: '#38BDF8',
  proteinMuted: 'rgba(56, 189, 248, 0.14)',
  carbs: '#F59E0B',
  carbsMuted: 'rgba(245, 158, 11, 0.14)',
  fats: '#F472B6',
  fatsMuted: 'rgba(244, 114, 182, 0.14)',

  steps: '#34D399',
  stepsMuted: 'rgba(52, 211, 153, 0.14)',
  water: '#60A5FA',
  waterMuted: 'rgba(96, 165, 250, 0.14)',
  calories: '#FB923C',
  caloriesMuted: 'rgba(251, 146, 60, 0.14)',

  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
  dangerMuted: 'rgba(239, 68, 68, 0.14)',

  // Typography
  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;
