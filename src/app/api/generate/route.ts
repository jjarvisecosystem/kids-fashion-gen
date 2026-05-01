import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

const HF_API_URL = 'https://api-inference.huggingface.co/models/stabilityai/sdxl-turbo';
const HF_FALLBACK_URL = 'https://api-inference.huggingface.co/models/runwayml/stable-diffusion-v1-5';

export async function POST(req: NextRequest) {
  try {
    const { prompt } = await req.json();

    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json({ error: 'Prompt tidak valid' }, { status: 400 });
    }

    const hfToken = process.env.HF_TOKEN;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (hfToken) {
      headers['Authorization'] = `Bearer ${hfToken}`;
    }

    const body = JSON.stringify({
      inputs: prompt,
      parameters: {
        num_inference_steps: hfToken ? 20 : 4,
        guidance_scale: 7.5,
        width: 768,
        height: 1024,
        negative_prompt:
          'blurry, low quality, deformed, ugly, bad anatomy, watermark, text, cartoon, anime, painting, distorted, low resolution, bad proportions, extra limbs, duplicate, out of frame',
      },
      options: {
        wait_for_model: true,
        use_cache: false,
      },
    });

    // Try primary model (SDXL-turbo)
    let response = await fetch(HF_API_URL, {
      method: 'POST',
      headers,
      body,
    });

    // If SDXL-turbo fails or is loading, fallback to SD 1.5
    if (!response.ok && response.status !== 503) {
      console.log(`Primary model failed (${response.status}), trying fallback...`);
      response = await fetch(HF_FALLBACK_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          inputs: prompt,
          parameters: {
            num_inference_steps: 20,
            guidance_scale: 7.5,
            width: 512,
            height: 768,
            negative_prompt:
              'blurry, low quality, deformed, ugly, bad anatomy, watermark, text, cartoon, anime',
          },
          options: {
            wait_for_model: true,
            use_cache: false,
          },
        }),
      });
    }

    // Model is loading — return friendly error
    if (response.status === 503) {
      const errBody = await response.json().catch(() => ({}));
      const estTime = (errBody as { estimated_time?: number }).estimated_time;
      return NextResponse.json(
        {
          error: `Model sedang loading di Hugging Face. Coba lagi dalam ${estTime ? Math.ceil(estTime) : 30} detik.`,
          estimated_time: estTime,
        },
        { status: 503 }
      );
    }

    if (!response.ok) {
      const errText = await response.text();
      console.error('HF error:', response.status, errText);
      return NextResponse.json(
        { error: `HuggingFace error: ${response.status}. ${errText.slice(0, 200)}` },
        { status: 500 }
      );
    }

    // Stream the image blob back to the client
    const imageBlob = await response.blob();
    const imageBuffer = await imageBlob.arrayBuffer();

    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: unknown) {
    console.error('Generate error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
