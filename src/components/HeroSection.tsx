'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  MessageCircle,
  Send,
  ArrowRight,
  ArrowUpRight,
  ShieldCheck,
  X,
  Timer,
  Clock,
  Flame,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Ruler,
  Truck,
  ZoomIn,
} from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { isPromotionExpired } from '@/lib/promotionUtils';
import { resolveDealSizeChartUrl } from '@/lib/sizeCharts';
import {
  formatThaiArticleDate,
  getArticleEffectiveDate,
  normalizeCategoryTag,
} from '@/lib/articleUtils';
import { trackEvent } from '@/lib/analytics';
import type { Article } from '@/lib/mockArticles';
import type { ReviewItem } from '@/components/TestimonialsSection';
import type { DeliveryItem } from '@/components/DeliveredGallery';
import SafeImage from '@/components/SafeImage';
import SidebarTieIn from '@/components/SidebarTieIn';

interface Promotion {
  id: number;
  title: string;
  deal_price: string;
  original_price: string | null;
  img_url: string | null;
  gallery_urls?: string[] | null;
  affiliate_url: string | null;
  end_time: string | null;
  is_active: boolean;
  shipping_time: string | null;
  description: string | null;
  sizes: string | null;
  size_chart_url: string | null;
}

function getDealGalleryUrls(deal: Promotion): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];
  if (Array.isArray(deal.gallery_urls)) {
    for (const raw of deal.gallery_urls) {
      const trimmed = typeof raw === 'string' ? raw.trim() : '';
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      urls.push(trimmed);
      if (urls.length >= 6) break;
    }
  }
  return urls;
}

function getDealShowcaseImages(deal: Promotion): string[] {
  const gallery = getDealGalleryUrls(deal);
  if (gallery.length > 0) return gallery;
  const fallback = typeof deal.img_url === 'string' ? deal.img_url.trim() : '';
  return fallback ? [fallback] : [];
}

function formatPriceString(price: string) {
  const clean = price.replace(/[^0-9]/g, '');
  if (!clean) return price;
  return `฿${Number(clean).toLocaleString('th-TH')}`;
}

function computeDiscountPercent(dealPrice: string, originalPrice: string | null): number | null {
  if (!originalPrice) return null;
  const dealNum = Number(dealPrice.replace(/[^0-9]/g, ''));
  const origNum = Number(originalPrice.replace(/[^0-9]/g, ''));
  if (!Number.isFinite(dealNum) || !Number.isFinite(origNum) || dealNum <= 0 || origNum <= dealNum) {
    return null;
  }
  const pct = Math.round(((origNum - dealNum) / origNum) * 100);
  return pct >= 5 && pct <= 95 ? pct : null;
}

