import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { isArticlePublished } from '@/lib/articleUtils';
import { mockArticles, Article } from '@/lib/mockArticles';
import SafetyBanner from '@/components/SafetyBanner';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import StickyMobileBottomBar from '@/components/StickyMobileBottomBar';
import JournalArchiveClient from '@/components/JournalArchiveClient';
import ArticleCtaBlock from '@/components/ArticleCtaBlock';
import type { ReviewItem } from '@/components/TestimonialsSection';
import type { DeliveryItem } from '@/components/DeliveredGallery';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'US2TH Journal | ข่าวสนีกเกอร์ สตรีทแวร์ และคู่มือนำเข้าของแท้',
  description:
    'รวมบทความและข่าวอัปเดตสนีกเกอร์รุ่นใหม่ เทรนด์สตรีทแวร์ และคู่มือการเลือกซื้อของแท้จากต่างประเทศโดยทีมงาน US2TH',
  alternates: {
    canonical: 'https://www.us2th.com/journal',
  },
  openGraph: {
    title: 'US2TH Journal | ข่าวสนีกเกอร์ สตรีทแวร์ และคู่มือนำเข้าของแท้',
    description:
      'รวมบทความและข่าวอัปเดตสนีกเกอร์รุ่นใหม่ เทรนด์สตรีทแวร์ และคู่มือการเลือกซื้อของแท้จากต่างประเทศโดยทีมงาน US2TH',
    url: 'https://www.us2th.com/journal',
    siteName: 'US2TH',
    locale: 'th_TH',
    type: 'website',
  },
};

export default async function JournalArchivePage() {
  let articles: Article[] = [];
  let reviews: ReviewItem[] = [];
  let deliveries: DeliveryItem[] = [];

  try {
    const [articlesRes, reviewsRes, deliveriesRes] = await Promise.all([
      supabase
        .from('articles')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase
        .from('reviews')
        .select('*')
        .eq('is_visible', true)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('deliveries')
        .select('*')
        .eq('is_visible', true)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(8),
    ]);

    if (!articlesRes.error && articlesRes.data && articlesRes.data.length > 0) {
      articles = (articlesRes.data as Article[]).filter((article) =>
        isArticlePublished(article)
      );
    }
    if (!reviewsRes.error && reviewsRes.data && reviewsRes.data.length > 0) {
      reviews = reviewsRes.data as ReviewItem[];
    }
    if (!deliveriesRes.error && deliveriesRes.data && deliveriesRes.data.length > 0) {
      deliveries = deliveriesRes.data as DeliveryItem[];
    }
  } catch (err) {
    console.error('Error loading articles for /journal:', err);
  }

  if (articles.length === 0) {
    articles = mockArticles;
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#FBFBFA] text-[#111111] font-sans antialiased overflow-x-hidden selection:bg-[#111111] selection:text-white">
      <SafetyBanner />
      <Header />

      <main className="flex-grow max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-24 lg:pb-14 text-left">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <Link
            href="/"
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-[#555555] hover:text-[#111111] transition-colors font-heading"
          >
            <ArrowLeft className="w-4 h-4 text-[#059669]" />
            <span>กลับหน้าหลักร้านค้า</span>
          </Link>

          <Link
            href="/#inquiry"
            className="min-h-[44px] inline-flex items-center text-xs sm:text-sm font-bold text-[#059669] hover:text-[#047857] transition-colors font-heading"
          >
            ฝากหาของ / เช็คราคาฟรี →
          </Link>
        </div>

        <header className="mb-5 sm:mb-7">
          <span className="block text-[11px] font-mono font-bold text-[#059669] uppercase tracking-[0.18em] mb-1">
            US2TH EDITORIAL ARCHIVE
          </span>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#111111] font-heading leading-[1.2] break-words">
            US2TH Journal
          </h1>
          <p className="text-xs sm:text-sm text-[#555555] mt-1.5 max-w-2xl leading-relaxed font-sans">
            คลังข่าวสนีกเกอร์ รุ่นลิมิเต็ดเปิดตัวใหม่ เทรนด์สตรีทแวร์ และคู่มือการฝากสั่งซื้อของแท้จากทั่วโลก
          </p>
        </header>

        <JournalArchiveClient
          articles={articles}
          reviews={reviews}
          deliveries={deliveries}
        />

        <div className="max-w-3xl mx-auto">
          <ArticleCtaBlock />
        </div>
      </main>

      <Footer />
      <StickyMobileBottomBar />
    </div>
  );
}
