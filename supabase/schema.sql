-- ============================================================================
-- FitBG — Supabase Cloud Sync & Auth Schema (Phase 5)
-- ============================================================================
-- Provisions all tables, Row Level Security (RLS) policies, Data API grants,
-- indexes, and store-compliant self-service account deletion RPC.
--
-- Tables:
--   1. public.profiles          — 1:1 UserProfile synced per authenticated user
--   2. public.workout_sessions  — WorkoutSession history (exercises stored as JSONB)
--   3. public.food_logs         — FoodLog nutrition diary entries
--   4. public.daily_activity    — DailyActivity (steps, step goal, calories, water)
--
-- Functions:
--   - public.touch_updated_at()     — Automatic updated_at timestamp trigger
--   - public.delete_own_account()   — Store-compliant self-service account deletion
-- ============================================================================

grant usage on schema public to anon, authenticated;

-- Helper trigger function to keep `updated_at` current on row updates
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

-- ============================================================================
-- 1. PROFILES (`UserProfile`)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Атлет',
  gender text not null default 'male' check (gender in ('male', 'female')),
  age integer not null default 27 check (age between 12 and 120),
  height_cm numeric(5, 1) not null default 180,
  weight_kg numeric(5, 1) not null default 80,
  activity_level text not null default 'moderate' check (
    activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')
  ),
  goal text not null default 'maintain' check (goal in ('lose', 'maintain', 'gain')),
  daily_calorie_goal integer not null default 2400 check (daily_calorie_goal >= 500),
  protein_goal_g integer not null default 160 check (protein_goal_g >= 0),
  carbs_goal_g integer not null default 260 check (carbs_goal_g >= 0),
  fats_goal_g integer not null default 75 check (fats_goal_g >= 0),
  daily_step_goal integer not null default 8000 check (daily_step_goal >= 500),
  onboarding_completed boolean not null default false,
  is_manual_goal_override boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

alter table public.profiles enable row level security;
revoke all on table public.profiles from anon;
grant select, insert, update, delete on table public.profiles to authenticated;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles for delete
  to authenticated
  using ((select auth.uid()) = id);

-- ============================================================================
-- 2. WORKOUT SESSIONS (`WorkoutSession`)
-- ============================================================================
-- Composite primary key `(user_id, id)` allows offline-generated client IDs
-- (e.g. `session-173...`) to upsert idempotently without cross-user collisions.
create table if not exists public.workout_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  date date not null,
  title text not null,
  exercises jsonb not null default '[]'::jsonb,
  duration_min integer,
  completed boolean not null default true,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_workout_sessions_user_date
  on public.workout_sessions (user_id, date desc);

drop trigger if exists trg_workout_sessions_updated_at on public.workout_sessions;
create trigger trg_workout_sessions_updated_at
  before update on public.workout_sessions
  for each row execute function public.touch_updated_at();

alter table public.workout_sessions enable row level security;
revoke all on table public.workout_sessions from anon;
grant select, insert, update, delete on table public.workout_sessions to authenticated;

drop policy if exists "Users can read own workout sessions" on public.workout_sessions;
create policy "Users can read own workout sessions"
  on public.workout_sessions for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own workout sessions" on public.workout_sessions;
create policy "Users can insert own workout sessions"
  on public.workout_sessions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own workout sessions" on public.workout_sessions;
create policy "Users can update own workout sessions"
  on public.workout_sessions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own workout sessions" on public.workout_sessions;
create policy "Users can delete own workout sessions"
  on public.workout_sessions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 3. FOOD LOGS (`FoodLog`)
-- ============================================================================
create table if not exists public.food_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  date date not null,
  meal text not null check (meal in ('Закуска', 'Обяд', 'Вечеря', 'Снакс')),
  name text not null,
  calories integer not null default 0 check (calories >= 0),
  protein_g numeric(6, 1) not null default 0 check (protein_g >= 0),
  carbs_g numeric(6, 1) not null default 0 check (carbs_g >= 0),
  fats_g numeric(6, 1) not null default 0 check (fats_g >= 0),
  grams integer not null default 100 check (grams >= 1),
  source text not null default 'manual' check (source in ('manual', 'barcode', 'ai_photo')),
  ingredients jsonb,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.food_logs add column if not exists ingredients jsonb;

