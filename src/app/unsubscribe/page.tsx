import React from 'react';
import type { Metadata } from 'next';
import SafetyBanner from '@/components/SafetyBanner';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import StickyMobileBottomBar from '@/components/StickyMobileBottomBar';
import UnsubscribeClient from '@/components/UnsubscribeClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'ยกเลิกการรับข่าวสาร | US2TH',
  description: 'หน้ายืนยันการยกเลิกการรับอีเมลข่าวสาร US2TH Weekly Digest ตามมาตรฐาน PDPA',
  robots: {
    index: false,
    follow: false,
  },
};

interface UnsubscribePageProps {
  searchParams: Promise<{
    token?: string | string[];
    email?: string | string[];
    status?: string | string[];
    masked?: string | string[];
  }>;
}

function firstParam(value?: string | string[]): string {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0].trim();
  return '';
}

export default async function UnsubscribePage({ searchParams }: UnsubscribePageProps) {
  const params = await searchParams;
  const initialToken = firstParam(params.token);
  const initialEmail = firstParam(params.email);
  const initialStatus = firstParam(params.status);
  const initialMaskedEmail = firstParam(params.masked);

  return (
    <div className="flex flex-col min-h-screen bg-[var(--surface-cream)] text-[var(--ink-primary)] font-sans antialiased overflow-x-hidden selection:bg-[var(--brand-olive)] selection:text-white">
      <SafetyBanner />
      <Header />

      <main className="flex-grow w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 pb-28 lg:pb-20 flex items-center justify-center">
        <UnsubscribeClient
          initialToken={initialToken}
          initialEmail={initialEmail}
          initialStatus={initialStatus}
          initialMaskedEmail={initialMaskedEmail}
        />
      </main>

      <Footer />
      <StickyMobileBottomBar />
    </div>
  );
}
