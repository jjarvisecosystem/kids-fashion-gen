'use client';

import { useState } from 'react';

const GENDERS = [
  { value: 'girl', label: 'Cewek', emoji: '👧', color: '#f9a8d4' },
  { value: 'boy', label: 'Cowok', emoji: '👦', color: '#93c5fd' },
];

const STYLES_GIRL = [
  { value: 'jumper_dress', label: 'Jumper Dress', desc: 'Rok lompat + inner puff sleeve' },
  { value: 'ribbed_ruffle', label: 'Ribbed Ruffle Set', desc: 'Setelan knit ribbed + rok' },
  { value: 'denim_jumper', label: 'Denim Jumper', desc: 'Jumper denim + blus putih' },
  { value: 'korean_blouse', label: 'Korean Blouse Set', desc: 'Blus puff sleeve + culottes' },
];

const STYLES_BOY = [
  { value: 'colorblock_jacket', label: 'Colorblock Jacket', desc: 'Windbreaker + cargo shorts' },
  { value: 'stripe_set', label: 'Stripe Sporty Set', desc: 'Kaos stripe + shorts' },
  { value: 'cargo_street', label: 'Cargo Streetwear', desc: 'Oversized tee + cargo pants' },
  { value: 'denim_adventure', label: 'Denim Adventure', desc: 'Jaket denim + jogger' },
];

const COLORS_GIRL = [
  { value: 'sage_green', label: 'Sage Green', hex: '#8fad8a' },
  { value: 'dusty_rose', label: 'Dusty Rose', hex: '#e8b4b8' },
  { value: 'lavender', label: 'Lavender', hex: '#c4b5fd' },
  { value: 'sky_blue', label: 'Sky Blue', hex: '#7dd3fc' },
  { value: 'terracotta', label: 'Terracotta', hex: '#e8601a' },
  { value: 'navy', label: 'Navy', hex: '#2d3a5c' },
];

const COLORS_BOY = [
  { value: 'royal_blue', label: 'Royal Blue', hex: '#1a56db' },
  { value: 'slate_grey', label: 'Slate Grey', hex: '#6b7280' },
  { value: 'terracotta', label: 'Terracotta', hex: '#e8601a' },
  { value: 'forest_green', label: 'Forest Green', hex: '#4a7a5c' },
  { value: 'navy', label: 'Navy', hex: '#2d3a5c' },
  { value: 'mustard', label: 'Mustard', hex: '#f5c518' },
];

const ACCESSORIES_GIRL = [
  { value: 'bear_bag', label: 'Bear Bag' },
  { value: 'bunny_charm', label: 'Bunny Charm' },
  { value: 'flower_bag', label: 'Flower Bag' },
  { value: 'pom_keychain', label: 'Monster Pom' },
  { value: 'none', label: 'Tanpa Aksesori' },
];

const ACCESSORIES_BOY = [
  { value: 'none', label: 'Tanpa Aksesori' },
  { value: 'cap', label: 'Snapback Cap' },
  { value: 'backpack', label: 'Mini Backpack' },
];

const SIZES = ['1T (80-90cm)', '2T (90-100cm)', '3T (100-110cm)', '4T (110-120cm)', '5T (120-130cm)'];

