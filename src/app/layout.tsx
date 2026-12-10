import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { ThemeProvider } from '@/components/ui/theme-provider';
import { AppProviders } from '@/components/providers/app-providers';
import { AppShell } from '@/components/navigation/app-shell';

import '@/styles/globals.css';

const sniglet = localFont({
  src: [
    { path: '../fonts/Sniglet-Regular.ttf', weight: '400' },
    { path: '../fonts/Sniglet-ExtraBold.ttf', weight: '800' },
  ],
  variable: '--font-sniglet',
  display: 'swap',
});

const geist = localFont({
  src: '../fonts/Geist-latin.woff2',
  variable: '--font-geist',
  weight: '400 900',
  display: 'swap',
});

const wordmark = localFont({
  src: '../fonts/PlayfairDisplay-latin.woff2',
  variable: '--font-wordmark',
  weight: '600 800',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Playtives', template: '%s | Playtives' },
  description: 'A thoughtful place for play and connection.',
  openGraph: {
    type: 'website',
    title: 'Playtives',
    description: 'A thoughtful place for play and connection.',
  },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${sniglet.variable} ${geist.variable} ${wordmark.variable} font-sans`}
        style={{ '--font-sans': geist.style.fontFamily } as React.CSSProperties}
      >
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <AppProviders>
            <AppShell>{children}</AppShell>
          </AppProviders>
        </ThemeProvider>
      </body>
    </html>
  );
}
