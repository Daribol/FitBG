import { Pedometer } from 'expo-sensors';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { useFitnessStore } from '../store/useFitnessStore';
import { getTodayDateKey } from '../utils/nutritionCalculator';

export type StepSensorStatus =
  | 'checking'
  | 'live' // sensor streaming
  | 'denied' // permission refused
  | 'unavailable'; // Expo Go / emulator / web / no hardware

interface Subscription {
  remove: () => void;
}

/**
 * Subscribes to the hardware pedometer and writes today's steps into the store.
 * Never throws: any failure degrades to `unavailable`, so the manual "+500" fallback is used.
 */
export function useStepCounter() {
  const [status, setStatus] = useState<StepSensorStatus>('checking');
  const subRef = useRef<Subscription | null>(null);

  const stop = useCallback(() => {
    subRef.current?.remove();
    subRef.current = null;
  }, []);

  const start = useCallback(async () => {
    stop();
    if (Platform.OS === 'web') {
      setStatus('unavailable');
      return;
    }
    try {
      const available = await Pedometer.isAvailableAsync();
      if (!available) {
        setStatus('unavailable');
        return;
      }

      let perm = await Pedometer.getPermissionsAsync();
      if (!perm.granted && perm.canAskAgain) {
        perm = await Pedometer.requestPermissionsAsync();
      }
      if (!perm.granted) {
        setStatus('denied');
        return;
      }

      // iOS can report the full day; Android only counts from subscription onwards.
      let base = useFitnessStore.getState().dailyActivities[getTodayDateKey()]?.steps ?? 0;
      if (Platform.OS === 'ios') {
        try {
          const startOfDay = new Date();
          startOfDay.setHours(0, 0, 0, 0);
          const { steps } = await Pedometer.getStepCountAsync(startOfDay, new Date());
          base = Math.max(base, steps);
          useFitnessStore.getState().setTodaySteps(base);
        } catch {
          // keep stored base
        }
      }

      subRef.current = Pedometer.watchStepCount((result) => {
        useFitnessStore.getState().setTodaySteps(base + result.steps);
      });
      setStatus('live');
    } catch {
      setStatus('unavailable');
    }
  }, [stop]);

  useEffect(() => {
    void Promise.resolve().then(start);
    const appStateSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') void start();
    });
    return () => {
      appStateSub.remove();
      stop();
    };
  }, [start, stop]);

  return { status, retry: start };
}