create index if not exists idx_food_logs_user_date
  on public.food_logs (user_id, date desc);

drop trigger if exists trg_food_logs_updated_at on public.food_logs;
create trigger trg_food_logs_updated_at
  before update on public.food_logs
  for each row execute function public.touch_updated_at();

alter table public.food_logs enable row level security;
revoke all on table public.food_logs from anon;
grant select, insert, update, delete on table public.food_logs to authenticated;

drop policy if exists "Users can read own food logs" on public.food_logs;
create policy "Users can read own food logs"
  on public.food_logs for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own food logs" on public.food_logs;
create policy "Users can insert own food logs"
  on public.food_logs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own food logs" on public.food_logs;
create policy "Users can update own food logs"
  on public.food_logs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own food logs" on public.food_logs;
create policy "Users can delete own food logs"
  on public.food_logs for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 4. DAILY ACTIVITY (`DailyActivity`)
-- ============================================================================
create table if not exists public.daily_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  steps integer not null default 0 check (steps >= 0),
  step_goal integer not null default 8000 check (step_goal >= 0),
  calories_from_steps integer not null default 0 check (calories_from_steps >= 0),
  water_ml integer not null default 0 check (water_ml >= 0),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, date)
);

create index if not exists idx_daily_activity_user_date
  on public.daily_activity (user_id, date desc);

drop trigger if exists trg_daily_activity_updated_at on public.daily_activity;
create trigger trg_daily_activity_updated_at
  before update on public.daily_activity
  for each row execute function public.touch_updated_at();

alter table public.daily_activity enable row level security;
revoke all on table public.daily_activity from anon;
grant select, insert, update, delete on table public.daily_activity to authenticated;

drop policy if exists "Users can read own daily activity" on public.daily_activity;
create policy "Users can read own daily activity"
  on public.daily_activity for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own daily activity" on public.daily_activity;
create policy "Users can insert own daily activity"
  on public.daily_activity for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own daily activity" on public.daily_activity;
create policy "Users can update own daily activity"
  on public.daily_activity for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own daily activity" on public.daily_activity;
create policy "Users can delete own daily activity"
  on public.daily_activity for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 5. WEIGHT LOGS (`WeightEntry`)
-- ============================================================================
create table if not exists public.weight_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  weight_kg numeric(5, 1) not null check (weight_kg between 25 and 350),
  note text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, date)
);

create index if not exists idx_weight_logs_user_date
  on public.weight_logs (user_id, date desc);

drop trigger if exists trg_weight_logs_updated_at on public.weight_logs;
create trigger trg_weight_logs_updated_at
  before update on public.weight_logs
  for each row execute function public.touch_updated_at();

alter table public.weight_logs enable row level security;
revoke all on table public.weight_logs from anon;
grant select, insert, update, delete on table public.weight_logs to authenticated;

drop policy if exists "Users can read own weight logs" on public.weight_logs;
create policy "Users can read own weight logs"
  on public.weight_logs for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own weight logs" on public.weight_logs;
create policy "Users can insert own weight logs"
  on public.weight_logs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own weight logs" on public.weight_logs;
create policy "Users can update own weight logs"
  on public.weight_logs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own weight logs" on public.weight_logs;
create policy "Users can delete own weight logs"
  on public.weight_logs for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 5. STORE-COMPLIANT SELF-SERVICE ACCOUNT DELETION RPC
-- ============================================================================
-- Apple App Store Guideline 5.1.1(v) & Google Play Data Safety require users
-- who create an account in-app to be able to permanently delete their account
-- and associated cloud data directly from the app.
-- Because all public tables reference `auth.users(id) on delete cascade`,
-- deleting the caller's `auth.users` row atomically removes all cloud data.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  if caller_id is null then
    raise exception 'Not authenticated';
  end if;

  delete from auth.users where id = caller_id;
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
