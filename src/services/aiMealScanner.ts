import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { roundMacro } from '../data/foods';
import { getSupabaseAccessToken, SUPABASE_ANON_KEY } from '../lib/supabase';
import {
  getTodayAiScanStats,
  useFitnessStore,
} from '../store/useFitnessStore';
import type { AiRecognizedFoodItem } from '../types/fitness';

export interface AiMealScanResult {
  items: AiRecognizedFoodItem[];
  summaryBg?: string;
  isMock: boolean;
}

export interface AnalyzeMealOptions {
  /** Set true when the caller already ran `compressMealImageForAi` on this payload. */
  skipCompression?: boolean;
}

interface RemoteAiItemPayload {
  name?: string;
  estimatedGrams?: number | string;
  grams?: number | string;
  calories?: number | string;
  proteinG?: number | string;
  protein?: number | string;
  carbsG?: number | string;
  carbs?: number | string;
  fatsG?: number | string;
  fats?: number | string;
  fat?: number | string;
  caloriesPer100g?: number | string;
  proteinPer100g?: number | string;
  carbsPer100g?: number | string;
  fatsPer100g?: number | string;
  confidence?: number;
}

interface RemoteAiResponsePayload {
  error?: string;
  items?: RemoteAiItemPayload[];
  foods?: RemoteAiItemPayload[];
  mealItems?: RemoteAiItemPayload[];
  summary?: string;
  summaryBg?: string;
  data?: {
    items?: RemoteAiItemPayload[];
    foods?: RemoteAiItemPayload[];
    summary?: string;
    summaryBg?: string;
  };
}

const AUTO_COMPRESS_BASE64_THRESHOLD = 320_000; // ~240 KB raw image threshold

export function getAiMealEndpoint(): string {
  return process.env.EXPO_PUBLIC_AI_MEAL_ENDPOINT?.trim() ?? '';
}

export function isAiEndpointConfigured(): boolean {
  const endpoint = getAiMealEndpoint();
  if (!endpoint) return false;
  try {
    const parsed = new URL(endpoint);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function stripDataUriPrefix(base64OrUri: string): string {
  return base64OrUri.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
}

function isLocalOrDataUri(input: string): boolean {
  const trimmed = input.trim();
  return (
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://') ||
    trimmed.startsWith('ph://') ||
    trimmed.startsWith('assets-library://') ||
    trimmed.startsWith('data:image/')
  );
}

function toSafeNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, val);
  if (typeof val === 'string') {
    const parsed = Number(val.trim().replace(',', '.'));
    if (Number.isFinite(parsed)) return Math.max(0, parsed);
  }
  return fallback;
}

