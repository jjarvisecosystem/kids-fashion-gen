import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Kids Fashion Gen — Guangzhou Trend 2026',
  description: 'AI-powered toddler fashion design generator inspired by Guangzhou & Shenzhen kids market trends 2026',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Playfair+Display:wght@600&display=swap" rel="stylesheet" />
      </head>
      <body style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>{children}</body>
    </html>
  );
}
