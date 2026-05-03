import { NextRequest, NextResponse } from 'next/server';
import { InferenceClient } from '@huggingface/inference';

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

const PROVIDER_ATTEMPTS = [
  { provider: 'fal-ai',    model: 'black-forest-labs/FLUX.1-schnell' },
  { provider: 'replicate', model: 'black-forest-labs/FLUX.1-schnell' },
  { provider: 'together',  model: 'black-forest-labs/FLUX.1-schnell' },
  { provider: 'auto',      model: 'black-forest-labs/FLUX.1-schnell' },
] as const;

const NEGATIVE_PROMPT =
  'blurry, low quality, deformed, ugly, bad anatomy, watermark, text overlay, cartoon, anime, painting, distorted, low resolution, extra limbs, duplicate, monochrome, nsfw';

export async function POST(req: NextRequest) {
  try {
    const { prompt: basePrompt } = await req.json();
    if (!basePrompt || typeof basePrompt !== 'string') {
      return NextResponse.json({ error: 'Prompt tidak valid' }, { status: 400 });
    }

    const hfToken = process.env.HF_TOKEN;
    if (!hfToken) {
      return NextResponse.json(
        { error: 'HF_TOKEN belum diset. Buka Vercel Dashboard → Project → Settings → Environment Variables → tambahkan HF_TOKEN. Token gratis di huggingface.co/settings/tokens' },
        { status: 401 }
      );
    }

    const { prompt, seed } = buildVariedPrompt(basePrompt);
    console.log(`Seed: ${seed} | ${prompt.slice(0, 80)}...`);

    const client = new InferenceClient(hfToken);
    let lastError = '';

    for (const { provider, model } of PROVIDER_ATTEMPTS) {
      console.log(`Trying provider: ${provider}`);
      try {
        // SDK returns Blob — cast via unknown to avoid TS mismatch
        const result = await client.textToImage({
          provider,
          model,
          inputs: prompt,
          parameters: {
            negative_prompt: NEGATIVE_PROMPT,
            width: 768,
            height: 1024,
            num_inference_steps: 4,
            guidance_scale: 0,
            seed,
          },
        });

        // The SDK resolves to Blob in Node.js environment
        const blob = result as unknown as Blob;
        const buffer = await blob.arrayBuffer();

        if (buffer.byteLength < 1000) {
          lastError = `${provider} returned image too small (${buffer.byteLength}b)`;
          console.error(lastError);
          continue;
        }

        console.log(`✓ Success via ${provider} | ${buffer.byteLength}b`);

        return new NextResponse(buffer, {
          status: 200,
          headers: {
            'Content-Type': 'image/png',
            'Cache-Control': 'no-store',
            'X-Provider-Used': provider,
            'X-Model-Used': model,
            'X-Seed-Used': String(seed),
          },
        });

      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        lastError = `${provider}: ${msg.slice(0, 200)}`;
        console.error(`✗ ${provider} failed: ${msg.slice(0, 120)}`);

        // Auth error — stop trying other providers
        if (
          msg.includes('401') || msg.includes('403') ||
          msg.includes('unauthorized') || msg.includes('Unauthorized')
        ) {
          return NextResponse.json(
            { error: `HF_TOKEN tidak valid atau expired. Perbarui token di huggingface.co/settings/tokens lalu update di Vercel Environment Variables. Detail: ${msg.slice(0, 200)}` },
            { status: 401 }
          );
        }
        continue;
      }
    }

    return NextResponse.json(
      {
        error: `Semua provider gagal. Error terakhir: ${lastError}\n\nTips: (1) Cek HF_TOKEN masih valid di huggingface.co/settings/tokens (2) Cek monthly credits di huggingface.co/settings/billing — akun free dapat kredit terbatas per bulan.`,
      },
      { status: 500 }
    );

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
