# Kids Fashion Gen — Guangzhou Trend 2026

AI-powered toddler fashion design generator menggunakan Hugging Face Inference API.

## Setup

### 1. Clone & Install
```bash
npm install
```

### 2. Environment Variables
Buat file `.env.local`:
```env
HF_TOKEN=hf_your_huggingface_token_here
```

Dapatkan token gratis di: https://huggingface.co/settings/tokens

### 3. Run locally
```bash
npm run dev
```

### 4. Deploy ke Vercel
```bash
vercel deploy
```

Tambahkan `HF_TOKEN` di Vercel Dashboard → Project → Settings → Environment Variables.

## Fitur
- Generate flat lay fashion image gaya Guangzhou 2026
- Pilih gender (cewek/cowok), gaya, warna, aksesori, ukuran
- Prompt otomatis dibangun sesuai tren pasar Zhongshan 8 Road
- Model: SDXL-Turbo (primary) + SD 1.5 (fallback)
- Download hasil gambar langsung

## Models
- Primary: `stabilityai/sdxl-turbo`
- Fallback: `runwayml/stable-diffusion-v1-5`
