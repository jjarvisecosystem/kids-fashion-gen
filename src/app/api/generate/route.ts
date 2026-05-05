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
  'wide flat lay showing full outfit with breathing room',
  'close-up detail shot, emphasizing fabric texture',
];
const LIGHTING_VARIANTS = [
  'soft natural window lighting',
  'bright studio strobe lighting',
  'warm golden hour soft light',
  'clean diffused softbox lighting',
  'high-key white studio lighting',
  'neutral daylight balanced lighting',
];
const BACKGROUND_VARIANTS = [
  'clean white marble surface',
  'pure white seamless background',
  'light grey concrete texture',
  'soft cream linen fabric background',
  'white wooden plank surface',
  'pale neutral textured surface',
  'light beige smooth surface',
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

// ─── 1. Gemini API (primary) ──────────────────────────────────────────────────
// Model: gemini-2.5-flash-preview-native-image-generation
// Free tier: 500 req/day via Google AI Studio key
// Docs: https://ai.google.dev/gemini-api/docs/image-generation
async function generateWithGemini(
  prompt: string
): Promise<{ buffer: ArrayBuffer; contentType: string; model: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  // Try models in order — flash is free tier, pro is higher quality
  const models = [
    'gemini-2.5-flash-preview-native-image-generation',
    'gemini-2.0-flash-exp-image-generation',
  ];

  for (const model of models) {
    try {
      console.log(`[Gemini] trying model: ${model}`);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

      const body = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
      };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(55000),
      });

      if (res.status === 429) {
        console.log('[Gemini] rate limited, will fallback to Pollinations');
        return null;
      }

      if (!res.ok) {
        const err = await res.text().catch(() => '');
        console.error(`[Gemini] ${model} error ${res.status}: ${err.slice(0, 150)}`);
        continue;
      }

      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts ?? [];
      const imagePart = parts.find(
        (p: { inlineData?: { mimeType: string; data: string } }) => p.inlineData?.mimeType?.startsWith('image/')
      );

      if (!imagePart?.inlineData?.data) {
        console.error(`[Gemini] ${model}: no image in response`);
        continue;
      }

      // Decode base64 image
      const b64 = imagePart.inlineData.data;
      const mimeType = imagePart.inlineData.mimeType || 'image/png';
      const binary = Buffer.from(b64, 'base64');

      console.log(`[Gemini] ✓ success with ${model} | ${binary.byteLength}b`);
      return { buffer: binary.buffer, contentType: mimeType, model };
    } catch (err) {
      console.error(`[Gemini] ${model} exception:`, err);
      continue;
    }
  }
  return null;
}

// ─── 2. Pollinations.ai (fallback) ────────────────────────────────────────────
// 100% free, no API key, but has rate limits (429)
async function tryPollinations(
  prompt: string,
  seed: number,
  model: string,
  retries = 3
): Promise<Response | null> {
  const params = new URLSearchParams({
    width: '768',
    height: '1024',
    seed: String(seed),
    model,
    nologo: 'true',
    enhance: 'false',
    nofeed: 'true',
  });

  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?${params}`;

  for (let attempt = 1; attempt <= retries; attempt++) {
    console.log(`[Pollinations/${model}] attempt ${attempt}/${retries}`);
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'image/jpeg,image/png,image/*' },
        signal: AbortSignal.timeout(50000),
      });

      if (res.status === 429) {
        const wait = attempt * 4000;
        console.log(`[Pollinations/${model}] 429 — waiting ${wait}ms`);
        await sleep(wait);
        continue;
      }

      if (res.status === 503 || res.status === 502) {
        await sleep(attempt * 2000);
        continue;
      }

      if (!res.ok) return null;

      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('image')) return null;

      return res;
    } catch (err) {
      console.error(`[Pollinations/${model}] fetch error:`, err);
      if (attempt < retries) await sleep(2000);
    }
  }
  return null;
}

// ─── Handler ──────────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const { prompt: basePrompt } = await req.json();
    if (!basePrompt || typeof basePrompt !== 'string') {
      return NextResponse.json({ error: 'Prompt tidak valid' }, { status: 400 });
    }

    const { prompt, seed } = buildVariedPrompt(basePrompt);
    console.log(`Seed: ${seed} | ${prompt.slice(0, 80)}...`);

    // ── Try Gemini first ──────────────────────────────────────────────────────
    const geminiResult = await generateWithGemini(prompt);
    if (geminiResult) {
      return new NextResponse(geminiResult.buffer, {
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

    // ── Fallback: Pollinations ────────────────────────────────────────────────
    console.log('[Fallback] trying Pollinations.ai...');
    const pollinationsModels = ['flux', 'turbo', 'flux-realism'];

    for (const model of pollinationsModels) {
      const res = await tryPollinations(prompt, seed, model);
      if (!res) continue;

      const buffer = await res.arrayBuffer();
      if (buffer.byteLength < 5000) continue;

      const ct = res.headers.get('content-type') || 'image/jpeg';
      console.log(`[Pollinations/${model}] ✓ success | ${buffer.byteLength}b`);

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

    // ── All failed ────────────────────────────────────────────────────────────
    const hasGeminiKey = !!process.env.GEMINI_API_KEY;
    return NextResponse.json(
      {
        error: hasGeminiKey
          ? 'Gemini rate limit & Pollinations overload. Tunggu 10–15 detik lalu coba lagi.'
          : 'Set GEMINI_API_KEY di Vercel Environment Variables untuk hasil terbaik. Sementara Pollinations sedang overload — coba lagi.',
      },
      { status: 503 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
