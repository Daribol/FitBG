/**
 * FitBG — Supabase Edge Function: `analyze-meal`
 *
 * Server-proxied AI Meal Photo Scanner powered by Google Gemini Flash.
 * Keeps `GEMINI_API_KEY` strictly on the server — NEVER in the mobile bundle.
 *
 * Deploy instructions:
 *   1. supabase secrets set GEMINI_API_KEY="your-gemini-api-key"
 *   2. (Optional) supabase secrets set GEMINI_MODEL="gemini-2.5-flash"
 *   3. (Optional) supabase secrets set REQUIRE_AUTH="true"
 *   4. supabase functions deploy analyze-meal
 *   5. Set EXPO_PUBLIC_AI_MEAL_ENDPOINT="https://<project-ref>.supabase.co/functions/v1/analyze-meal"
 */

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_BASE64_LENGTH = 6_000_000; // ~4.5 MB decoded image cap

interface AnalyzeMealRequest {
  imageBase64?: string;
  mimeType?: string;
  locale?: string;
}

interface StructuredMealItem {
  name: string;
  estimatedGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  confidence?: number;
}

interface GeminiStructuredResponse {
  summaryBg?: string;
  items?: Array<{
    name?: string;
    estimatedGrams?: number;
    calories?: number;
    proteinG?: number;
    carbsG?: number;
    fatsG?: number;
    confidence?: number;
  }>;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function stripDataUriPrefix(raw: string): string {
  return raw.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
}

function clampNonNegative(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? Math.max(0, num) : fallback;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

async function verifyCallerIfConfigured(req: Request): Promise<boolean> {
  const requireAuth = Deno.env.get('REQUIRE_AUTH')?.toLowerCase() === 'true';
  if (!requireAuth) return true;

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const authHeader = req.headers.get('Authorization');

  if (!supabaseUrl || !supabaseAnonKey || !authHeader) {
    return false;
  }

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: authHeader,
        apikey: supabaseAnonKey,
      },
    });
    return res.ok;
  } catch {
    return false;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse(
      { error: 'Методът не се поддържа. Използвайте POST заявка.' },
      405
    );
  }

  const authorized = await verifyCallerIfConfigured(req);
  if (!authorized) {
    return jsonResponse(
      { error: 'Необходим е вход в профила за използване на AI скенера.' },
      401
    );
  }

  const geminiApiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
  if (!geminiApiKey) {
    return jsonResponse(
      {
        error:
          'Сървърът не е конфигуриран (липсва GEMINI_API_KEY в Supabase Secrets).',
      },
      500
    );
  }

  let body: AnalyzeMealRequest;
  try {
    body = (await req.json()) as AnalyzeMealRequest;
  } catch {
    return jsonResponse({ error: 'Невалиден JSON формат на заявката.' }, 400);
  }

  const cleanBase64 = stripDataUriPrefix(body.imageBase64 ?? '');
  if (!cleanBase64) {
    return jsonResponse(
      { error: 'Липсва изображение (imageBase64) в заявката.' },
      400
    );
  }

  if (cleanBase64.length > MAX_BASE64_LENGTH) {
    return jsonResponse(
      { error: 'Снимката е твърде голяма. Моля, изпратете компресирано изображение.' },
      413
    );
  }

  const mimeType =
    body.mimeType && body.mimeType.startsWith('image/')
      ? body.mimeType
      : 'image/jpeg';

  const configuredModel = Deno.env.get('GEMINI_MODEL')?.trim();
  const candidateModels = Array.from(
    new Set(
      [
        configuredModel,
        'gemini-3.5-flash-lite',
        'gemini-3.1-flash-lite',
        'gemini-3.8-flash',
        'gemini-3.5-flash',
      ].filter((m): m is string => Boolean(m))
    )
  );

  const systemInstruction = [
    'Ти си експертен спортен нутриционист за българското фитнес приложение FitBG.',
    'Анализирай снимката на ястието и идентифицирай всяка отделна видима храна или съставка.',
    'Върни имената на храните на естествен български език (напр. "Пилешко филе на скара", "Варен бял ориз", "Шопска салата").',
    'Оцени реалистично теглото в грамове (estimatedGrams) според видимия обем в чинията и изчисли калориите (calories) и макронутриентите за тази порция (proteinG, carbsG, fatsG).',
    'Ако на снимката няма разпознаваема храна, върни празен списък items: [].',
  ].join(' ');

  const geminiPayload = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: 'Разпознай храните на снимката и върни стриктно структуриран JSON с приблизителни грамове, калории, протеини, въглехидрати и мазнини.',
          },
          {
            inline_data: {
              mime_type: mimeType,
              data: cleanBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        required: ['items', 'summaryBg'],
        properties: {
          summaryBg: {
            type: 'STRING',
            description: 'Кратко обобщение на разпознатото ястие на български език.',
          },
          items: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: [
                'name',
                'estimatedGrams',
                'calories',
                'proteinG',
                'carbsG',
                'fatsG',
              ],
              properties: {
                name: { type: 'STRING' },
                estimatedGrams: { type: 'NUMBER' },
                calories: { type: 'NUMBER' },
                proteinG: { type: 'NUMBER' },
                carbsG: { type: 'NUMBER' },
                fatsG: { type: 'NUMBER' },
                confidence: { type: 'NUMBER' },
              },
            },
          },
        },
      },
    },
  };

  try {
    let rawGemini: {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    } | null = null;
    let lastStatus = 502;

    for (const model of candidateModels) {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent`;
      const ctrl = new AbortController();
      const timeoutId = setTimeout(() => ctrl.abort(), 14000);

      try {
        const geminiRes = await fetch(geminiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiApiKey,
          },
          body: JSON.stringify(geminiPayload),
          signal: ctrl.signal,
        });

        if (geminiRes.ok) {
          rawGemini = await geminiRes.json();
          break;
        }

        lastStatus = geminiRes.status;
        const errText = await geminiRes.text();
        console.warn(`Gemini model ${model} returned ${geminiRes.status}:`, errText);

        // Retry next fallback model on transient capacity (503), quota (429), or retired model (404)
        if (
          geminiRes.status !== 503 &&
          geminiRes.status !== 429 &&
          geminiRes.status !== 404
        ) {
          break;
        }
      } catch (fetchErr) {
        console.warn(`Gemini model ${model} timed out / failed:`, fetchErr);
      } finally {
        clearTimeout(timeoutId);
      }
    }

    if (!rawGemini) {
      if (lastStatus === 429) {
        return jsonResponse(
          { error: 'Достигнат е лимитът на AI услугата. Опитайте отново след малко.' },
          429
        );
      }
      return jsonResponse(
        { error: 'AI сървърът е временно претоварен. Опитайте отново след няколко секунди.' },
        502
      );
    }

    const parts = rawGemini?.candidates?.[0]?.content?.parts ?? [];
    const textContent: string | undefined =
      parts.find((p) => !p.thought && typeof p.text === 'string')?.text ??
      parts[0]?.text;

    if (!textContent) {
      return jsonResponse(
        { error: 'AI моделът не върна резултат за тази снимка.' },
        422
      );
    }

    const parsed = JSON.parse(textContent) as GeminiStructuredResponse;
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];

    const items: StructuredMealItem[] = rawItems
      .map((item) => {
        const name = (item.name ?? '').trim();
        if (!name) return null;

        const estimatedGrams = Math.max(
          1,
          Math.round(clampNonNegative(item.estimatedGrams, 100))
        );
        const proteinG = roundOneDecimal(clampNonNegative(item.proteinG, 0));
        const carbsG = roundOneDecimal(clampNonNegative(item.carbsG, 0));
        const fatsG = roundOneDecimal(clampNonNegative(item.fatsG, 0));
        const fallbackCalories = proteinG * 4 + carbsG * 4 + fatsG * 9;
        const calories = Math.round(
          clampNonNegative(item.calories, fallbackCalories)
        );
        const confidence =
          item.confidence !== undefined
            ? Math.min(1, Math.max(0, clampNonNegative(item.confidence, 0.8)))
            : undefined;

        return {
          name,
          estimatedGrams,
          calories,
          proteinG,
          carbsG,
          fatsG,
          ...(confidence !== undefined ? { confidence } : {}),
        };
      })
      .filter((x): x is StructuredMealItem => x !== null);

    return jsonResponse({
      summaryBg: parsed.summaryBg?.trim() || undefined,
      items,
    });
  } catch (err) {
    console.error('analyze-meal unexpected error:', err);
    return jsonResponse(
      { error: 'Възникна неочаквана грешка при анализа на ястието.' },
      500
    );
  }
});
