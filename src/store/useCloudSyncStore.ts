import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, User } from '@supabase/supabase-js';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  deleteAccountOnServer,
  isLikelyNetworkError,
  syncFitnessDataWithCloud,
} from '../services/cloudSync';
import type { CloudSyncStatus } from '../types/fitness';
import { useFitnessStore } from './useFitnessStore';

function translateAuthErrorBg(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Невалиден имейл или парола. Провери данните и опитай отново.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Имейл адресът все още не е потвърден. Провери входящата си поща.';
  }
  if (lower.includes('user already registered')) {
    return 'Този имейл вече е регистриран. Използвай „Вход“.';
  }
  if (lower.includes('password should be at least')) {
    return 'Паролата трябва да бъде поне 6 символа.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Твърде много опити. Моля, изчакай малко и опитай отново.';
  }
  if (isLikelyNetworkError(new Error(rawMessage))) {
    return 'Няма интернет връзка. Провери мрежата си и опитай отново.';
  }
  return rawMessage || 'Възникна грешка при удостоверяване.';
}

interface CloudSyncState {
  isConfigured: boolean;
  isAuthInitialized: boolean;
  session: Session | null;
  user: User | null;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: number | null;
  lastSyncError: string | null;
  autoSyncEnabled: boolean;

  setSession: (session: Session | null) => void;
  setAuthInitialized: (initialized: boolean) => void;
  setAutoSyncEnabled: (enabled: boolean) => void;

  signInWithEmail: (
    email: string,
    password: string
  ) => Promise<{ error: string | null }>;
  signUpWithEmail: (
    email: string,
    password: string
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  signOut: () => Promise<{ error: string | null }>;
  syncNow: () => Promise<{ ok: boolean; error: string | null }>;
  deleteAccount: (options?: { wipeLocalData?: boolean }) => Promise<{
    ok: boolean;
    deletedAuthUser: boolean;
    error: string | null;
  }>;
}

let inFlightSync: Promise<{ ok: boolean; error: string | null }> | null = null;

export const useCloudSyncStore = create<CloudSyncState>()(
  persist(
    (set, get) => ({
      isConfigured: isSupabaseConfigured,
      isAuthInitialized: !isSupabaseConfigured,
      session: null,
      user: null,
      syncStatus: 'idle',
      lastSyncedAt: null,
      lastSyncError: null,
      autoSyncEnabled: true,

      setSession: (session) =>
        set({
          session,
          user: session?.user ?? null,
        }),

      setAuthInitialized: (initialized) =>
        set({ isAuthInitialized: initialized }),

      setAutoSyncEnabled: (enabled) => set({ autoSyncEnabled: enabled }),

      signInWithEmail: async (email, password) => {
        if (!supabase) {
          return {
            error:
              'Облачната услуга не е конфигурирана все още. Приложението работи изцяло офлайн.',
          };
        }

        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail || !password) {
          return { error: 'Моля, въведи имейл и парола.' };
        }

        try {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
          if (error) {
            return { error: translateAuthErrorBg(error.message) };
          }

          set({
            session: data.session,
            user: data.user,
            lastSyncError: null,
          });

          if (data.user) {
            void get().syncNow();
          }

          return { error: null };
        } catch (err) {
          return {
            error: translateAuthErrorBg(
              err instanceof Error ? err.message : ''
            ),
          };
        }
      },

      signUpWithEmail: async (email, password) => {
        if (!supabase) {
          return {
            error:
              'Облачната услуга не е конфигурирана все още. Приложението работи изцяло офлайн.',
            needsEmailConfirmation: false,
          };
        }

        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail || !cleanEmail.includes('@')) {
          return {
            error: 'Моля, въведи валиден имейл адрес.',
            needsEmailConfirmation: false,
          };
        }
        if (password.length < 6) {
          return {
            error: 'Паролата трябва да съдържа поне 6 символа.',
            needsEmailConfirmation: false,
          };
        }

        try {
          const { data, error } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
          });
          if (error) {
            return {
              error: translateAuthErrorBg(error.message),
              needsEmailConfirmation: false,
            };
          }

          const hasImmediateSession = Boolean(data.session);
          if (hasImmediateSession) {
            set({
              session: data.session,
              user: data.user,
              lastSyncError: null,
            });
            void get().syncNow();
          }

          return {
            error: null,
            needsEmailConfirmation: !hasImmediateSession,
          };
        } catch (err) {
          return {
            error: translateAuthErrorBg(
              err instanceof Error ? err.message : ''
            ),
            needsEmailConfirmation: false,
          };
        }
      },

      signOut: async () => {
        if (!supabase) {
          set({ session: null, user: null, syncStatus: 'idle' });
          return { error: null };
        }

        try {
          const { error } = await supabase.auth.signOut();
          set({
            session: null,
            user: null,
            syncStatus: 'idle',
            lastSyncError: null,
          });
          if (error) {
            return { error: translateAuthErrorBg(error.message) };
          }
          return { error: null };
        } catch (err) {
          set({ session: null, user: null, syncStatus: 'idle' });
          return {
            error: translateAuthErrorBg(
              err instanceof Error ? err.message : ''
            ),
          };
        }
      },

      syncNow: async () => {
        if (inFlightSync) {
          return inFlightSync;
        }

        const { user } = get();
        if (!supabase || !user) {
          return {
            ok: false,
            error: 'Влез в профила си, за да синхронизираш данните с облака.',
          };
        }

        set({ syncStatus: 'syncing', lastSyncError: null });

        inFlightSync = (async () => {
          try {
            const res = await syncFitnessDataWithCloud(user.id);
            if (res.ok) {
              set({
                syncStatus: 'synced',
                lastSyncedAt: res.syncedAt ?? Date.now(),
                lastSyncError: null,
              });
              return { ok: true, error: null };
            }

            set({
              syncStatus: res.isOffline ? 'offline' : 'error',
              lastSyncError: res.error,
            });
            return { ok: false, error: res.error };
          } finally {
            inFlightSync = null;
          }
        })();

        return inFlightSync;
      },

      deleteAccount: async (options) => {
        const { user } = get();
        if (!supabase || !user) {
          if (options?.wipeLocalData) {
            useFitnessStore.getState().clearLocalUserData();
          }
          return {
            ok: false,
            deletedAuthUser: false,
            error: 'Няма активна облачна сесия.',
          };
        }

        set({ syncStatus: 'syncing', lastSyncError: null });
        const result = await deleteAccountOnServer(user.id);

        if (result.ok) {
          if (options?.wipeLocalData) {
            useFitnessStore.getState().clearLocalUserData();
          }
          set({
            session: null,
            user: null,
            syncStatus: 'idle',
            lastSyncedAt: null,
            lastSyncError: null,
          });
          return result;
        }

        set({
          syncStatus: 'error',
          lastSyncError: result.error,
        });
        return result;
      },
    }),
    {
      name: 'fitbg-cloud-meta-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        lastSyncedAt: state.lastSyncedAt,
        autoSyncEnabled: state.autoSyncEnabled,
      }),
    }
  )
);
