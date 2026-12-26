import type { Metadata } from 'next';
import { Geist, Geist_Mono, Noto_Sans_Kannada } from 'next/font/google';
import { Suspense } from 'react';

import { ClientRoot } from '@/components/ClientRoot';
import { FullPageLoader } from '@/components/ui';

import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });
const kannada = Noto_Sans_Kannada({ variable: '--font-kannada', subsets: ['kannada'], weight: ['400', '600', '700'] });

export const metadata: Metadata = {
  title: 'Sanchalana News TV · Admin',
  description: 'Admin dashboard for the Sanchalana News TV app',
  robots: { index: false, follow: false },
  // Link previews (WhatsApp and others): the same picture as the viewer site, apps/mobile/public/preview.jpg.
  openGraph: {
    type: 'website',
    title: 'Sanchalana News TV · Admin',
    description: 'Admin dashboard for the Sanchalana News TV app',
    images: [{ url: 'https://sanchalana-news-app.vercel.app/preview.jpg', width: 1200, height: 630 }],
  },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${kannada.variable} h-full antialiased`}>
      <body className="min-h-full">
        {/* The dashboard keeps its Supabase session in localStorage, so it renders only in the browser. */}
        <Suspense fallback={<FullPageLoader />}>
          <ClientRoot>{children}</ClientRoot>
        </Suspense>
      </body>
    </html>
  );
}
