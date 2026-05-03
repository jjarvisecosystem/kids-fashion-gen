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

const NEGATIVE_PROMPT =
  'blurry, low quality, deformed, ugly, bad anatomy, watermark, text overlay, cartoon, anime, painting, distorted, low resolution, extra limbs, duplicate, monochrome, nsfw';

// ─── Pollinations.ai — 100% free, no API key needed ──────────────────────────
// Docs: https://pollinations.ai/
// Endpoint: GET https://image.pollinations.ai/prompt/{prompt}
//   params: width, height, seed, model, negative, nologo, enhance

const POLLINATIONS_MODELS = [
  'flux',        // FLUX — best quality, default
  'turbo',       // SDXL-turbo — faster
  'flux-realism', // FLUX realism variant
];

export async function POST(req: NextRequest) {
  try {
    const { prompt: basePrompt } = await req.json();

    if (!basePrompt || typeof basePrompt !== 'string') {
      return NextResponse.json({ error: 'Prompt tidak valid' }, { status: 400 });
    }

    const { prompt, seed } = buildVariedPrompt(basePrompt);
    console.log(`Seed: ${seed} | ${prompt.slice(0, 80)}...`);

    let lastError = '';

    for (const model of POLLINATIONS_MODELS) {
      console.log(`Trying Pollinations model: ${model}`);
      try {
        const params = new URLSearchParams({
          width: '768',
          height: '1024',
          seed: String(seed),
          model,
          negative: NEGATIVE_PROMPT,
          nologo: 'true',
          enhance: 'false',
        });

        const encodedPrompt = encodeURIComponent(prompt);
        const url = `https://image.pollinations.ai/prompt/${encodedPrompt}?${params.toString()}`;

        const response = await fetch(url, {
          method: 'GET',
          headers: { 'Accept': 'image/jpeg,image/png,image/*' },
          // Pollinations can take up to 30s for first request
          signal: AbortSignal.timeout(50000),
        });

        if (!response.ok) {
          lastError = `Pollinations ${model}: HTTP ${response.status}`;
          console.error(lastError);
          continue;
        }

        const contentType = response.headers.get('content-type') || 'image/jpeg';

        // Verify it's actually an image
        if (!contentType.includes('image')) {
          lastError = `Pollinations ${model}: response is not an image (${contentType})`;
          console.error(lastError);
          continue;
        }

        const buffer = await response.arrayBuffer();

        if (buffer.byteLength < 5000) {
          lastError = `Pollinations ${model}: image too small (${buffer.byteLength}b)`;
          console.error(lastError);
          continue;
        }

        console.log(`✓ Pollinations ${model} success | ${buffer.byteLength}b`);

        return new NextResponse(buffer, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Cache-Control': 'no-store',
            'X-Provider-Used': 'pollinations',
            'X-Model-Used': model,
            'X-Seed-Used': String(seed),
          },
        });

      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        lastError = `Pollinations ${model}: ${msg.slice(0, 150)}`;
        console.error(`✗ ${lastError}`);
        continue;
      }
    }

    return NextResponse.json(
      { error: `Generate gagal. Error terakhir: ${lastError}. Pollinations.ai mungkin sedang overload — coba lagi dalam beberapa detik.` },
      { status: 500 }
    );

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
