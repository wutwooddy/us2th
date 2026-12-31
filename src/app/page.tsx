import React from 'react';
import { supabase } from '@/lib/supabaseClient';
import { isPromotionExpired } from '@/lib/promotionUtils';
import {
  isArticlePublished,
  isMissingScheduleColumnError,
  sortArticlesByEffectiveDate,
} from '@/lib/articleUtils';
import {
  buildEventPopupScheduleOrFilter,
  isEventPopupLive,
  isMissingPopupsTableError,
  type EventPopupRecord,
} from '@/lib/eventPopupUtils';
import { mockArticles, Article } from '@/lib/mockArticles';
import SafetyBanner from '@/components/SafetyBanner';
import EventPopup from '@/components/EventPopup';
import Header from '@/components/Header';
import LiveTickerBar from '@/components/LiveTickerBar';
import HeroSection from '@/components/HeroSection';
import FlashSaleSection from '@/components/FlashSaleSection';
import DeliveredGallery, { type DeliveryItem } from '@/components/DeliveredGallery';
import TestimonialsSection, { type ReviewItem } from '@/components/TestimonialsSection';
import MagazineSection from '@/components/MagazineSection';
import OpenChatBanner from '@/components/OpenChatBanner';
import InquiryForm from '@/components/InquiryForm';
import NewsletterSignup from '@/components/NewsletterSignup';
import StickyMobileBottomBar from '@/components/StickyMobileBottomBar';
import Footer from '@/components/Footer';

export const revalidate = 60;

export default async function Home() {
  let initialPromotions: NonNullable<
    React.ComponentProps<typeof HeroSection>['initialPromotions']
  > = [];
  let initialArticles: Article[] = [];
  let initialReviews: ReviewItem[] = [];
  let initialDeliveries: DeliveryItem[] = [];
  let initialEventPopup: EventPopupRecord | null = null;

  try {
    const now = new Date();
    const nowIso = now.toISOString();
    const nowMs = now.getTime();

    const [promosRes, articlesRes, reviewsRes, deliveriesRes, popupsRes] = await Promise.all([
      supabase
        .from('promotions')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('articles')
        .select('*')
        .eq('status', 'published')
        .or(`published_at.is.null,published_at.lte.${nowIso}`)
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('reviews')
        .select('*')
        .eq('is_visible', true)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(12),
      supabase
        .from('deliveries')
        .select('*')
        .eq('is_visible', true)
        .order('sort_order', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false })
        .limit(60),
      supabase
        .from('event_popups')
        .select('*')
        .eq('is_active', true)
        .or(buildEventPopupScheduleOrFilter(nowIso))
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    if (!promosRes.error && promosRes.data) {
      initialPromotions = promosRes.data.filter(
        (deal) => !isPromotionExpired(deal.end_time)
      );
    }

    if (!articlesRes.error && articlesRes.data && articlesRes.data.length > 0) {
      initialArticles = sortArticlesByEffectiveDate(
        (articlesRes.data as Article[]).filter((article) =>
          isArticlePublished(article, nowMs)
        )
      ).slice(0, 17);
    } else if (isMissingScheduleColumnError(articlesRes.error)) {
      const fallbackArticles = await supabase
        .from('articles')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30);
      if (!fallbackArticles.error && fallbackArticles.data && fallbackArticles.data.length > 0) {
        initialArticles = sortArticlesByEffectiveDate(
          (fallbackArticles.data as Article[]).filter((article) =>
            isArticlePublished(article, nowMs)
          )
        ).slice(0, 17);
      }
    }

    // Gracefully fallback if landing.reviews / landing.deliveries tables are empty or not yet created
    if (!reviewsRes.error && reviewsRes.data && reviewsRes.data.length > 0) {
      initialReviews = reviewsRes.data as ReviewItem[];
    }

    if (!deliveriesRes.error && deliveriesRes.data && deliveriesRes.data.length > 0) {
      initialDeliveries = deliveriesRes.data as DeliveryItem[];
    } else if (deliveriesRes.error && /sort_order/i.test(deliveriesRes.error.message || '')) {
      const fallbackDeliveries = await supabase
        .from('deliveries')
        .select('*')
        .eq('is_visible', true)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(60);
      if (!fallbackDeliveries.error && fallbackDeliveries.data && fallbackDeliveries.data.length > 0) {
        initialDeliveries = fallbackDeliveries.data as DeliveryItem[];
      }
    }

    // Gracefully fallback if landing.event_popups table is not yet created
    if (!popupsRes.error && popupsRes.data && popupsRes.data.length > 0) {
      const liveMatch = (popupsRes.data as EventPopupRecord[]).find((row) =>
        isEventPopupLive(row, nowMs)
      );
      initialEventPopup = liveMatch || null;
    } else if (popupsRes.error && !isMissingPopupsTableError(popupsRes.error)) {
      console.error('Error prefetching event_popups:', popupsRes.error.message);
    }
  } catch (err) {
    console.error('Error prefetching homepage data from Supabase:', err);
  }

  if (initialArticles.length === 0) {
    initialArticles = mockArticles;
  }

  return (
    <div className="flex flex-col min-h-screen bg-[var(--surface-cream)] text-[var(--ink-primary)] font-sans overflow-x-hidden selection:bg-[var(--brand-olive)] selection:text-[var(--surface-cream)] antialiased">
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
          initialReviews={initialReviews}
          initialDeliveries={initialDeliveries}
        />

        {/* 3. Flash Sale / ดีลพิเศษวันนี้ (Auto-hides when 0 active deals) */}
        <FlashSaleSection initialPromotions={initialPromotions} />

        {/* 4. US2TH Journal (Latest Sneaker & Streetwear News) */}
        <MagazineSection
          initialArticles={initialArticles}
          initialReviews={initialReviews}
          initialDeliveries={initialDeliveries}
        />

        {/* 5. ประวัติการส่งมอบจริง / ผลงานจัดส่งล่าสุด (from landing.deliveries) */}
        <DeliveredGallery initialDeliveries={initialDeliveries} />

        {/* 6. เสียงตอบรับจากลูกค้าจริง (from landing.reviews) */}
        <TestimonialsSection initialReviews={initialReviews} />

        {/* Sourcing Inquiry Form, OpenChat Community & Weekly Digest Banner */}
        <InquiryForm />
        <OpenChatBanner />

        <section
          aria-label="สมัครรับข่าวสาร US2TH Weekly Digest"
          className="w-full bg-[var(--surface-cream)] pb-10 sm:pb-14 px-4 sm:px-6 lg:px-8"
        >
          <div className="max-w-[1400px] mx-auto">
            <NewsletterSignup variant="banner" />
          </div>
        </section>
      </main>

      {/* Bottom operational details & footer */}
      <Footer />

      {/* Sticky Bottom Bar for mobile devices */}
      <StickyMobileBottomBar />

      {/* Special Event / Holiday Pop-up (Homepage only, Query-time Scheduled) */}
      <EventPopup initialPopup={initialEventPopup} />
    </div>
  );
}