function getCountdownLabel(endTimeStr: string | null, nowMs: number): string | null {
  if (!endTimeStr) return null;
  const end = new Date(endTimeStr).getTime();
  if (Number.isNaN(end)) return null;
  const diff = end - nowMs;
  if (diff <= 0) return null;

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / 1000 / 60) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  const pad = (n: number) => String(n).padStart(2, '0');

  return days > 0
    ? `${days} วัน ${pad(hours)}:${pad(mins)}:${pad(secs)}`
    : `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

export default function HeroSection({
  initialPromotions,
  initialArticles,
  initialReviews,
  initialDeliveries,
}: {
  initialPromotions?: Promotion[];
  initialArticles?: Article[];
  initialReviews?: ReviewItem[];
  initialDeliveries?: DeliveryItem[];
}) {
  const [deals, setDeals] = useState<Promotion[]>(initialPromotions || []);
  const [activeDealIndex, setActiveDealIndex] = useState(0);
  const [dealSlideIndex, setDealSlideIndex] = useState(0);
  const [now, setNow] = useState<number>(() => Date.now());
  const [sizeChartModalUrl, setSizeChartModalUrl] = useState<string | null>(null);
  const [sizeChartBroken, setSizeChartBroken] = useState(false);
  const [dealLightbox, setDealLightbox] = useState<{
    images: string[];
    index: number;
    title: string;
  } | null>(null);

  // Deal order copy modal
  const [showDealModal, setShowDealModal] = useState(false);
  const [orderedDealTitle, setOrderedDealTitle] = useState('');
  const [orderedDealPrice, setOrderedDealPrice] = useState('');

  useEffect(() => {
    async function fetchLatestDeals() {
      try {
        const { data, error } = await supabase
          .from('promotions')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(20);
        if (!error && data) {
          setDeals(data as Promotion[]);
        }
      } catch (err) {
        console.error('Error fetching latest deals for Hero:', err);
      }
    }
    fetchLatestDeals();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const activeDeals = useMemo(
    () => deals.filter((deal) => !isPromotionExpired(deal.end_time, now)),
    [deals, now]
  );

  const safeDealIndex =
    activeDeals.length > 0 ? Math.min(activeDealIndex, activeDeals.length - 1) : 0;
  const currentDeal = activeDeals[safeDealIndex] || null;

  const articles = initialArticles || [];
  const featuredStory = articles[0] || null;
  const fallbackStories = articles.slice(1, 4);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (dealLightbox) setDealLightbox(null);
        if (showDealModal) setShowDealModal(false);
        if (sizeChartModalUrl) setSizeChartModalUrl(null);
      } else if (dealLightbox && dealLightbox.images.length > 1) {
        if (e.key === 'ArrowLeft') {
          setDealLightbox((prev) =>
            prev
              ? {
                  ...prev,
                  index: prev.index <= 0 ? prev.images.length - 1 : prev.index - 1,
                }
              : null
          );
        } else if (e.key === 'ArrowRight') {
          setDealLightbox((prev) =>
            prev
              ? {
                  ...prev,
                  index: prev.index >= prev.images.length - 1 ? 0 : prev.index + 1,
                }
              : null
          );
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showDealModal, sizeChartModalUrl, dealLightbox]);

  const handleOrderDeal = (deal: Promotion) => {
    trackEvent('click_flashsale_deal', {
      deal_id: deal.id,
      deal_title: deal.title,
      deal_price: deal.deal_price,
      source: 'hero_highlight',
    });

    const text = `สวัสดีครับ สนใจสั่งซื้อสินค้าดีลโปรโมชั่นนี้ครับ:\n\n${deal.title}\nราคาพิเศษ: ${deal.deal_price}\n${deal.sizes ? `ไซส์: ${deal.sizes}\n` : ''}${deal.shipping_time ? `ระยะเวลาจัดส่ง: ${deal.shipping_time}\n` : ''}`;
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setOrderedDealTitle(deal.title);
        setOrderedDealPrice(deal.deal_price);
        setShowDealModal(true);
      })
      .catch((err) => {
        console.error('Failed to copy deal text:', err);
      });
  };

  return (
    <section className="relative w-full bg-[var(--surface-cream)] border-b border-[var(--border-warm)] text-[var(--ink-primary)] overflow-x-hidden pt-4 sm:pt-5 pb-3.5 sm:pb-4">
      <div className="max-w-[1480px] mx-auto px-4 sm:px-5 lg:px-6 space-y-4 sm:space-y-5">
        {/* Airy Luxury Editorial Positioning Strip + Primary CTAs */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3.5 border-b border-[#E5E2DA] pb-3.5 sm:pb-4">
          <div className="min-w-0 text-left space-y-2.5">
            <div className="inline-flex items-center gap-2 text-sm font-mono font-semibold text-[#1A3A2B] uppercase tracking-[0.04em]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1A3A2B] shrink-0" />
              <span>US2TH DAILY EDITION • GLOBAL SOURCING</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-[40px] font-bold tracking-tight text-[#111111] leading-[1.22] font-heading break-words">
              ข่าวสนีกเกอร์อัปเดตทุกวัน &amp; ดีลนำเข้าของแท้ 100%
            </h1>
            <p className="text-sm sm:text-base text-[#4A4A4A] max-w-2xl leading-relaxed font-sans">
              ฝากสั่งซื้อสนีกเกอร์ไซส์ใหญ่ สตรีทแวร์ และของสะสมจาก USA / JP / EU / UK ราคาเหมาจ่ายเบ็ดเสร็จ จบที่หน้าบ้าน ไม่มีบวกเพิ่ม
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <a
              href="#inquiry"
              className="min-h-[48px] px-6 bg-[#151715] hover:bg-[#000000] text-white text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-all font-heading tracking-wide tactile-btn"
            >
              <span>ฝากหาของ / เช็คราคาฟรี</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </a>
            <a
              href="https://lin.ee/ByS27YW"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackEvent('click_social_contact', {
                  channel: 'line_oa',
                  location: 'hero_top',
                })
              }
              className="min-h-[48px] px-6 bg-[#1A3A2B] hover:bg-[#132B20] text-white text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-all font-heading tracking-wide tactile-btn"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>ทักแชท LINE OA</span>
            </a>
          </div>
        </div>

        {/* Dynamic Asymmetric Magazine Hero Grid (Left: Hero 7 cols | Right: Deals or LATEST + Tie-in 5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* LEFT (7 cols): Featured Story Today (Balanced 520px on Desktop for symmetry) */}
          {featuredStory && (
            <Link
              href={`/journal/${featuredStory.slug}`}
              className="lg:col-span-7 group relative block overflow-hidden rounded-sm bg-[var(--surface-dark-olive)] min-w-0 text-left"
            >
              <div className="relative w-full aspect-[16/10] lg:aspect-auto lg:h-[556px] overflow-hidden bg-[var(--surface-dark-card)]">
                <SafeImage
                  src={featuredStory.img_url}
                  alt={featuredStory.title}
                  fetchPriority="high"
                  className="block w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] group-active:scale-[1.03]"
                />

                {/* Subtle Editorial Hover Sheen */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-white/[0.06] opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity duration-500"
                />

                {/* Dark Bottom Gradient Overlay for High-Contrast White Typography */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#141712]/90 via-[#141712]/42 to-[#141712]/10"
                />

                {/* Top Left Badges */}
                <div className="absolute top-3.5 left-3.5 sm:top-5 sm:left-5 flex flex-wrap items-center gap-2 z-10">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none bg-[var(--brand-olive)] text-white text-sm font-mono font-bold uppercase tracking-[0.04em] shadow-xs">
                    <Flame className="w-3.5 h-3.5" />
                    UPDATED TODAY
                  </span>
                  <span className="px-2.5 py-1 rounded-none bg-[#141712]/80 backdrop-blur-xs border border-white/15 text-[#F5F3EE] text-sm font-mono font-semibold uppercase tracking-[0.04em]">
                    {normalizeCategoryTag(featuredStory.category)}
                  </span>
                </div>

                {/* Bottom Overlay Title + Meta + Read CTA */}
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 lg:p-7 z-10 flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#F5F3EE]/90 font-sans">
                    <span>
                      {formatThaiArticleDate(
                        getArticleEffectiveDate(featuredStory),
                        featuredStory.date
                      )}
                    </span>
                    <span className="text-white/45" aria-hidden="true">
                      •
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#D3DFB9]" />
                      {featuredStory.read_time || '4 min read'}
                    </span>
                  </div>

                  <h2 className="text-lg sm:text-2xl lg:text-[28px] font-bold !text-[#F5F3EE] leading-[1.3] font-heading line-clamp-3 break-words">
                    {featuredStory.title}
                  </h2>

                  <div className="pt-1 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-white/15 group-hover:bg-[var(--brand-olive)] backdrop-blur-xs border border-white/25 group-hover:border-[var(--brand-olive)] text-white text-sm font-bold font-heading transition-colors">
                      <span>อ่านต่อ</span>
                      <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </span>

                    <span className="hidden sm:inline text-sm font-mono font-semibold text-[#F5F3EE]/85 uppercase tracking-[0.04em]">
                      FEATURED STORY
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          )}

          {/* RIGHT (5 cols): Full-Bleed Image Overlay FLASH DEAL Card OR LATEST + Smart Tie-in (matched 556px height) */}
          <div
            id="flashsale"
            className="lg:col-span-5 lg:h-[556px] flex flex-col gap-3 min-w-0 scroll-mt-24"
          >
            {currentDeal ? (
              (() => {
                const countdown = getCountdownLabel(currentDeal.end_time, now);
                const sizeChartUrl = resolveDealSizeChartUrl(currentDeal);
                const discountPct = computeDiscountPercent(
                  currentDeal.deal_price,
                  currentDeal.original_price
                );
                const showcaseImages = getDealShowcaseImages(currentDeal);
                const safeSlideIndex =
                  showcaseImages.length > 0
                    ? Math.min(dealSlideIndex, showcaseImages.length - 1)
                    : 0;
                const openLightboxAt = (idx: number) => {
                  if (showcaseImages.length === 0) return;
                  setDealLightbox({
                    images: showcaseImages,
                    index: Math.min(Math.max(0, idx), showcaseImages.length - 1),
                    title: currentDeal.title,
                  });
                };

                return (
                  <div className="p-[2.5px] rounded-xl bg-gradient-to-br from-amber-300 via-orange-500 to-red-600 flash-deal-frame flex-1 flex flex-col min-h-0">
                    <article className="relative rounded-[9.5px] overflow-hidden bg-[#0D0F16] text-white flex flex-col flex-1 lg:h-full text-left">
                      {/* TOP BAR: Prominent FLASH DEAL Badge (Left) + Ad Countdown Timer (Right) */}
                      <div className="relative z-20 px-3 py-2 bg-[#090B11] border-b border-amber-400/25 flex flex-wrap items-center justify-between gap-1.5 shrink-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gradient-to-r from-red-600 via-rose-600 to-orange-500 border border-amber-300/60 text-white text-[11px] sm:text-xs font-heading font-extrabold tracking-wide shrink-0 shadow-md flash-deal-badge-pulse">
                            <span className="relative flex h-2 w-2 shrink-0">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-200 opacity-95" />
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                            </span>
                            <span>⚡ FLASH DEAL • ดีลด่วนพิเศษ</span>
                          </span>

                          {activeDeals.length > 1 && (
                            <div className="inline-flex items-center gap-0.5 bg-white/10 border border-white/20 rounded-full px-1.5 py-0.5 text-[11px] font-mono font-bold text-white shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveDealIndex((prev) =>
                                    prev <= 0 ? activeDeals.length - 1 : prev - 1
                                  );
                                  setDealSlideIndex(0);
                                }}
                                className="p-0.5 hover:text-amber-300 transition-colors cursor-pointer"
                                aria-label="ดีลก่อนหน้า"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              <span>
                                {safeDealIndex + 1}/{activeDeals.length}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveDealIndex((prev) =>
                                    prev >= activeDeals.length - 1 ? 0 : prev + 1
                                  );
                                  setDealSlideIndex(0);
                                }}
                                className="p-0.5 hover:text-amber-300 transition-colors cursor-pointer"
                                aria-label="ดีลถัดไป"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {countdown && (
                            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#121520] border border-amber-400/80 text-amber-300 text-[11px] sm:text-xs font-mono font-black tracking-tight shadow-sm">
                              <Timer className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                              <span>⚡ สิ้นสุดใน {countdown}</span>
                            </div>
                          )}

                          {currentDeal.affiliate_url && (
                            <a
                              href={currentDeal.affiliate_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() =>
                                trackEvent('click_flashsale_deal', {
                                  deal_id: currentDeal.id,
                                  deal_title: currentDeal.title,
                                  deal_price: currentDeal.deal_price,
                                  source: 'hero_external_post',
                                })
                              }
                              title="ดูโพสต์ต้นฉบับบน Facebook"
                              className="w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 text-white/90 hover:text-white flex items-center justify-center transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </div>

                      {/* UPPER SHOWCASE ZONE: Real Product Photos (`gallery_urls`, or `img_url` fallback) — Unobstructed */}
                      <div className="relative z-10 w-full h-[230px] sm:h-[250px] lg:h-[244px] bg-[#131620] p-2 shrink-0 border-b border-white/10">
                        {showcaseImages.length <= 1 ? (
                          /* 1 Image: Full Showcase Frame */
                          <button
                            type="button"
                            onClick={() => openLightboxAt(0)}
                            className="group/photo relative w-full h-full rounded-lg overflow-hidden bg-[#1B1F2E] border border-white/10 block cursor-zoom-in"
                            aria-label={`ดูรูปสินค้า ${currentDeal.title} ขนาดใหญ่`}
                          >
                            <SafeImage
                              src={showcaseImages[0] || null}
                              alt={currentDeal.title}
                              loading="eager"
                              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover/photo:scale-[1.04]"
                            />
                            <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-md bg-black/70 backdrop-blur-xs border border-white/25 text-white text-[11px] font-heading font-semibold inline-flex items-center gap-1 opacity-90 group-hover/photo:opacity-100 transition-opacity">
                              <ZoomIn className="w-3.5 h-3.5 text-amber-300" />
                              <span>คลิกดูรูปใหญ่</span>
                            </span>
                          </button>
                        ) : showcaseImages.length === 2 ? (
                          /* 2 Images: Clean Side-by-Side Split */
                          <div className="grid grid-cols-2 gap-2 w-full h-full">
                            {showcaseImages.map((imgUrl, idx) => (
                              <button
                                key={`${imgUrl}-${idx}`}
                                type="button"
                                onClick={() => openLightboxAt(idx)}
                                className="group/photo relative w-full h-full rounded-lg overflow-hidden bg-[#1B1F2E] border border-white/10 block cursor-zoom-in"
                                aria-label={`ดูรูปสินค้าที่ ${idx + 1} ขนาดใหญ่`}
                              >
                                <SafeImage
                                  src={imgUrl}
                                  alt={`${currentDeal.title} มุมที่ ${idx + 1}`}
                                  loading="eager"
                                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover/photo:scale-[1.05]"
                                />
                                <span className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-md bg-black/65 backdrop-blur-xs border border-white/25 text-white flex items-center justify-center opacity-85 group-hover/photo:opacity-100 transition-opacity">
                                  <ZoomIn className="w-3.5 h-3.5 text-amber-300" />
                                </span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          /* 3–6 Images: Interactive Slide Carousel with < > & Dot Indicators */
                          <div className="relative w-full h-full rounded-lg overflow-hidden bg-[#1B1F2E] border border-white/10 group/photo">
                            <button
                              type="button"
                              onClick={() => openLightboxAt(safeSlideIndex)}
                              className="w-full h-full block cursor-zoom-in"
                              aria-label={`ดูรูปสินค้าที่ ${safeSlideIndex + 1} จาก ${showcaseImages.length} ขนาดใหญ่`}
                            >
                              <SafeImage
                                src={showcaseImages[safeSlideIndex]}
                                alt={`${currentDeal.title} มุมที่ ${safeSlideIndex + 1}`}
                                loading="eager"
                                className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover/photo:scale-[1.04]"
                              />
                            </button>

                            {/* Slide Counter Pill */}
                            <span className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-xs border border-white/20 text-white text-[11px] font-mono font-bold">
                              {safeSlideIndex + 1} / {showcaseImages.length}
                            </span>

                            {/* Zoom Hint Pill */}
                            <button
                              type="button"
                              onClick={() => openLightboxAt(safeSlideIndex)}
                              className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/70 hover:bg-black/90 backdrop-blur-xs border border-white/20 text-white text-[11px] font-heading font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <ZoomIn className="w-3 h-3 text-amber-300" />
                              <span>ขยาย</span>
                            </button>

                            {/* Prev / Next Arrows */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDealSlideIndex((prev) =>
                                  prev <= 0 ? showcaseImages.length - 1 : prev - 1
                                );
                              }}
                              aria-label="รูปสินค้าก่อนหน้า"
                              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shadow-md"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDealSlideIndex((prev) =>
                                  prev >= showcaseImages.length - 1 ? 0 : prev + 1
                                );
                              }}
                              aria-label="รูปสินค้าถัดไป"
                              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shadow-md"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>

                            {/* Dot Indicators */}
                            <div className="absolute bottom-2 inset-x-0 flex items-center justify-center gap-1.5">
                              {showcaseImages.map((_, idx) => (
                                <button
                                  key={`dot-${idx}`}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDealSlideIndex(idx);
                                  }}
                                  aria-label={`ไปยังรูปที่ ${idx + 1}`}
                                  className={`h-2 rounded-full transition-all cursor-pointer ${
                                    idx === safeSlideIndex
                                      ? 'w-5 bg-amber-400 shadow-xs'
                                      : 'w-2 bg-white/55 hover:bg-white/85'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* LOWER INFO ZONE: Subtle Cover Image Background + Dark Overlay + Title/Price/Sizes */}
                      <div className="relative flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
                        {/* Subtle Cover Background (`img_url`) with Dark Overlay */}
                        {currentDeal.img_url && (
                          <SafeImage
                            src={currentDeal.img_url}
                            alt=""
                            aria-hidden="true"
                            loading="lazy"
                            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-25 scale-105 blur-[2px]"
                          />
                        )}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0E1017]/88 via-[#0D0F16]/92 to-[#090B11]/98"
                        />

                        <div className="relative z-10 px-4 py-3 flex flex-col justify-between flex-1 gap-1.5 min-w-0">
                          {/* Promo / Shipping / Authenticity Pills */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-400 text-[#111111] text-[10px] sm:text-[11px] font-heading font-extrabold tracking-wide shadow-xs">
                              ลดพิเศษ! ด่วนจำกัดเวลา
                            </span>
                            {currentDeal.shipping_time && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-amber-400/40 text-amber-200 text-[11px] font-semibold">
                                <Truck className="w-3 h-3 text-amber-300 shrink-0" />
                                <span className="truncate max-w-[195px]">
                                  {currentDeal.shipping_time}
                                </span>
                              </span>
                            )}
                          </div>

                          {/* Product Title & Short Description */}
                          <div className="space-y-0.5">
                            <h3 className="text-base sm:text-[17px] font-bold !text-white leading-snug line-clamp-2 font-heading break-words">
                              {currentDeal.title}
                            </h3>
                            {currentDeal.description && (
                              <p className="text-xs text-white/75 line-clamp-1 font-sans">
                                {currentDeal.description}
                              </p>
                            )}
                          </div>

                          {/* High-Impact Deal Price Block ("เหลือแค่เพียง ฿X,XXX" + "ส่งฟรี! ทั่วไทย" + Original Price & Discount %) */}
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-xs sm:text-sm font-bold text-amber-200 font-heading">
                                  เหลือแค่เพียง
                                </span>
                                <span className="text-2xl sm:text-[32px] font-black text-amber-300 font-mono leading-none tracking-tight drop-shadow-[0_2px_10px_rgba(251,191,36,0.35)]">
                                  {formatPriceString(currentDeal.deal_price)}
                                </span>
                              </div>

                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500 border border-emerald-300/70 text-white text-[11px] font-heading font-extrabold tracking-wide shadow-sm">
                                ส่งฟรี! ทั่วไทย
                              </span>
                            </div>

                            {currentDeal.original_price && (
                              <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                                <span className="text-white/70 line-through">
                                  ปกติ {formatPriceString(currentDeal.original_price)}
                                </span>
                                {discountPct !== null && (
                                  <>
                                    <span className="text-white/40">·</span>
                                    <span className="px-2 py-0.5 rounded bg-rose-600/90 text-white font-heading font-extrabold text-[11px]">
                                      ลดกว่า {discountPct}%
                                    </span>
                                  </>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Sizes (Clean row — no thumbnails beside sizes) */}
                          {currentDeal.sizes && (
                            <p className="text-xs text-white/95 font-sans line-clamp-1">
                              <span className="text-white/65 font-medium">ไซส์ที่มี: </span>
                              <span className="font-semibold">{currentDeal.sizes}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Compact Action Strip Flush at Bottom Edge */}
                      <div className="relative z-10 bg-[#080A0F] border-t border-amber-400/25 px-3 py-2.5 flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOrderDeal(currentDeal)}
                          className="flash-cta-shimmer flex-1 min-h-[44px] px-4 bg-gradient-to-r from-amber-400 via-orange-500 to-red-600 hover:from-amber-300 hover:via-orange-400 hover:to-red-500 text-white text-sm sm:text-[15px] font-extrabold rounded-lg flex items-center justify-center gap-1.5 transition-all font-heading tracking-wide cursor-pointer tactile-btn shadow-[0_10px_24px_-6px_rgba(239,68,68,0.75)] [text-shadow:0_1px_2px_rgba(0,0,0,0.35)]"
                        >
                          <span>⚡ ฝากสั่งซื้อดีลนี้ด่วน</span>
                          <ArrowRight className="w-4 h-4 shrink-0" />
                        </button>

                        {sizeChartUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setSizeChartBroken(false);
                              setSizeChartModalUrl(sizeChartUrl);
                            }}
                            className="min-h-[44px] px-3.5 bg-white/12 hover:bg-white/22 border border-white/25 text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer font-heading shrink-0 tactile-btn"
                          >
                            <Ruler className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                            <span>ดูตารางไซส์</span>
                          </button>
                        )}
                      </div>
                    </article>
                  </div>
                );
              })()
            ) : (
              /* Fallback when no active Flash Sale deals today: Compact LATEST list + Adaptive Smart Tie-in */
              <div className="bg-[#FAF9F6] rounded-sm p-5 flex flex-col h-full justify-between gap-3.5 flex-1 min-w-0 overflow-hidden">
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2 pb-2.5 mb-1 border-b border-[var(--ink-primary)]/12">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full bg-[var(--brand-olive)] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-mono font-bold text-[var(--ink-primary)] uppercase tracking-[0.04em]">
                        LATEST
                      </span>
                      <span className="text-sm text-[#4A4A4A] font-sans truncate">
                        ข่าวอัปเดตล่าสุด
                      </span>
                    </div>
                    <Link
                      href="/journal"
                      className="text-sm font-bold text-[var(--brand-olive)] hover:text-[var(--brand-olive-hover)] inline-flex items-center gap-0.5 font-heading shrink-0 whitespace-nowrap"
                    >
                      <span>ทั้งหมด</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  <div className="divide-y divide-[var(--border-warm)]/65">
                    {fallbackStories.map((story) => (
                      <Link
                        key={story.id}
                        href={`/journal/${story.slug}`}
                        className="group flex items-center gap-3.5 py-2.5 first:pt-2.5 last:pb-1 transition-colors min-w-0 text-left"
                      >
                        <div className="relative w-[88px] aspect-[4/3] rounded-none overflow-hidden bg-[var(--surface-cream)] shrink-0">
                          <SafeImage
                            src={story.img_url}
                            alt={story.title}
                            loading="lazy"
                            className="block w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] group-active:scale-[1.03]"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-black/[0.08] opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity duration-500"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
                            <span className="font-mono font-bold uppercase tracking-[0.04em] text-[#1A3A2B]">
                              {normalizeCategoryTag(story.category)}
                            </span>
                            <span className="text-[#C4C0B5]">•</span>
                            <span className="text-[#4A4A4A] font-sans">
                              {formatThaiArticleDate(
                                getArticleEffectiveDate(story),
                                story.date
                              )}
                            </span>
                          </div>
                          <h3 className="text-[15px] sm:text-base font-bold text-[var(--ink-primary)] group-hover:text-[var(--brand-olive)] transition-colors leading-snug line-clamp-2 font-heading break-words">
                            {story.title}
                          </h3>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Desktop-only Adaptive Smart Tie-in Filler (Weekly Digest Sidebar) */}
                <SidebarTieIn
                  reviews={initialReviews}
                  deliveries={initialDeliveries}
                  expanded={fallbackStories.length <= 2}
                  slotSeed={0}
                  forcedMode="newsletter"
                />

                {/* Mobile-only compact journal footer */}
                <div className="flex lg:hidden mt-3 pt-3 border-t border-[var(--border-warm)]/75 items-center justify-between gap-2 text-xs">
                  <span className="text-[var(--ink-muted)] font-sans truncate">
                    อัปเดตข่าวสนีกเกอร์และสตรีทแวร์ทุกเช้า
                  </span>
                  <Link
                    href="/journal"
                    className="font-bold text-[var(--ink-primary)] hover:text-[var(--brand-olive)] inline-flex items-center gap-1 shrink-0 font-heading"
                  >
                    <span>US2TH Journal</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[var(--brand-olive)]" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Airy 3-Pillar Trust Strip (Soft warm surface, no heavy border boxes) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-4">
          <div className="bg-[#FAF9F6] px-4 py-3 rounded-sm flex items-center gap-3 text-left min-w-0">
            <div className="w-9 h-9 rounded-sm bg-[var(--brand-olive-soft)] text-[var(--brand-olive)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold text-[var(--ink-primary)] font-heading leading-snug">
                การันตีของแท้ 100%
              </h3>
              <p className="text-sm text-[#4A4A4A] mt-0.5 leading-relaxed truncate">
                คัดกรองผู้ขายเข้มงวด พบปลอมคืนเงินเต็มจำนวน
              </p>
            </div>
          </div>

          <div className="bg-[#FAF9F6] px-4 py-3 rounded-sm flex items-center gap-3 text-left min-w-0">
            <div className="w-9 h-9 rounded-sm bg-white text-[var(--ink-primary)] flex items-center justify-center font-mono font-black shrink-0">
              ฿
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold text-[var(--ink-primary)] font-heading leading-snug">
                ราคาเหมาจ่ายเบ็ดเสร็จ
              </h3>
              <p className="text-sm text-[#4A4A4A] mt-0.5 leading-relaxed truncate">
                จบที่หน้าบ้านยอดเดียว ไม่มีบวกเพิ่มภายหลัง
              </p>
            </div>
          </div>

          <div className="bg-[#FAF9F6] px-4 py-3 rounded-sm flex items-center gap-3 text-left min-w-0">
            <div className="w-9 h-9 rounded-sm bg-white text-[var(--ink-primary)] flex items-center justify-center text-sm shrink-0">
              ✈️
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold text-[var(--ink-primary)] font-heading leading-snug">
                สั่งได้ทั่วโลก (USA / JP / EU / UK)
              </h3>
              <p className="text-sm text-[#4A4A4A] mt-0.5 leading-relaxed truncate">
                รอบบินตรงถึงไทยสม่ำเสมอ พร้อมอัปเดตสถานะ
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Deal Order Modal */}
      {showDealModal && (
        <div
          onClick={() => setShowDealModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141712]/65 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#FDFCF9] border border-[var(--border-warm)] p-6 sm:p-8 rounded-2xl shadow-xl relative text-left font-sans text-[var(--ink-primary)]"
          >
            <button
              type="button"
              onClick={() => setShowDealModal(false)}
              className="absolute top-5 right-5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] p-1.5 transition-colors cursor-pointer"
              aria-label="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-5">
              <div>
                <span className="text-xs text-[var(--brand-olive)] font-bold uppercase tracking-wider block mb-1">
                  สั่งซื้อดีลพิเศษ
                </span>
                <h3 className="text-xl font-bold text-[var(--ink-primary)] font-heading">
                  คัดลอกรายละเอียดดีลสำเร็จ
                </h3>
              </div>

              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                ระบบได้คัดลอกข้อมูลดีลส่วนลดนี้ลงคลิปบอร์ดแล้ว ทักแชทคุยกับแอดมินเพื่อจองสั่งซื้อได้ทันทีครับ:
              </p>

              <div className="bg-[var(--surface-cream)] border border-[var(--border-warm)] p-4 rounded-xl text-sm space-y-1 font-sans">
                <span className="text-[var(--ink-muted)] block font-medium">รายการดีล:</span>
                <div className="text-[var(--ink-primary)] font-bold text-base break-words">
                  {orderedDealTitle}
                </div>
                <div className="text-[var(--brand-olive)] font-mono font-bold text-lg">
                  {orderedDealPrice}
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-2">
                <a
                  href="https://lin.ee/ByS27YW"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShowDealModal(false)}
                  className="w-full h-12 bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-2xs font-heading tracking-wide uppercase tactile-btn"
                >
                  <MessageCircle className="w-5 h-5" />
                  ส่งดีลสั่งซื้อทาง LINE OA
                </a>
                <a
                  href="https://m.me/us2th"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShowDealModal(false)}
                  className="w-full h-12 bg-[#FDFCF9] hover:bg-[var(--brand-olive-soft)] border border-[var(--border-warm)] text-[var(--ink-primary)] text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-all font-heading tracking-wide uppercase tactile-btn"
                >
                  <Send className="w-4 h-4 text-[var(--ink-muted)]" />
                  ส่งดีลสั่งซื้อทาง Messenger
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Deal Gallery Lightbox Modal (Full-Screen Unobstructed Image Viewer) */}
      {dealLightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`ดูรูปภาพสินค้า ${dealLightbox.title}`}
          onClick={() => setDealLightbox(null)}
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex flex-col items-center justify-between p-4 sm:p-6"
        >
          {/* Top Bar: Title + Counter + Close */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl flex items-center justify-between gap-3 text-white"
          >
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-bold !text-white font-heading truncate">
                {dealLightbox.title}
              </p>
              <p className="text-xs font-mono text-amber-300 font-semibold">
                รูปที่ {dealLightbox.index + 1} / {dealLightbox.images.length}
                {dealLightbox.images.length > 1 ? ' • ใช้ลูกศรซ้าย-ขวา หรือ Esc เพื่อปิด' : ' • กด Esc หรือคลิกพื้นที่ว่างเพื่อปิด'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDealLightbox(null)}
              aria-label="ปิดหน้าต่างดูรูปใหญ่"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Center Image + Left/Right Controls */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex-1 w-full max-w-5xl flex items-center justify-center my-3 min-h-0"
          >
            {dealLightbox.images.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setDealLightbox((prev) =>
                    prev
                      ? {
                          ...prev,
                          index:
                            prev.index <= 0 ? prev.images.length - 1 : prev.index - 1,
                        }
                      : null
                  )
                }
                aria-label="รูปก่อนหน้า"
                className="absolute left-1 sm:left-3 z-10 w-11 h-11 rounded-full bg-black/70 hover:bg-black/90 border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shadow-lg"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={dealLightbox.images[dealLightbox.index]}
              alt={`${dealLightbox.title} ภาพที่ ${dealLightbox.index + 1}`}
              className="max-h-[74vh] max-w-full w-auto h-auto object-contain rounded-xl shadow-2xl select-none"
            />

            {dealLightbox.images.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setDealLightbox((prev) =>
                    prev
                      ? {
                          ...prev,
                          index:
                            prev.index >= prev.images.length - 1 ? 0 : prev.index + 1,
                        }
                      : null
                  )
                }
                aria-label="รูปถัดไป"
                className="absolute right-1 sm:right-3 z-10 w-11 h-11 rounded-full bg-black/70 hover:bg-black/90 border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shadow-lg"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          {/* Bottom Thumbnail Strip */}
          {dealLightbox.images.length > 1 ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center gap-2 overflow-x-auto max-w-full py-1 px-2"
            >
              {dealLightbox.images.map((url, idx) => (
                <button
                  key={`${url}-lb-${idx}`}
                  type="button"
                  onClick={() =>
                    setDealLightbox((prev) => (prev ? { ...prev, index: idx } : null))
                  }
                  className={`w-14 h-14 rounded-lg overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                    idx === dealLightbox.index
                      ? 'border-amber-400 scale-105 shadow-md'
                      : 'border-white/30 opacity-65 hover:opacity-100'
                  }`}
                >
                  <SafeImage
                    src={url}
                    alt={`Thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          ) : (
            <div className="h-2" />
          )}
        </div>
      )}

      {/* Brand Size Chart Modal */}
      {sizeChartModalUrl && (
        <div
          onClick={() => setSizeChartModalUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141712]/65 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#FDFCF9] border border-[var(--border-warm)] rounded-2xl p-5 shadow-2xl relative"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-warm)] pb-3 mb-4">
              <span className="text-sm font-bold text-[var(--ink-primary)] uppercase tracking-wider font-heading">
                ตารางเทียบขนาดมาตรฐาน (SIZE CHART)
              </span>
              <button
                type="button"
                onClick={() => setSizeChartModalUrl(null)}
                className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] p-1.5 transition-colors cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="w-full max-h-[75vh] overflow-auto rounded-xl bg-white border border-[var(--border-warm)]">
              {sizeChartBroken ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-[var(--ink-muted)]">
                    ไม่สามารถโหลดรูปตารางไซส์ได้ในขณะนี้
                  </p>
                  <a
                    href="https://lin.ee/ByS27YW"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 h-11 bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-sm font-bold rounded-xl transition-all font-heading"
                  >
                    <MessageCircle className="w-4 h-4" />
                    สอบถามไซส์กับแอดมินทาง LINE
                  </a>
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sizeChartModalUrl}
                  alt="Brand Size Chart"
                  fetchPriority="low"
                  onError={() => setSizeChartBroken(true)}
                  className="w-full h-auto object-contain mx-auto"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
