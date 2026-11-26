import { Pedometer } from 'expo-sensors';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import {
  getHealthConnectState,
  openHealthConnectPermissionSettings,
  openHealthConnectStorePage,
  readTodayStepsFromHealthConnect,
  requestHealthConnectStepsPermission,
  type HealthConnectState,
} from '../services/healthConnect';
import { useFitnessStore } from '../store/useFitnessStore';
import { getTodayDateKey } from '../utils/nutritionCalculator';

export type StepSensorStatus =
  | 'checking'
  | 'live' // steps are being tracked (Health Connect or pedometer)
  | 'denied' // pedometer permission refused
  | 'unavailable'; // Expo Go / emulator / web / no hardware

/** Where today's step count currently comes from. */
export type StepSource = 'health_connect' | 'pedometer' | 'none';

/** Health Connect state as seen by the UI (`no_data` = connected, but no app writes steps). */
export type HealthConnectUiState = HealthConnectState | 'no_data' | 'connected';

interface Subscription {
  remove: () => void;
}

const HC_POLL_INTERVAL_MS = 30_000;
const HC_RECHECK_INTERVAL_MS = 60_000;

/**
 * Tracks today's steps and writes them into the store.
 *
 * 1. Android + Health Connect connected with a step source → Health Connect is the
 *    source of truth (counts all day, even with the app closed or the phone in a pocket).
 * 2. Otherwise → hardware pedometer fallback (counts only while the app is open).
 *
 * Never throws: any failure degrades gracefully so the manual "+500" fallback still works.
 */
export function useStepCounter() {
  const [status, setStatus] = useState<StepSensorStatus>('checking');
  const [source, setSource] = useState<StepSource>('none');
  const [healthConnect, setHealthConnect] =
    useState<HealthConnectUiState>('unsupported');

  const pedometerSubRef = useRef<Subscription | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const runIdRef = useRef(0);
  const deniedAttemptsRef = useRef(0);
  // Lets the recheck timer restart tracking without `start` referencing itself.
  const restartRef = useRef<() => void>(() => {});

  const clearResources = useCallback(() => {
    pedometerSubRef.current?.remove();
    pedometerSubRef.current = null;
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  /** Invalidates any in-flight `start()` and releases subscriptions/timers. */
  const stop = useCallback(() => {
    runIdRef.current += 1;
    clearResources();
  }, [clearResources]);

  const start = useCallback(async () => {
    clearResources();
    const runId = ++runIdRef.current;
    const isStale = () => runIdRef.current !== runId;

    if (Platform.OS === 'web') {
      setStatus('unavailable');
      setSource('none');
      setHealthConnect('unsupported');
      return;
    }

    try {
      // ── 1. Health Connect (Android) ──────────────────────────────────────
      const hcState = await getHealthConnectState();
      if (isStale()) return;

      if (hcState === 'ready') {
        const reading = await readTodayStepsFromHealthConnect();
        if (isStale()) return;

        if (reading?.hasSources) {
          useFitnessStore.getState().setTodaySteps(reading.steps);
          setHealthConnect('connected');
          setSource('health_connect');
          setStatus('live');
          pollTimerRef.current = setInterval(() => {
            void readTodayStepsFromHealthConnect().then((next) => {
              if (next && runIdRef.current === runId) {
                useFitnessStore.getState().setTodaySteps(next.steps);
              }
            });
          }, HC_POLL_INTERVAL_MS);
          return;
        }
        // Permission granted but nothing writes steps yet → pedometer fallback below.
        setHealthConnect('no_data');
      } else {
        setHealthConnect(hcState);
      }

      // ── 2. Hardware pedometer fallback ───────────────────────────────────
      const available = await Pedometer.isAvailableAsync();
      if (isStale()) return;
      if (!available) {
        setSource('none');
        setStatus('unavailable');
        return;
      }

      let perm = await Pedometer.getPermissionsAsync();
      if (!perm.granted && perm.canAskAgain) {
        perm = await Pedometer.requestPermissionsAsync();
      }
      if (isStale()) return;
      if (!perm.granted) {
        setSource('none');
        setStatus('denied');
        return;
      }

      // iOS can report the full day; Android only counts from subscription onwards.
      const baseDateKey = getTodayDateKey();
      let base =
        useFitnessStore.getState().dailyActivities[baseDateKey]?.steps ?? 0;
      if (Platform.OS === 'ios') {
        try {
          const startOfDay = new Date();
          startOfDay.setHours(0, 0, 0, 0);
          const { steps } = await Pedometer.getStepCountAsync(startOfDay, new Date());
          if (isStale()) return;
          base = Math.max(base, steps);
          useFitnessStore.getState().setTodaySteps(base);
        } catch {
          // keep stored base
        }
      }

      // Expo's Android pedometer emits `steps: 1` immediately on subscribe. Using that
      // first event as the session baseline avoids adding a phantom step on every open.
      let sessionStart: number | null = null;
      pedometerSubRef.current = Pedometer.watchStepCount((result) => {
        // The day rolled over while the app stayed open: re-base on the new day so
        // yesterday's steps are not carried into today's counter.
        if (getTodayDateKey() !== baseDateKey) {
          restartRef.current();
          return;
        }
        if (sessionStart === null) {
          sessionStart = result.steps;
          return;
        }
        const delta = Math.max(0, result.steps - sessionStart);
        if (delta > 0) {
          useFitnessStore.getState().setTodaySteps(base + delta);
        }
      });
      setSource('pedometer');
      setStatus('live');

      // If Health Connect is connected but empty, keep checking whether a step source appeared.
      if (hcState === 'ready') {
        pollTimerRef.current = setInterval(() => {
          void readTodayStepsFromHealthConnect().then((next) => {
            if (next?.hasSources && runIdRef.current === runId) {
              restartRef.current();
            }
          });
        }, HC_RECHECK_INTERVAL_MS);
      }
    } catch {
      if (isStale()) return;
      setSource('none');
      setStatus('unavailable');
    }
  }, [clearResources]);

  /** UI action: grant Health Connect access, or send the user to install/update/settings. */
  const connectHealthConnect = useCallback(async () => {
    const state = await getHealthConnectState();
    if (state === 'unavailable' || state === 'update_required') {
      await openHealthConnectStorePage();
      return;
    }
    if (state === 'permission_needed') {
      const granted = await requestHealthConnectStepsPermission();
      if (!granted) {
        // Android stops showing the dialog after repeated denials → open settings instead.
        deniedAttemptsRef.current += 1;
        if (deniedAttemptsRef.current >= 2) {
          await openHealthConnectPermissionSettings();
        }
        return;
      }
      deniedAttemptsRef.current = 0;
    }
    await start();
  }, [start]);

  useEffect(() => {
    restartRef.current = () => void start();
  }, [start]);

  useEffect(() => {
    void Promise.resolve().then(start);
    const appStateSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        void start();
      } else {
        stop();
      }
    });
    return () => {
      appStateSub.remove();
      stop();
    };
  }, [start, stop]);

  return { status, source, healthConnect, retry: start, connectHealthConnect };
}
