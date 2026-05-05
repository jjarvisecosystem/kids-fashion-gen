import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET() {
  const geminiKey = process.env.GEMINI_API_KEY;
  const hasKey = !!geminiKey;
  const keyPreview = hasKey ? `${geminiKey.slice(0, 8)}...${geminiKey.slice(-4)}` : 'NOT SET';

  let geminiStatus = 'untested';
  let geminiModel = '';

  // Quick test: call Gemini with minimal prompt
  if (hasKey) {
    try {
      const model = 'gemini-3.1-flash-image-preview';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'A single red dot on white background, minimal' }] }],
          generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
        }),
        signal: AbortSignal.timeout(30000),
      });

      const data = await res.json();

      if (res.ok) {
        const parts = data?.candidates?.[0]?.content?.parts ?? [];
        const hasImage = parts.some((p: { inlineData?: { mimeType: string } }) =>
          p?.inlineData?.mimeType?.startsWith('image/')
        );
        geminiStatus = hasImage ? '✅ working' : '⚠️ key valid but no image returned';
        geminiModel = model;
      } else if (res.status === 429) {
        geminiStatus = '⚠️ rate limited (key valid but quota hit)';
      } else if (res.status === 401 || res.status === 403) {
        geminiStatus = `❌ auth error: ${data?.error?.message || res.status}`;
      } else {
        geminiStatus = `❌ error ${res.status}: ${data?.error?.message || 'unknown'}`;
      }
    } catch (err) {
      geminiStatus = `❌ fetch error: ${err instanceof Error ? err.message : err}`;
    }
  }

  return NextResponse.json({
    GEMINI_API_KEY: keyPreview,
    gemini_status: geminiStatus,
    gemini_model_tested: geminiModel || 'n/a',
    pollinations_fallback: 'always available',
    timestamp: new Date().toISOString(),
  });
}