function buildPrompt(cfg: {
  gender: string; style: string; color: string; accessory: string; size: string;
}) {
  const colorMap: Record<string, string> = {
    sage_green: 'sage green', dusty_rose: 'dusty rose pink', lavender: 'soft lavender purple',
    sky_blue: 'sky blue', terracotta: 'terracotta orange', navy: 'navy dark blue',
    royal_blue: 'royal blue', slate_grey: 'slate grey', forest_green: 'forest green',
    mustard: 'mustard yellow',
  };
  const colorLabel = colorMap[cfg.color] || cfg.color.replace(/_/g, ' ');

  const accessoryMap: Record<string, string> = {
    bear_bag: 'with a cute stuffed teddy bear keychain bag hanging on a pearl chain necklace',
    bunny_charm: 'with a small plush bunny keychain charm attached',
    flower_bag: 'with a fabric sunflower face charm bag on a pearl chain',
    pom_keychain: 'with a fluffy monster pom-pom keychain',
    cap: 'with a matching snapback cap accessory',
    backpack: 'with a small mini backpack',
    none: '',
  };
  const accLabel = accessoryMap[cfg.accessory] || '';

  const stylePrompts: Record<string, string> = {
    jumper_dress: `Professional flat lay product photography of a toddler girl jumper dress set (${cfg.size}). ${colorLabel} sleeveless jumper pinafore dress with wide suspender straps, white lace trim detail on bib, decorative silver buttons. Layered over a white puff sleeve inner blouse with bubble sleeves. ${accLabel}. Displayed on wooden hanger against clean white textured wall. Grid wire rack prop in background. Korean-China boutique style, Guangzhou 2026 kids fashion trend. Sharp focus, professional lighting, high detail on lace and stitching.`,

    ribbed_ruffle: `Professional flat lay product photography of a toddler girl ribbed knit set (${cfg.size}). ${colorLabel} ribbed knit long-sleeve top with large exaggerated ruffle bib collar, white lace collar trim detail. Matching ${colorLabel} mini skirt with big bow accent at front waist. ${accLabel}. Laid flat on clean white background with wooden hanger. Cute brand tag hanging. Earth tone boutique aesthetic, Guangzhou 2026 toddler fashion. Crisp studio lighting, high detail on fabric texture.`,

    denim_jumper: `Professional flat lay product photography of a toddler girl denim jumper dress set (${cfg.size}). Dark navy denim jumper overall dress with tiny polka dot print, white bow tie at chest, lace-edged front pocket. Layered over white puff sleeve blouse with bubble sleeves. ${accLabel}. Displayed on wooden hanger against textured white wall, grid wire rack backdrop. Guangzhou 2026 kids boutique style. Sharp professional lighting, detailed on denim texture and lace.`,

    korean_blouse: `Professional flat lay product photography of a toddler girl blouse and culottes set (${cfg.size}). ${colorLabel} TC fabric boxy-cut short sleeve blouse with exaggerated puff shoulders, white peter-pan collar with lace trim. Matching ${colorLabel} high-waisted wide culottes with white fabric bow belt. ${accLabel}. Clean white surface flat lay, natural studio lighting. Korean-China minimalist boutique aesthetic, Shenzhen 2026 kids fashion. Photorealistic 8k, sharp seam detail.`,

    colorblock_jacket: `Professional flat lay product photography of a toddler boy 2-piece set (${cfg.size}). Colorblock windbreaker jacket split yellow and royal blue panels, stand collar, center zip, cartoon dragon mascot chest print. Matching royal blue cargo shorts with large side pockets and elastic waistband with white drawstring. ${accLabel}. Top-down flat lay on clean grey background. Guangzhou Guochao streetwear style 2026. Sharp stitching detail, crisp studio lighting.`,

    stripe_set: `Professional flat lay product photography of a toddler boy 2-piece sporty set (${cfg.size}). Oversized white TC fabric t-shirt with ${colorLabel} sleeve color block stripes and thick ribbed collar. Matching ${colorLabel} shorts with white side piping and elastic waistband. ${accLabel}. Flat lay on clean grey background, top-down view. Guangzhou youth sports trend 2026. Crisp wrinkle-free fabric appearance, sharp stitch detail.`,

    cargo_street: `Professional flat lay product photography of a toddler boy streetwear set (${cfg.size}). ${colorLabel} oversized drop-shoulder t-shirt with asymmetric chest print UP-TOWN bold block typography. Matching wide-leg cargo pants with two large cargo side pockets and elastic waistband. ${accLabel}. Clean grey background flat lay, professional studio lighting. Guangzhou wholesale streetwear market style 2026. High detail on cargo pocket stitching.`,

    denim_adventure: `Professional flat lay product photography of a toddler boy jacket and pants set (${cfg.size}). Grey washed denim jacket with green colorblock left panel, snap buttons, ADVENTURE mountain typography print on chest. Matching ${colorLabel} cargo jogger pants with elastic waist. ${accLabel}. White background flat lay top-down. Guangzhou kids fashion trend 2026, earth tone outdoor aesthetic. Detailed denim texture, professional product photography.`,
  };

  return stylePrompts[cfg.style] || `Professional flat lay of a toddler ${cfg.gender} fashion set in ${colorLabel}, Guangzhou 2026 style, clean white background.`;
}

