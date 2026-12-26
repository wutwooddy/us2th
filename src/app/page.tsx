import React from 'react';
import { supabase } from '@/lib/supabaseClient';
import { isPromotionExpired } from '@/lib/promotionUtils';
import { isArticlePublished } from '@/lib/articleUtils';
import { mockArticles, Article } from '@/lib/mockArticles';
import SafetyBanner from '@/components/SafetyBanner';
import Header from '@/components/Header';
import LiveTickerBar from '@/components/LiveTickerBar';
import HeroSection from '@/components/HeroSection';
import FlashSaleSection from '@/components/FlashSaleSection';
import DeliveredGallery from '@/components/DeliveredGallery';
import TestimonialsSection, { type ReviewItem } from '@/components/TestimonialsSection';
import MagazineSection from '@/components/MagazineSection';
import OpenChatBanner from '@/components/OpenChatBanner';
import InquiryForm from '@/components/InquiryForm';
import StickyMobileBottomBar from '@/components/StickyMobileBottomBar';
import Footer from '@/components/Footer';

export const revalidate = 60;

export default async function Home() {
  const nowMs = Date.now();
  let initialPromotions: any[] = [];
  let initialArticles: Article[] = [];
  let initialReviews: ReviewItem[] = [];

  try {
    const [promosRes, articlesRes, reviewsRes] = await Promise.all([
      supabase
        .from('promotions')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('articles')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('reviews')
        .select('*')
        .eq('is_visible', true)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(12),
    ]);

    if (!promosRes.error && promosRes.data) {
      initialPromotions = promosRes.data.filter(
        (deal) => !isPromotionExpired(deal.end_time, nowMs)
      );
    }

    if (!articlesRes.error && articlesRes.data && articlesRes.data.length > 0) {
      initialArticles = (articlesRes.data as Article[])
        .filter((article) => isArticlePublished(article))
        .slice(0, 10);
    }

    // Gracefully fallback if landing.reviews table has not been created yet
    if (!reviewsRes.error && reviewsRes.data && reviewsRes.data.length > 0) {
      initialReviews = reviewsRes.data as ReviewItem[];
    }
  } catch (err) {
    console.error('Error prefetching homepage data from Supabase:', err);
  }

  if (initialArticles.length === 0) {
    initialArticles = mockArticles;
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#FBFBFA] text-[#111111] font-sans overflow-x-hidden selection:bg-[#111111] selection:text-white antialiased">
      {/* Official verification warning banner */}
      <SafetyBanner />

      {/* Main sticky navigation header */}
      <Header />

      {/* 1. Live Ticker Bar (Today's Date + Latest News + Flash Sale status) */}
      <LiveTickerBar
        latestArticle={initialArticles[0] || null}
        activeDealsCount={initialPromotions.length}
      />

      {/* Main page content — Editorial Magazine + Store rhythm */}
      <main className="flex-grow">
        {/* 2. Dynamic Hero (Featured Story Today + Live Deal Highlight / Fallback Stories) */}
        <HeroSection
          initialPromotions={initialPromotions}
          initialArticles={initialArticles}
        />

        {/* 3. Flash Sale / ดีลพิเศษวันนี้ (Auto-hides when 0 active deals) */}
        <FlashSaleSection initialPromotions={initialPromotions} />

        {/* 4. US2TH Journal (Latest Sneaker & Streetwear News) */}
        <MagazineSection initialArticles={initialArticles} />

        {/* 5. รีวิว & ส่งมอบจริง (From landing.reviews, with seamless fallback) */}
        <TestimonialsSection initialReviews={initialReviews} />
        {initialReviews.length === 0 && <DeliveredGallery />}

        {/* Sourcing Inquiry Form & OpenChat Community */}
        <InquiryForm />
        <OpenChatBanner />
      </main>

      {/* Bottom operational details & footer */}
      <Footer />

      {/* Sticky Bottom Bar for mobile devices */}
      <StickyMobileBottomBar />
    </div>
  );
}
