import { useEffect } from 'react';
import { AppState } from 'react-native';

import { supabase } from '../lib/supabase';
import { useCloudSyncStore } from '../store/useCloudSyncStore';
import { useFitnessStore } from '../store/useFitnessStore';

const AUTO_SYNC_DEBOUNCE_MS = 2500;

/**
 * Bootstraps Supabase auth session restoration and non-blocking offline-first
 * background synchronization whenever local fitness records change or the app
 * returns to the foreground.
 */
export function useCloudSyncBootstrap(): void {
  const hasHydrated = useFitnessStore((s) => s._hasHydrated);
  const lastLocalMutationAt = useFitnessStore((s) => s.lastLocalMutationAt);
  const userId = useCloudSyncStore((s) => s.user?.id ?? null);
  const autoSyncEnabled = useCloudSyncStore((s) => s.autoSyncEnabled);

  // 1. Restore session & subscribe to Supabase auth changes
  useEffect(() => {
    if (!supabase) {
      useCloudSyncStore.getState().setAuthInitialized(true);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        useCloudSyncStore.getState().setSession(data.session);
        useCloudSyncStore.getState().setAuthInitialized(true);
      })
      .catch(() => {
        if (!mounted) return;
        useCloudSyncStore.getState().setAuthInitialized(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      useCloudSyncStore.getState().setSession(nextSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // 2. Initial sync once local store has hydrated and a user is signed in
  useEffect(() => {
    if (!hasHydrated || !userId || !autoSyncEnabled) return;
    void useCloudSyncStore.getState().syncNow();
  }, [hasHydrated, userId, autoSyncEnabled]);

  // 3. Debounced auto-sync after local edits (food logs, workouts, steps, profile)
  useEffect(() => {
    if (!hasHydrated || !userId || !autoSyncEnabled || lastLocalMutationAt <= 0) {
      return;
    }

    const timer = setTimeout(() => {
      void useCloudSyncStore.getState().syncNow();
    }, AUTO_SYNC_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [hasHydrated, userId, autoSyncEnabled, lastLocalMutationAt]);

  // 4. Sync pending offline changes when returning to foreground
  useEffect(() => {
    if (!userId || !autoSyncEnabled) return;

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return;
      const cloud = useCloudSyncStore.getState();
      const fitness = useFitnessStore.getState();
      if (
        cloud.syncStatus === 'offline' ||
        fitness.lastLocalMutationAt > (cloud.lastSyncedAt ?? 0)
      ) {
        void cloud.syncNow();
      }
    });

    return () => {
      appSub.remove();
    };
  }, [userId, autoSyncEnabled]);
}
