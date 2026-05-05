import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ─── Randomizers ──────────────────────────────────────────────────────────────
const STYLE_MODIFIERS = [
  'shot from slightly above, centered composition',
  'shot directly from above, perfectly symmetrical layout',
  'slight angle, artistic flat lay composition',
  'editorial magazine style flat lay',
  'minimalist product photography, lots of negative space',
  'lifestyle flat lay with subtle prop shadows',
];
const LIGHTING_VARIANTS = [
  'soft natural window lighting',
  'bright studio strobe lighting',
  'warm golden hour soft light',
  'clean diffused softbox lighting',
  'high-key white studio lighting',
];
const BACKGROUND_VARIANTS = [
  'clean white marble surface',
  'pure white seamless background',
  'light grey concrete texture',
  'soft cream linen fabric background',
  'white wooden plank surface',
  'pale neutral textured surface',
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildVariedPrompt(base: string): { prompt: string; seed: number } {
  const seed = Math.floor(Math.random() * 2147483647);
  let prompt = base
    .replace(/clean white background/gi, pick(BACKGROUND_VARIANTS))
    .replace(/clean grey background/gi, pick(BACKGROUND_VARIANTS))
    .replace(/clean white surface/gi, pick(BACKGROUND_VARIANTS))
    .replace(/white background flat lay/gi, `${pick(BACKGROUND_VARIANTS)} flat lay`)
    .replace(/grey background/gi, pick(BACKGROUND_VARIANTS))
    .replace(/white surface/gi, pick(BACKGROUND_VARIANTS));
  prompt += ` ${pick(STYLE_MODIFIERS)}. ${pick(LIGHTING_VARIANTS)}.`;
  return { prompt, seed };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ─── Gemini Image Generation ──────────────────────────────────────────────────
// Correct model names as of May 2026:
// - gemini-3.1-flash-image-preview  (Nano Banana 2 — fast, free tier)
// - gemini-3-pro-image-preview      (Nano Banana Pro — higher quality)
// Docs: https://ai.google.dev/gemini-api/docs/models
async function generateWithGemini(prompt: string): Promise<{
  buffer: Buffer;
  contentType: string;
  model: string;
} | { error: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.log('[Gemini] No GEMINI_API_KEY set, skipping');
    return null;
  }

  // Try models in order — flash first (free), then pro
  const models = [
    'gemini-3.1-flash-image-preview',  // Nano Banana 2 — free tier
    'gemini-3-pro-image-preview',      // Nano Banana Pro — better quality
    'gemini-2.0-flash-exp',            // older fallback
  ];

  for (const model of models) {
    try {
      console.log(`[Gemini] trying: ${model}`);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ['IMAGE', 'TEXT'],
          },
        }),
        signal: AbortSignal.timeout(55000),
      });

      const data = await res.json();

      // Rate limited → return null so we fallback to Pollinations
      if (res.status === 429) {
        console.log('[Gemini] 429 rate limited, falling back');
        return null;
      }

      // Auth error → return error object (don't retry, show to user)
      if (res.status === 401 || res.status === 403) {
        console.error('[Gemini] auth error:', data?.error?.message);
        return { error: `GEMINI_API_KEY error: ${data?.error?.message || res.status}` };
      }

      if (!res.ok) {
        console.error(`[Gemini] ${model} → ${res.status}:`, data?.error?.message);
        continue; // try next model
      }

      // Extract image from response parts
      const parts = data?.candidates?.[0]?.content?.parts ?? [];
      const imagePart = parts.find(
        (p: { inlineData?: { mimeType: string; data: string } }) =>
          p?.inlineData?.mimeType?.startsWith('image/')
      );

      if (!imagePart?.inlineData?.data) {
        console.error(`[Gemini] ${model}: no image part in response`);
        console.log('[Gemini] response parts:', JSON.stringify(parts).slice(0, 200));
        continue;
      }

      const buffer = Buffer.from(imagePart.inlineData.data, 'base64');
      const contentType = imagePart.inlineData.mimeType || 'image/png';
      console.log(`[Gemini] ✓ ${model} → ${buffer.byteLength}b ${contentType}`);
      return { buffer, contentType, model };

    } catch (err) {
      console.error(`[Gemini] ${model} exception:`, err);
      continue;
    }
  }

  return null; // all models failed, fallback to Pollinations
}

// ─── Pollinations fallback ────────────────────────────────────────────────────
async function tryPollinations(
  prompt: string,
  seed: number,
  model: string,
  retries = 3
): Promise<Response | null> {
  const params = new URLSearchParams({
    width: '768', height: '1024',
    seed: String(seed), model,
    nologo: 'true', enhance: 'false', nofeed: 'true',
  });
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?${params}`;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'image/jpeg,image/png,image/*' },
        signal: AbortSignal.timeout(50000),
      });
      if (res.status === 429) { await sleep(attempt * 4000); continue; }
      if (res.status === 503 || res.status === 502) { await sleep(attempt * 2000); continue; }
      if (!res.ok) return null;
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('image')) return null;
      return res;
    } catch {
      if (attempt < retries) await sleep(2000);
    }
  }
  return null;
}

// ─── Main Handler ─────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const { prompt: basePrompt } = await req.json();
    if (!basePrompt || typeof basePrompt !== 'string') {
      return NextResponse.json({ error: 'Prompt tidak valid' }, { status: 400 });
    }

    const { prompt, seed } = buildVariedPrompt(basePrompt);
    const hasGeminiKey = !!process.env.GEMINI_API_KEY;
    console.log(`[Generate] seed:${seed} gemini:${hasGeminiKey} | ${prompt.slice(0, 60)}...`);

    // 1. Try Gemini
    const geminiResult = await generateWithGemini(prompt);

    if (geminiResult && 'error' in geminiResult) {
      // Auth/key error — show immediately, no point in hiding it
      return NextResponse.json({ error: geminiResult.error }, { status: 401 });
    }

    if (geminiResult && 'buffer' in geminiResult) {
      return new NextResponse(geminiResult.buffer.buffer as ArrayBuffer, {
        status: 200,
        headers: {
          'Content-Type': geminiResult.contentType,
          'Cache-Control': 'no-store',
          'X-Provider-Used': 'gemini',
          'X-Model-Used': geminiResult.model,
          'X-Seed-Used': String(seed),
        },
      });
    }

    // 2. Fallback: Pollinations
    console.log('[Generate] Gemini skipped/failed → trying Pollinations');
    for (const model of ['flux', 'turbo', 'flux-realism']) {
      const res = await tryPollinations(prompt, seed, model);
      if (!res) continue;
      const buffer = await res.arrayBuffer();
      if (buffer.byteLength < 5000) continue;
      const ct = res.headers.get('content-type') || 'image/jpeg';
      console.log(`[Pollinations/${model}] ✓ ${buffer.byteLength}b`);
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          'Content-Type': ct,
          'Cache-Control': 'no-store',
          'X-Provider-Used': 'pollinations',
          'X-Model-Used': model,
          'X-Seed-Used': String(seed),
        },
      });
    }

    return NextResponse.json(
      { error: `${hasGeminiKey ? 'Gemini rate limit & ' : ''}Pollinations overload. Tunggu 10–15 detik lalu coba lagi.` },
      { status: 503 }
    );

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
