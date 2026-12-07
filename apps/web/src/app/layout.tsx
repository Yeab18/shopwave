import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { ShopProvider } from '@/components/shop-provider';
import './globals.css';

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Shopwave — Curated Tech & Desk Hardware',
  description:
    'Precision mechanical keyboards, walnut monitor architecture, asymmetric lighting, and reference desktop audio.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-[100dvh] font-sans antialiased selection:bg-[var(--accent-primary)] selection:text-[var(--accent-foreground)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[var(--accent-primary)] focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-[var(--accent-foreground)]"
        >
          Skip to content
        </a>
        <ShopProvider>{children}</ShopProvider>
      </body>
    </html>
  );
}