export default function Home() {
  const [gender, setGender] = useState('girl');
  const [style, setStyle] = useState('jumper_dress');
  const [color, setColor] = useState('sage_green');
  const [accessory, setAccessory] = useState('bear_bag');
  const [size, setSize] = useState('3T (100-110cm)');
  const [loading, setLoading] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [genPrompt, setGenPrompt] = useState('');

  const styles = gender === 'girl' ? STYLES_GIRL : STYLES_BOY;
  const colors = gender === 'girl' ? COLORS_GIRL : COLORS_BOY;
  const accessories = gender === 'girl' ? ACCESSORIES_GIRL : ACCESSORIES_BOY;

  const handleGenderChange = (g: string) => {
    setGender(g);
    setStyle(g === 'girl' ? 'jumper_dress' : 'colorblock_jacket');
    setColor(g === 'girl' ? 'sage_green' : 'royal_blue');
    setAccessory(g === 'girl' ? 'bear_bag' : 'none');
    setImageUrl(null);
    setError(null);
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setImageUrl(null);

    const prompt = buildPrompt({ gender, style, color, accessory, size });
    setGenPrompt(prompt);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setImageUrl(url);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Terjadi kesalahan';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: '#faf6f0' }}>
      {/* Header */}
      <div style={{ background: '#2d1f14', color: '#f5efe0' }} className="py-6 px-4 text-center">
        <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 28, fontWeight: 600, letterSpacing: 1 }}>
          Kids Fashion Gen
        </div>
        <div style={{ fontSize: 12, letterSpacing: 3, color: '#a08878', marginTop: 4, textTransform: 'uppercase' }}>
          Guangzhou Trend 2026 · AI Design Generator
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8 grid md:grid-cols-2 gap-8">
        {/* LEFT: Controls */}
        <div className="space-y-6">

          {/* Gender */}
          <div>
            <label className="block text-xs font-medium uppercase tracking-widest mb-3" style={{ color: '#8a7060' }}>
              Pilih Gender
            </label>
            <div className="grid grid-cols-2 gap-3">
              {GENDERS.map(g => (
                <button
                  key={g.value}
                  onClick={() => handleGenderChange(g.value)}
                  className="py-3 rounded-xl border text-sm font-medium transition-all"
                  style={{
                    background: gender === g.value ? g.color : '#ffffff',
                    borderColor: gender === g.value ? g.color : '#e0d6cc',
                    color: gender === g.value ? '#2d1f14' : '#6b5040',
                    transform: gender === g.value ? 'scale(1.02)' : 'scale(1)',
                  }}
                >
                  <span className="text-lg block mb-1">{g.emoji}</span>
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          {/* Style */}
          <div>
            <label className="block text-xs font-medium uppercase tracking-widest mb-3" style={{ color: '#8a7060' }}>
              Pilih Gaya
            </label>
            <div className="grid grid-cols-2 gap-2">
              {styles.map(s => (
                <button
                  key={s.value}
                  onClick={() => setStyle(s.value)}
                  className="p-3 rounded-xl border text-left transition-all"
                  style={{
                    background: style === s.value ? '#2d1f14' : '#ffffff',
                    borderColor: style === s.value ? '#2d1f14' : '#e0d6cc',
                    color: style === s.value ? '#f5efe0' : '#3d2c20',
                  }}
                >
                  <div className="text-xs font-medium">{s.label}</div>
                  <div className="text-xs mt-0.5" style={{ opacity: 0.7 }}>{s.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Color */}
          <div>
            <label className="block text-xs font-medium uppercase tracking-widest mb-3" style={{ color: '#8a7060' }}>
              Warna Kain
            </label>
            <div className="flex flex-wrap gap-2">
              {colors.map(c => (
                <button
                  key={c.value}
                  onClick={() => setColor(c.value)}
                  title={c.label}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg border text-xs transition-all"
                  style={{
                    borderColor: color === c.value ? '#2d1f14' : '#e0d6cc',
                    background: color === c.value ? '#f5efe0' : '#ffffff',
                    fontWeight: color === c.value ? 600 : 400,
                    color: '#3d2c20',
                  }}
                >
                  <span className="w-4 h-4 rounded-full inline-block border border-white shadow-sm" style={{ background: c.hex }} />
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Accessory */}
          <div>
            <label className="block text-xs font-medium uppercase tracking-widest mb-3" style={{ color: '#8a7060' }}>
              Aksesori Boneka
            </label>
            <div className="flex flex-wrap gap-2">
              {accessories.map(a => (
                <button
                  key={a.value}
                  onClick={() => setAccessory(a.value)}
                  className="px-3 py-2 rounded-lg border text-xs transition-all"
                  style={{
                    background: accessory === a.value ? '#2d1f14' : '#ffffff',
                    borderColor: accessory === a.value ? '#2d1f14' : '#e0d6cc',
                    color: accessory === a.value ? '#f5efe0' : '#3d2c20',
                  }}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          {/* Size */}
          <div>
            <label className="block text-xs font-medium uppercase tracking-widest mb-3" style={{ color: '#8a7060' }}>
              Ukuran
            </label>
            <div className="flex flex-wrap gap-2">
              {SIZES.map(s => (
                <button
                  key={s}
                  onClick={() => setSize(s)}
                  className="px-3 py-2 rounded-lg border text-xs transition-all"
                  style={{
                    background: size === s ? '#2d1f14' : '#ffffff',
                    borderColor: size === s ? '#2d1f14' : '#e0d6cc',
                    color: size === s ? '#f5efe0' : '#3d2c20',
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Generate Button */}
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="w-full py-4 rounded-xl font-medium text-sm transition-all"
            style={{
              background: loading ? '#8a7060' : '#2d1f14',
              color: '#f5efe0',
              letterSpacing: 1,
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-3">
                <svg className="animate-spin" width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="31.4" strokeDashoffset="10"/>
                </svg>
                Generating... (15–45 detik)
              </span>
            ) : (
              'Generate Desain'
            )}
          </button>

          {/* HF Note */}
          <div className="text-xs rounded-lg p-3" style={{ background: '#f0ebe4', color: '#8a7060' }}>
            <strong style={{ color: '#6b5040' }}>Powered by Hugging Face</strong> · Model: SDXL-turbo (gratis, tanpa API key)
          </div>
        </div>

        {/* RIGHT: Result */}
        <div>
          <label className="block text-xs font-medium uppercase tracking-widest mb-3" style={{ color: '#8a7060' }}>
            Hasil Desain
          </label>

          <div
            className="rounded-2xl border overflow-hidden flex items-center justify-center"
            style={{
              minHeight: 420,
              background: '#ffffff',
              borderColor: '#e0d6cc',
            }}
          >
            {loading && (
              <div className="text-center p-8">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ background: '#f0ebe4' }}>
                  <svg className="animate-spin" width="32" height="32" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="#8a7060" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="31.4" strokeDashoffset="10"/>
                  </svg>
                </div>
                <p className="text-sm font-medium" style={{ color: '#6b5040' }}>Sedang generate...</p>
                <p className="text-xs mt-1" style={{ color: '#a08878' }}>HF inference bisa 15–45 detik</p>
              </div>
            )}

            {!loading && !imageUrl && !error && (
              <div className="text-center p-8" style={{ color: '#c4b5a5' }}>
                <div className="text-5xl mb-4">👗</div>
                <p className="text-sm">Pilih opsi di kiri, lalu klik</p>
                <p className="text-sm font-medium" style={{ color: '#8a7060' }}>Generate Desain</p>
              </div>
            )}

            {error && (
              <div className="p-6 text-center">
                <div className="text-4xl mb-3">⚠️</div>
                <p className="text-sm font-medium text-red-600 mb-1">Gagal generate</p>
                <p className="text-xs" style={{ color: '#8a7060' }}>{error}</p>
                <p className="text-xs mt-3" style={{ color: '#a08878' }}>
                  Pastikan HF_TOKEN sudah diset di Vercel environment variables
                </p>
              </div>
            )}

            {imageUrl && (
              <div className="w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Generated fashion design"
                  className="w-full object-cover"
                  style={{ borderRadius: '16px 16px 0 0' }}
                />
                <div className="p-4 border-t" style={{ borderColor: '#e0d6cc' }}>
                  <a
                    href={imageUrl}
                    download="kids-fashion-design.png"
                    className="block w-full py-2 text-center text-xs font-medium rounded-lg transition-all"
                    style={{ background: '#2d1f14', color: '#f5efe0' }}
                  >
                    Download Gambar
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Prompt Preview */}
          {genPrompt && (
            <div className="mt-4 p-3 rounded-xl text-xs" style={{ background: '#f0ebe4', color: '#8a7060' }}>
              <div className="font-medium mb-1" style={{ color: '#6b5040' }}>Prompt yang digenerate:</div>
              <div className="leading-relaxed line-clamp-4">{genPrompt}</div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="text-center py-8 text-xs" style={{ color: '#c4b5a5' }}>
        Kids Fashion Gen · Guangzhou 2026 Trend · Powered by Hugging Face SDXL
      </div>
    </div>
  );
}
