# FitBG — Mobile Fitness, Workout & Nutrition Tracker

**FitBG** is a modern, *local-first* mobile fitness and nutrition tracking application localized in Bulgarian, built with **Expo (React Native)**, **TypeScript**, and **Supabase**.

The app works completely offline using persisted on-device storage and supports bidirectional cloud synchronization via **Supabase Auth & PostgreSQL** (protected by Row-Level Security), as well as server-proxied AI meal photo analysis powered by a **Supabase Edge Function** and **Google Gemini Vision**.

---

## Key Features

### Strength Training & Workouts
- **Live Active Workout Tracker** — log weight, reps, set types (*Working*, *Warmup*, *Dropset*, *To Failure*), **RPE (6–10)** effort scale, and per-exercise notes.
- **Real-Time PR & 1RM Detection** — live personal record badges for heaviest weight and estimated 1-Rep Max (Epley formula).
- **Barbell Plate Calculator** — interactive SVG barbell visualizer computing exact plate combinations per side (20 kg / 15 kg / 10 kg bars + configurable plate inventory).
- **Configurable Rest Timer** — automatic countdown timer triggered after completing working sets.
- **Exercise Catalog & Custom Routines** — curated workout splits, 2D front/back muscle anatomy diagrams, custom user-created exercises, routine editing/reordering/duplication, and repeating or editing past workout sessions.

### Nutrition & Hydration
- **Daily Meal Diary** (*Breakfast, Lunch, Dinner, Snacks*) — automatic calorie and macronutrient targets (Mifflin-St Jeor BMR / TDEE) tailored to user goals.
- **4 Ways to Log Meals:**
  1. Fast search across a localized food database + 1-tap **Favorites** and **Recent** foods.
  2. **Barcode Scanner** integrated with Open Food Facts.
  3. **Combined Meal / Recipe Builder** with automatic total gram weight and macro calculation, plus proportional scaling when editing logged portions.
  4. **AI Meal Photo Scanner** via a server-side Supabase Edge Function (`analyze-meal`) and Google Gemini Vision, allowing per-ingredient review before saving.
- **Calendar Date Strip & Copy Meals** — browse historical nutrition days and copy an entire day or specific meal slot from any previous date.
- **Daily Hydration Tracker** with quick-add controls and daily progress tracking.

### Steps, Progress & Analytics
- **Android Health Connect Step Counter** with automatic `expo-sensors` pedometer fallback and local midnight rollover.
- **Interactive 2D Muscle Workload Heatmap** — front and back SVG body silhouettes color-coded by effective working sets (*7-Day*, *Current Week*, *30-Day* modes) with per-muscle recovery status.
- **Weekly Report & Week-over-Week Comparison** — automatic *This Week vs. Last Week* delta cards with native summary sharing.
- **Interactive SVG Trend Charts** for body weight, body circumference measurements (waist, chest, arm, thigh, hips), 7-day calories & protein, hydration, and daily consistency streaks.

---

## Tech Stack

- **Mobile Client:** Expo SDK 58, React Native 0.88, TypeScript, Expo Router (file-based routing)
- **State Management:** Zustand + AsyncStorage (*local-first* persistence)
- **Charts & Visualizations:** `react-native-svg` (interactive charts, 2D anatomical silhouettes, barbell plate diagram)
- **Device & Health Integrations:** `react-native-health-connect`, `expo-sensors`, `expo-camera`, `expo-image-picker`
- **Backend & Cloud Sync:** Supabase Auth, PostgreSQL (Row-Level Security), Supabase Edge Functions (Deno)
- **Build & Delivery:** EAS Build & EAS Update (Over-The-Air updates)

---

## Project Structure

```text
├── app/                        # Expo Router screens & navigation
│   ├── (tabs)/                 # Main tabs: Home, Nutrition, Workouts, Progress
│   ├── account.tsx             # Authentication & bidirectional cloud sync screen
│   ├── onboarding.tsx          # First-run profile & fitness goal setup
│   └── settings.tsx            # Profile settings, Health Connect & manual OTA check
├── src/
│   ├── components/             # Reusable UI components, SVG charts, modals & forms
│   ├── data/                   # Seeded exercises, foods & workout routines
│   ├── hooks/                  # Custom hooks (step counter, midnight rollover, cloud sync)
│   ├── lib/                    # Supabase client initialization
│   ├── services/               # Cloud sync, AI meal scanner, Open Food Facts, Health Connect
│   ├── store/                  # Zustand stores (fitness state & cloud sync status)
│   ├── theme/                  # Design tokens (colors, spacing, border radii)
│   ├── types/                  # TypeScript domain models & interfaces
│   └── utils/                  # Calculators (macros, 1RM, plates, streaks, 2D muscle heatmap)
└── supabase/
    ├── schema.sql              # PostgreSQL schema & Row-Level Security (RLS) policies
    └── functions/analyze-meal/ # Deno Edge Function for Gemini Vision meal analysis
```

---

## Getting Started

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/Daribol/FitBG.git
cd FitBG
npm install
```

### 2. Configure Environment Variables (Optional)

FitBG runs **100% offline/locally** out of the box with zero configuration. To enable Supabase Cloud Sync and the live AI Meal Photo Scanner, copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Fill in the public client variables in `.env`:

```env
EXPO_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<your-publishable-anon-key>
EXPO_PUBLIC_AI_MEAL_ENDPOINT=https://<your-project-ref>.supabase.co/functions/v1/analyze-meal
EXPO_PUBLIC_DAILY_AI_SCAN_LIMIT=5
```

> **Security Note:** Never store private server keys (such as `GEMINI_API_KEY`) inside `.env` or client code. Configure `GEMINI_API_KEY` strictly as a Supabase server secret (`supabase secrets set GEMINI_API_KEY="..."`).

### 3. Supabase Setup (Optional)

1. Execute [`supabase/schema.sql`](supabase/schema.sql) in your Supabase SQL Editor to create all tables and RLS policies.
2. Deploy the `analyze-meal` Edge Function located in [`supabase/functions/analyze-meal/index.ts`](supabase/functions/analyze-meal/index.ts).

### 4. Start the Development Server

```bash
npx expo start
```

> Note: Testing `react-native-health-connect` on a physical Android device requires a **Development** or **Preview APK** build (`npx expo run:android` or `npx eas-cli@latest build -p android --profile preview`), as custom native modules are not bundled in Expo Go.

---

## Quality Checks

```bash
npx tsc --noEmit          # TypeScript typecheck
npx eslint src app        # ESLint static analysis
```

---

## License

Released under the [MIT License](LICENSE).
