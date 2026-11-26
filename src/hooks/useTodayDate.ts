import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import {
  formatBulgarianDate,
  getTodayDateKey,
} from '../utils/nutritionCalculator';

export function msUntilNextLocalMidnight(): number {
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    1,
    0
  );
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
}

/**
 * Reactive local calendar date (`YYYY-MM-DD` + Bulgarian display label) that
 * automatically updates right after local midnight (00:00) and whenever the
 * app returns to the foreground after staying in memory overnight.
 */
export function useTodayDate(): { todayKey: string; todayFormatted: string } {
  const [todayKey, setTodayKey] = useState<string>(() => getTodayDateKey());

  useEffect(() => {
    let midnightTimer: ReturnType<typeof setTimeout> | null = null;

    const refreshIfChanged = () => {
      const current = getTodayDateKey();
      setTodayKey((prev) => (prev === current ? prev : current));
    };

    const scheduleNextMidnight = () => {
      if (midnightTimer) clearTimeout(midnightTimer);
      midnightTimer = setTimeout(() => {
        refreshIfChanged();
        scheduleNextMidnight();
      }, msUntilNextLocalMidnight());
    };

    refreshIfChanged();
    scheduleNextMidnight();

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshIfChanged();
        scheduleNextMidnight();
      }
    });

    return () => {
      if (midnightTimer) clearTimeout(midnightTimer);
      sub.remove();
    };
  }, []);

  const todayFormatted = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    const parsed =
      y && m && d ? new Date(y, m - 1, d, 12, 0, 0) : new Date();
    return formatBulgarianDate(parsed);
  }, [todayKey]);

  return { todayKey, todayFormatted };
}
