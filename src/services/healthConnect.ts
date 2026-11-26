import { Linking, Platform } from 'react-native';

/**
 * Thin, failure-tolerant wrapper around `react-native-health-connect` (Android only).
 *
 * The native module is loaded lazily so that iOS, web and Expo Go (where the
 * native module is absent) never crash at import time — every function simply
 * reports "unsupported" instead of throwing.
 */

type HealthConnectModule = typeof import('react-native-health-connect');

export type HealthConnectState =
  | 'unsupported' // iOS / web / Expo Go / module not linked
  | 'unavailable' // Health Connect app is not installed (Android 13 and below)
  | 'update_required' // Health Connect provider needs an update
  | 'permission_needed' // installed, but Steps read access not granted yet
  | 'ready'; // installed and Steps read access granted

export interface HealthConnectStepsReading {
  steps: number;
  /** True when at least one app (Google Fit, Samsung Health, Fitbit…) wrote steps today. */
  hasSources: boolean;
}

const HEALTH_CONNECT_PACKAGE = 'com.google.android.apps.healthdata';

const STEPS_READ_PERMISSION = {
  accessType: 'read',
  recordType: 'Steps',
} as const;

let modulePromise: Promise<HealthConnectModule | null> | null = null;

function loadModule(): Promise<HealthConnectModule | null> {
  if (Platform.OS !== 'android') return Promise.resolve(null);
  if (!modulePromise) {
    modulePromise = import('react-native-health-connect').catch(() => null);
  }
  return modulePromise;
}

async function hasStepsPermission(mod: HealthConnectModule): Promise<boolean> {
  const granted = await mod.getGrantedPermissions();
  return granted.some(
    (permission) =>
      'recordType' in permission &&
      permission.recordType === 'Steps' &&
      permission.accessType === 'read'
  );
}

export async function getHealthConnectState(): Promise<HealthConnectState> {
  try {
    const mod = await loadModule();
    if (!mod) return 'unsupported';

    const sdkStatus = await mod.getSdkStatus();
    if (sdkStatus === mod.SdkAvailabilityStatus.SDK_UNAVAILABLE) {
      return 'unavailable';
    }
    if (
      sdkStatus ===
      mod.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED
    ) {
      return 'update_required';
    }

    const initialized = await mod.initialize();
    if (!initialized) return 'unavailable';

    return (await hasStepsPermission(mod)) ? 'ready' : 'permission_needed';
  } catch {
    return 'unsupported';
  }
}

/** Shows the system Health Connect permission sheet. Resolves true if Steps access is granted. */
export async function requestHealthConnectStepsPermission(): Promise<boolean> {
  try {
    const mod = await loadModule();
    if (!mod) return false;
    await mod.requestPermission([STEPS_READ_PERMISSION]);
    return await hasStepsPermission(mod);
  } catch {
    return false;
  }
}

/**
 * Total steps since local midnight. Uses Health Connect's aggregation, which
 * de-duplicates overlapping records from multiple apps (phone + watch, etc.).
 */
export async function readTodayStepsFromHealthConnect(): Promise<HealthConnectStepsReading | null> {
  try {
    const mod = await loadModule();
    if (!mod) return null;

    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);

    const result = await mod.aggregateRecord({
      recordType: 'Steps',
      timeRangeFilter: {
        operator: 'between',
        startTime: startOfDay.toISOString(),
        endTime: now.toISOString(),
      },
    });

    const steps = Math.max(0, Math.round(result.COUNT_TOTAL ?? 0));
    return { steps, hasSources: (result.dataOrigins?.length ?? 0) > 0 };
  } catch {
    return null;
  }
}

export async function openHealthConnectPermissionSettings(): Promise<void> {
  try {
    const mod = await loadModule();
    mod?.openHealthConnectSettings();
  } catch {
    // Nothing else to do — the user can open Health Connect manually.
  }
}

/** Opens the Play Store page for installing / updating the Health Connect app. */
export async function openHealthConnectStorePage(): Promise<void> {
  try {
    await Linking.openURL(`market://details?id=${HEALTH_CONNECT_PACKAGE}`);
  } catch {
    try {
      await Linking.openURL(
        `https://play.google.com/store/apps/details?id=${HEALTH_CONNECT_PACKAGE}`
      );
    } catch {
      // Ignore — no store available on this device.
    }
  }
}
