import React from 'react';
import { supabase } from '@/lib/supabaseClient';
import { isPromotionExpired } from '@/lib/promotionUtils';
import { mockArticles, Article } from '@/lib/mockArticles';
import SafetyBanner from '@/components/SafetyBanner';
import Header from '@/components/Header';
import HeroSection from '@/components/HeroSection';
import FlashSaleSection from '@/components/FlashSaleSection';
import DeliveredGallery from '@/components/DeliveredGallery';
import TestimonialsSection from '@/components/TestimonialsSection';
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

  try {
    const [promosRes, articlesRes] = await Promise.all([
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
        .limit(10),
    ]);

    if (!promosRes.error && promosRes.data) {
      initialPromotions = promosRes.data.filter(
        (deal) => !isPromotionExpired(deal.end_time, nowMs)
      );
    }

    if (!articlesRes.error && articlesRes.data && articlesRes.data.length > 0) {
      initialArticles = articlesRes.data as Article[];
    }
  } catch (err) {
    console.error('Error prefetching homepage data from Supabase:', err);
  }

  if (initialArticles.length === 0) {
    initialArticles = mockArticles;
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#FBFBFA] text-[#111111] font-sans overflow-x-hidden selection:bg-[#111111] selection:text-white antialiased">
      {/* Scam alert warning banner at the top */}
      <SafetyBanner />

      {/* Main sticky navigation header */}
      <Header />

      {/* Main page content sections — Sales-First hierarchy */}
      <main className="flex-grow">
        <HeroSection initialPromotions={initialPromotions} />
        <FlashSaleSection initialPromotions={initialPromotions} />
        <MagazineSection initialArticles={initialArticles} />
        <InquiryForm />
        <DeliveredGallery />
        <TestimonialsSection />
        <OpenChatBanner />
      </main>

      {/* Bottom operational details & footer */}
      <Footer />

      {/* Sticky Bottom Bar for mobile devices */}
      <StickyMobileBottomBar />
    </div>
  );
}
