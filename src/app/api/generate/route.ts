import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ─── Provider configs ────────────────────────────────────────────────────────
// hf-inference dropped text-to-image in July 2025.
// We now use third-party providers routed through HF — same HF_TOKEN works.
// Docs: https://huggingface.co/docs/inference-providers

const PROVIDERS = [
  {
    // fal-ai: supports FLUX.1-schnell — fast & free tier
    provider: 'fal-ai',
    model: 'black-forest-labs/FLUX.1-schnell',
    url: 'https://router.huggingface.co/fal-ai/models/black-forest-labs/FLUX.1-schnell',
  },
  {
    // nebius: supports SDXL — good quality fallback
    provider: 'nebius',
    model: 'stabilityai/stable-diffusion-xl-base-1.0',
    url: 'https://router.huggingface.co/nebius/models/stabilityai/stable-diffusion-xl-base-1.0',
  },
  {
    // together: supports FLUX.1-schnell as final fallback
    provider: 'together',
    model: 'black-forest-labs/FLUX.1-schnell',
    url: 'https://router.huggingface.co/together/models/black-forest-labs/FLUX.1-schnell',
  },
];

// ─── Style / lighting / background randomizers ───────────────────────────────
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

function getRandomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildVariedPrompt(basePrompt: string): { variedPrompt: string; seed: number } {
  const seed = Math.floor(Math.random() * 2147483647);
  const styleModifier = getRandomItem(STYLE_MODIFIERS);
  const lighting = getRandomItem(LIGHTING_VARIANTS);
  const background = getRandomItem(BACKGROUND_VARIANTS);

  let variedPrompt = basePrompt
    .replace(/clean white background/gi, background)
    .replace(/clean grey background/gi, background)
    .replace(/clean white surface/gi, background)
    .replace(/white background flat lay/gi, `${background} flat lay`)
    .replace(/grey background/gi, background)
    .replace(/white surface/gi, background);

  variedPrompt += ` ${styleModifier}. ${lighting}.`;
  return { variedPrompt, seed };
}

// ─── Per-provider request builder ────────────────────────────────────────────
function buildRequestBody(providerName: string, prompt: string, seed: number): string {
  // fal-ai & together use a slightly different param shape for FLUX
  if (providerName === 'fal-ai' || providerName === 'together') {
    return JSON.stringify({
      inputs: prompt,
      parameters: {
        negative_prompt:
          'blurry, low quality, deformed, ugly, bad anatomy, watermark, text overlay, cartoon, anime, painting, distorted, low resolution, extra limbs, duplicate, monochrome',
        num_inference_steps: 4,   // FLUX schnell is optimized for 4 steps
        guidance_scale: 0,        // schnell uses guidance_scale 0
        width: 768,
        height: 1024,
        seed,
      },
    });
  }

  // nebius / SDXL
  return JSON.stringify({
    inputs: prompt,
    parameters: {
      negative_prompt:
        'blurry, low quality, deformed, ugly, bad anatomy, watermark, text overlay, cartoon, anime, painting, distorted, low resolution, extra limbs, duplicate, monochrome',
      num_inference_steps: 25,
      guidance_scale: 7.5,
      width: 768,
      height: 1024,
      seed,
    },
  });
}

// ─── Main handler ─────────────────────────────────────────────────────────────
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
            'HF_TOKEN belum diset. Buka Vercel Dashboard → Project → Settings → Environment Variables → tambahkan HF_TOKEN. Token gratis di huggingface.co/settings/tokens',
        },
        { status: 401 }
      );
    }

    const { variedPrompt, seed } = buildVariedPrompt(prompt);
    console.log(`Seed: ${seed} | Prompt snippet: ${variedPrompt.slice(0, 100)}...`);

    let lastError = '';

    for (const { provider, model, url } of PROVIDERS) {
      console.log(`Trying provider: ${provider} | model: ${model}`);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'image/png,image/jpeg,image/*',
        'Authorization': `Bearer ${hfToken}`,
      };

      const body = buildRequestBody(provider, variedPrompt, seed);

      let response: Response;
      try {
        response = await fetch(url, { method: 'POST', headers, body });
      } catch (fetchErr) {
        lastError = `Network error for ${provider}: ${fetchErr}`;
        console.error(lastError);
        continue;
      }

      // Model warming up — wait 3s and retry once
      if (response.status === 503) {
        const errBody = await response.json().catch(() => ({}));
        const estTime = (errBody as { estimated_time?: number }).estimated_time;
        console.log(`${provider} warming up (~${Math.ceil(estTime ?? 20)}s), retrying...`);
        await new Promise((r) => setTimeout(r, 3000));
        try {
          response = await fetch(url, { method: 'POST', headers, body });
        } catch {
          lastError = `${provider} still unavailable after retry`;
          continue;
        }
      }

      // Auth error — fail fast, no point trying other providers
      if (response.status === 401 || response.status === 403) {
        const errText = await response.text().catch(() => '');
        return NextResponse.json(
          {
            error: `HF_TOKEN tidak valid atau tidak punya akses ke provider ${provider}. Status: ${response.status}. Pastikan token aktif di huggingface.co/settings/tokens. Detail: ${errText.slice(0, 200)}`,
          },
          { status: 401 }
        );
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        lastError = `${provider}/${model} → HTTP ${response.status}: ${errText.slice(0, 200)}`;
        console.error(lastError);
        continue;
      }

      // ─── Success ──────────────────────────────────────────────────────────
      const contentType = response.headers.get('content-type') || 'image/png';
      const imageBuffer = await response.arrayBuffer();

      if (imageBuffer.byteLength < 1000) {
        lastError = `${provider} returned empty image (${imageBuffer.byteLength} bytes)`;
        console.error(lastError);
        continue;
      }

      console.log(`✓ Success via ${provider} | size: ${imageBuffer.byteLength} bytes`);

      return new NextResponse(imageBuffer, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'no-store',
          'X-Provider-Used': provider,
          'X-Model-Used': model,
          'X-Seed-Used': String(seed),
        },
      });
    }

    // All providers failed
    return NextResponse.json(
      {
        error: `Semua provider gagal. Error terakhir: ${lastError}. Coba lagi dalam beberapa detik, atau pastikan HF_TOKEN masih valid di huggingface.co/settings/tokens.`,
      },
      { status: 500 }
    );
  } catch (err: unknown) {
    console.error('Unexpected error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
