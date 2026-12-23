import type { WorkoutSession, WorkoutSet } from '../types/fitness';

export function parseNumber(value: string): number {
  const n = parseFloat(value.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function formatKg(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function sortSessionsNewestFirst(
  sessions: WorkoutSession[]
): WorkoutSession[] {
  // Array.prototype.sort is stable: same-day sessions keep store order (newest first).
  return [...sessions].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function getSessionVolume(session: WorkoutSession): number {
  return session.exercises.reduce(
    (sum, ex) =>
      sum +
      ex.sets.reduce(
        (s, set) => (set.completed ? s + set.weightKg * set.reps : s),
        0
      ),
    0
  );
}

export function getSessionSetCount(session: WorkoutSession): number {
  return session.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0
  );
}

/** Completed sets from the most recent session containing this exercise. */
export function getLastSetsForExercise(
  sessions: WorkoutSession[],
  exerciseId: string
): WorkoutSet[] {
  for (const session of sortSessionsNewestFirst(sessions)) {
    const entry = session.exercises.find((e) => e.exerciseId === exerciseId);
    if (entry) {
      const done = entry.sets.filter((s) => s.completed);
      if (done.length > 0) return done;
    }
  }
  return [];
}

export function getPersonalRecord(
  sessions: WorkoutSession[],
  exerciseId: string
): { weightKg: number; reps: number } | null {
  let best: { weightKg: number; reps: number } | null = null;
  for (const session of sessions) {
    for (const entry of session.exercises) {
      if (entry.exerciseId !== exerciseId) continue;
      for (const set of entry.sets) {
        if (!set.completed || set.reps <= 0 || set.setType === 'warmup') {
          continue;
        }
        if (
          !best ||
          set.weightKg > best.weightKg ||
          (set.weightKg === best.weightKg && set.reps > best.reps)
        ) {
          best = { weightKg: set.weightKg, reps: set.reps };
        }
      }
    }
  }
  return best;
}