function makeAiItemId(idx: number): string {
  return `ai-item-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

function buildAiItemFromPer100g(
  idx: number,
  name: string,
  estimatedGrams: number,
  caloriesPer100g: number,
  proteinPer100g: number,
  carbsPer100g: number,
  fatsPer100g: number,
  confidence?: number
): AiRecognizedFoodItem {
  const safeGrams = Math.max(1, Math.round(estimatedGrams));
  const factor = safeGrams / 100;
  return {
    id: makeAiItemId(idx),
    name,
    grams: safeGrams,
    estimatedGrams: safeGrams,
    calories: Math.round(caloriesPer100g * factor),
    proteinG: roundMacro(proteinPer100g * factor),
    carbsG: roundMacro(carbsPer100g * factor),
    fatsG: roundMacro(fatsPer100g * factor),
    caloriesPer100g: Math.round(caloriesPer100g),
    proteinPer100g: roundMacro(proteinPer100g),
    carbsPer100g: roundMacro(carbsPer100g),
    fatsPer100g: roundMacro(fatsPer100g),
    confidence,
  };
}

function normalizeRemoteItem(
  raw: RemoteAiItemPayload,
  idx: number
): AiRecognizedFoodItem | null {
  const name = raw.name?.trim();
  if (!name) return null;

  const estimatedGrams = Math.max(
    1,
    Math.round(toSafeNum(raw.estimatedGrams ?? raw.grams, 150))
  );
  const hasPer100g =
    raw.caloriesPer100g !== undefined ||
    raw.proteinPer100g !== undefined ||
    raw.carbsPer100g !== undefined ||
    raw.fatsPer100g !== undefined;

  if (hasPer100g) {
    const p100 = toSafeNum(raw.proteinPer100g, 0);
    const c100 = toSafeNum(raw.carbsPer100g, 0);
    const f100 = toSafeNum(raw.fatsPer100g, 0);
    const cal100 = toSafeNum(
      raw.caloriesPer100g,
      p100 * 4 + c100 * 4 + f100 * 9
    );
    return buildAiItemFromPer100g(
      idx,
      name,
      estimatedGrams,
      cal100,
      p100,
      c100,
      f100,
      raw.confidence
    );
  }

  const proteinG = roundMacro(toSafeNum(raw.proteinG ?? raw.protein, 0));
  const carbsG = roundMacro(toSafeNum(raw.carbsG ?? raw.carbs, 0));
  const fatsG = roundMacro(toSafeNum(raw.fatsG ?? raw.fats ?? raw.fat, 0));
  const calories = Math.round(
    toSafeNum(raw.calories, proteinG * 4 + carbsG * 4 + fatsG * 9)
  );

  const scaleTo100 = 100 / estimatedGrams;
  return {
    id: makeAiItemId(idx),
    name,
    grams: estimatedGrams,
    estimatedGrams,
    calories,
    proteinG,
    carbsG,
    fatsG,
    caloriesPer100g: Math.round(calories * scaleTo100),
    proteinPer100g: roundMacro(proteinG * scaleTo100),
    carbsPer100g: roundMacro(carbsG * scaleTo100),
    fatsPer100g: roundMacro(fatsG * scaleTo100),
    confidence: raw.confidence,
  };
}

export function recalculateAiItemForGrams(
  item: AiRecognizedFoodItem,
  nextGrams: number
): AiRecognizedFoodItem {
  const safeGrams = Math.max(0, Math.round(nextGrams));
  const factor = safeGrams / 100;
  return {
    ...item,
    grams: safeGrams,
    calories: Math.round(item.caloriesPer100g * factor),
    proteinG: roundMacro(item.proteinPer100g * factor),
    carbsG: roundMacro(item.carbsPer100g * factor),
    fatsG: roundMacro(item.fatsPer100g * factor),
  };
}

/**
 * Compresses and resizes a captured/picked meal photo (or data URI) to max
 * 1024px JPEG before sending it to the AI Edge Function. Gracefully falls back
 * if native manipulation is unavailable (e.g. web/simulator edge cases).
 */
export async function compressMealImageForAi(
  imageUri: string,
  fallbackBase64?: string | null
): Promise<{ uri: string; base64: string }> {
  let context: ReturnType<typeof ImageManipulator.manipulate> | null = null;
  let rendered: Awaited<
    ReturnType<ReturnType<typeof ImageManipulator.manipulate>['renderAsync']>
  > | null = null;

  try {
    context = ImageManipulator.manipulate(imageUri, { maxWidth: 1024 });
    context.resize({ width: 1024 });
    rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({
      compress: 0.7,
      format: SaveFormat.JPEG,
      base64: true,
    });

    if (saved.base64) {
      return {
        uri: saved.uri || imageUri,
        base64: stripDataUriPrefix(saved.base64),
      };
    }
  } catch {
    // Fall back cleanly if native manipulator fails on web/unsupported runtime
  } finally {
    try {
      rendered?.release();
      context?.release();
    } catch {
      // Ignore release errors
    }
  }

  if (fallbackBase64) {
    return {
      uri: imageUri,
      base64: stripDataUriPrefix(fallbackBase64),
    };
  }

  if (imageUri.startsWith('data:image/')) {
    return {
      uri: imageUri,
      base64: stripDataUriPrefix(imageUri),
    };
  }

  // Last-resort placeholder payload so mock mode can still test smoothly
  return {
    uri: imageUri,
    base64: 'mock-image-payload',
  };
}

async function ensureCompressedBase64(
  base64OrUri: string,
  skipCompression?: boolean
): Promise<string> {
  const trimmed = base64OrUri.trim();
  if (!trimmed) return '';

  if (skipCompression) {
    return stripDataUriPrefix(trimmed);
  }

  if (isLocalOrDataUri(trimmed)) {
    const fallback = trimmed.startsWith('data:image/')
      ? stripDataUriPrefix(trimmed)
      : null;
    const compressed = await compressMealImageForAi(trimmed, fallback);
    return compressed.base64;
  }

  const clean = stripDataUriPrefix(trimmed);
  if (clean.length > AUTO_COMPRESS_BASE64_THRESHOLD) {
    const dataUri = `data:image/jpeg;base64,${clean}`;
    const compressed = await compressMealImageForAi(dataUri, clean);
    return compressed.base64;
  }

  return clean;
}

function getMockAiMealResponse(): AiMealScanResult {
  return {
    isMock: true,
    summaryBg:
      'Демо AI режим (EXPO_PUBLIC_AI_MEAL_ENDPOINT не е зададен): примерно фитнес ястие с реалистични макроси за локален тест.',
    items: [
      buildAiItemFromPer100g(
        0,
        'Пилешко филе на грил',
        180,
        165,
        31,
        0,
        3.6,
        0.92
      ),
      buildAiItemFromPer100g(
        1,
        'Бял ориз басмати (варен)',
        170,
        130,
        2.7,
        28.2,
        0.3,
        0.89
      ),
      buildAiItemFromPer100g(
        2,
        'Свежа салата със зехтин',
        130,
        72,
        1.2,
        3.8,
        5.8,
        0.84
      ),
    ],
  };
}

/**
 * Analyzes a meal photo via the server-proxied Supabase Edge Function configured
 * in `EXPO_PUBLIC_AI_MEAL_ENDPOINT`.
 * - Never embeds AI provider API keys in the client.
 * - Compresses/resizes oversized images automatically if needed.
 * - Attaches the signed-in user's Supabase JWT session token when available.
 * - Enforces the configurable daily AI scan limit with Bulgarian messaging.
 * - Falls back to a clearly labeled Bulgarian demo/mock mode when no endpoint is set.
 */
export async function analyzeMealPhotoWithAi(
  base64Image: string,
  options?: AnalyzeMealOptions
): Promise<AiMealScanResult> {
  const { aiScanUsage, dailyAiScanLimit, consumeAiScan } =
    useFitnessStore.getState();
  const quota = getTodayAiScanStats(aiScanUsage, dailyAiScanLimit);

  if (quota.isLimitReached) {
    throw new Error(
      `Достигна дневния си лимит за AI сканиране (${quota.limit} от ${quota.limit} за днес). Лимитът се подновява автоматично утре — междувременно можеш да добавиш храна чрез Търсене или Баркод.`
    );
  }

  const cleanBase64 = await ensureCompressedBase64(
    base64Image,
    options?.skipCompression
  );
  if (!cleanBase64) {
    throw new Error('Липсват данни за изображението. Моля, опитай с друга снимка.');
  }

  if (
    !isAiEndpointConfigured() ||
    cleanBase64 === 'demo-meal-photo-base64' ||
    cleanBase64 === 'mock-image-payload'
  ) {
    await new Promise((resolve) => setTimeout(resolve, 850));
    consumeAiScan();
    return getMockAiMealResponse();
  }

  const endpoint = getAiMealEndpoint();
  const accessToken = await getSupabaseAccessToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  } else if (SUPABASE_ANON_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
  }

  if (SUPABASE_ANON_KEY) {
    headers.apikey = SUPABASE_ANON_KEY;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 35000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        imageBase64: cleanBase64,
        mimeType: 'image/jpeg',
        locale: 'bg',
      }),
      signal: controller.signal,
    });

    let payload: RemoteAiResponsePayload | null = null;
    try {
      payload = (await response.json()) as RemoteAiResponsePayload;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error(
          payload?.error ||
            'Необходим е вход в облачния акаунт за използване на сървърния AI скенер.'
        );
      }
      if (response.status === 429) {
        throw new Error(
          payload?.error ||
            'Дневният лимит на AI услугата е достигнат. Опитай отново по-късно.'
        );
      }
      if (response.status === 413) {
        throw new Error(
          'Снимката е твърде голяма за изпращане. Моля, опитай с друга снимка.'
        );
      }
      throw new Error(
        payload?.error ||
          `AI сървърът върна грешка (${response.status}). Опитай отново след малко.`
      );
    }

    const rawList =
      payload?.items ??
      payload?.foods ??
      payload?.mealItems ??
      payload?.data?.items ??
      payload?.data?.foods ??
      [];

    const normalized = rawList
      .map((entry, idx) => normalizeRemoteItem(entry, idx))
      .filter((entry): entry is AiRecognizedFoodItem => entry !== null);

    if (normalized.length === 0) {
      throw new Error(
        'AI анализът не успя да разпознае конкретни храни на снимката. Опитай с по-ясна снимка отгоре.'
      );
    }

    consumeAiScan();

    return {
      isMock: false,
      summaryBg:
        payload?.summaryBg ??
        payload?.summary ??
        payload?.data?.summaryBg ??
        payload?.data?.summary,
      items: normalized,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        'Времето за AI анализ изтече. Провери интернет връзката си и опитай отново.'
      );
    }
    throw err instanceof Error
      ? err
      : new Error('Възникна грешка при AI анализа на снимката.');
  } finally {
    clearTimeout(timeoutId);
  }
}
