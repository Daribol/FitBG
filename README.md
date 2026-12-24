# FitBG — Mobile Fitness, Workout & Nutrition Tracker

**FitBG** is a *local-first* mobile fitness and nutrition tracking application localized in Bulgarian, built with **Expo (React Native)**, **TypeScript**, and **Supabase**.

The application operates seamlessly offline using persisted on-device storage and provides bidirectional cloud synchronization via **Supabase Auth & PostgreSQL** (secured with Row-Level Security), alongside server-proxied AI meal photo analysis powered by **Supabase Edge Functions** and **Google Gemini Vision**.

---

## Core Capabilities

### Strength Training & Workouts
- **Live Active Workout Tracker** — track weight, reps, set types (*Working*, *Warmup*, *Dropset*, *To Failure*), **RPE (6–10)** effort scale, and exercise-specific notes.
- **Real-Time PR & 1RM Detection** — live personal record indicators for max weight and estimated 1-Rep Max (Epley formula).
- **Barbell Plate Calculator** — interactive SVG barbell visualizer showing exact plate loading per side.
- **Configurable Rest Timer** — automatic countdown timer triggered after completing working sets.
- **Exercise Catalog & Custom Routines** — curated workout splits, 2D front/back muscle anatomy diagrams, custom user-defined exercises, routine editing/reordering/duplication, and historical workout editing.

### Nutrition & Hydration
- **Daily Meal Diary** (*Breakfast, Lunch, Dinner, Snacks*) — personalized calorie and macronutrient targets (Mifflin-St Jeor BMR / TDEE).
- **Multi-Modal Food Logging:**
  - Localized food search with 1-tap **Favorites** and **Recent** items.
  - **Barcode Scanner** integrated with Open Food Facts.
  - **Combined Meal / Recipe Builder** with automatic total gram weight and macro recalculation, plus proportional gram scaling on edit.
  - **AI Meal Photo Scanner** powered by a server-side Supabase Edge Function and Google Gemini Vision with ingredient-level review.
- **Calendar Date Strip & Meal Copying** — inspect past days and copy full days or individual meals across dates.
- **Daily Hydration Tracking** with quick-add controls and daily goal progress.

### Steps, Progress & Analytics
- **Android Health Connect Integration** with automatic pedometer sensor fallback and local midnight rollover.
- **Interactive 2D Muscle Workload Heatmap** — front and back SVG body silhouettes color-coded by effective working sets (*7-Day*, *Current Week*, *30-Day* views) with per-muscle recovery status.
- **Weekly Report & Week-over-Week Comparison** — automatic *This Week vs. Last Week* delta cards with native summary sharing.
- **Interactive SVG Trend Charts** for body weight, body circumference measurements, 7-day calories & protein, hydration, and daily consistency streaks.

---

## Architecture & Tech Stack

- **Mobile Client:** Expo, React Native, TypeScript, Expo Router
- **State Management:** Zustand + AsyncStorage (*local-first* persistence)
- **Visualizations:** `react-native-svg` (custom charts, 2D anatomical heatmaps, barbell plate diagrams)
- **Device & Health APIs:** Android Health Connect, pedometer sensors, camera & media APIs
- **Backend & Security:** Supabase Auth, PostgreSQL with Row-Level Security (RLS), Deno Edge Functions
- **Delivery:** EAS Build & EAS Update (Over-The-Air updates)

---

## License

Copyright (C) 2026 Darin Bolgurov.

This project is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — see the [LICENSE](LICENSE) file for full terms and conditions. Any derivative work, redistribution, or network/cloud deployment of modified versions must disclose its complete source code under the same AGPL-3.0 license.
