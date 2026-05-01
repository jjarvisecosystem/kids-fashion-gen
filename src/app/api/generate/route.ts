import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

// New HF Router API — correct 2025 endpoint format
const HF_ROUTER_BASE = 'https://router.huggingface.co/hf-inference/models';

// Models to try in order (all free with HF token)
const MODELS = [
  'stabilityai/stable-diffusion-xl-base-1.0',
  'black-forest-labs/FLUX.1-schnell',
  'stabilityai/stable-diffusion-2-1',
];

// Style modifier pool — randomly injected to vary output per generation
const STYLE_MODIFIERS = [
  'shot from slightly above, centered composition',
  'shot directly from above, perfectly symmetrical layout',
  'slight angle, artistic flat lay composition',
  'close-up detail shot, emphasizing fabric texture',
  'wide flat lay showing full outfit with breathing room',
  'editorial magazine style flat lay',
  'minimalist product photography, lots of negative space',
  'lifestyle flat lay with subtle prop shadows',
];

// Lighting variations
const LIGHTING_VARIANTS = [
  'soft natural window lighting',
  'bright studio strobe lighting',
  'warm golden hour soft light',
  'clean diffused softbox lighting',
  'high-key white studio lighting',
  'neutral daylight balanced lighting',
];

// Background surface variations
const BACKGROUND_VARIANTS = [
  'clean white marble surface',
  'pure white seamless background',
  'light grey concrete texture',
  'soft cream linen fabric background',
  'white wooden plank surface',
  'pale neutral textured surface',
  'light beige smooth surface',
];

function getRandomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildVariedPrompt(basePrompt: string): { variedPrompt: string; seed: number } {
  const seed = Math.floor(Math.random() * 2147483647);
  const styleModifier = getRandomItem(STYLE_MODIFIERS);
  const lighting = getRandomItem(LIGHTING_VARIANTS);
  const background = getRandomItem(BACKGROUND_VARIANTS);

  // Replace background keywords with a random surface variation
  let variedPrompt = basePrompt
    .replace(/clean white background/gi, background)
    .replace(/clean grey background/gi, background)
    .replace(/clean white surface/gi, background)
    .replace(/white background flat lay/gi, `${background} flat lay`)
    .replace(/grey background/gi, background)
    .replace(/white surface/gi, background);

  // Append style + lighting modifiers
  variedPrompt += ` ${styleModifier}. ${lighting}.`;

  return { variedPrompt, seed };
}

async function tryModel(
  modelId: string,
  prompt: string,
  seed: number,
  hfToken: string | undefined
): Promise<Response> {
  const url = `${HF_ROUTER_BASE}/${modelId}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'image/png',
  };

  if (hfToken) {
    headers['Authorization'] = `Bearer ${hfToken}`;
  }

  const body = JSON.stringify({
    inputs: prompt,
    parameters: {
      negative_prompt:
        'blurry, low quality, deformed, ugly, bad anatomy, watermark, text overlay, cartoon, anime, painting, distorted, low resolution, extra limbs, duplicate, monochrome',
      width: 768,
      height: 1024,
      guidance_scale: 7.5,
      num_inference_steps: 25,
      seed: seed,
    },
  });

  return fetch(url, { method: 'POST', headers, body });
}

export async function POST(req: NextRequest) {
  try {
    const { prompt } = await req.json();

    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json({ error: 'Prompt tidak valid' }, { status: 400 });
    }

    const hfToken = process.env.HF_TOKEN;

    if (!hfToken) {
      return NextResponse.json(
        {
          error:
            'HF_TOKEN belum diset. Tambahkan environment variable HF_TOKEN di Vercel Dashboard → Settings → Environment Variables. Token gratis di huggingface.co/settings/tokens',
        },
        { status: 401 }
      );
    }

    // Build a varied prompt + random seed every call
    const { variedPrompt, seed } = buildVariedPrompt(prompt);
    console.log(`Seed: ${seed} | Prompt: ${variedPrompt.slice(0, 120)}...`);

    let lastError = '';

    // Try each model in sequence until one works
    for (const modelId of MODELS) {
      console.log(`Trying model: ${modelId}`);
      let response: Response;

      try {
        response = await tryModel(modelId, variedPrompt, seed, hfToken);
      } catch (fetchErr) {
        lastError = `Fetch failed for ${modelId}: ${fetchErr}`;
        console.error(lastError);
        continue;
      }

      // Model is warming up — wait & retry once
      if (response.status === 503) {
        const errBody = await response.json().catch(() => ({}));
        const estTime = (errBody as { estimated_time?: number }).estimated_time;
        lastError = `Model ${modelId} warming up (${Math.ceil(estTime ?? 20)}s)`;
        console.log(lastError);
        await new Promise((r) => setTimeout(r, 3000));
        try {
          response = await tryModel(modelId, variedPrompt, seed, hfToken);
        } catch {
          continue;
        }
        if (!response.ok) {
          lastError = `Model ${modelId} still not ready after retry`;
          continue;
        }
      }

      if (response.status === 401 || response.status === 403) {
        const errText = await response.text();
        return NextResponse.json(
          {
            error: `HF_TOKEN tidak valid atau tidak punya akses. Status: ${response.status}. Pastikan token punya permission "Make calls to Inference Providers". Detail: ${errText.slice(0, 200)}`,
          },
          { status: 401 }
        );
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        lastError = `Model ${modelId} failed: HTTP ${response.status} — ${errText.slice(0, 150)}`;
        console.error(lastError);
        continue;
      }

      // Success — return image
      const contentType = response.headers.get('content-type') || 'image/png';
      const imageBuffer = await response.arrayBuffer();

      if (imageBuffer.byteLength < 1000) {
        lastError = `Model ${modelId} returned empty/invalid image`;
        continue;
      }

      return new NextResponse(imageBuffer, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'no-store',
          'X-Model-Used': modelId,
          'X-Seed-Used': String(seed),
        },
      });
    }

    return NextResponse.json(
      { error: `Semua model gagal. Error terakhir: ${lastError}. Pastikan HF_TOKEN valid dan coba lagi.` },
      { status: 500 }
    );
  } catch (err: unknown) {
    console.error('Generate error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
