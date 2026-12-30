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
  Zap,
  Flame,
} from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { isPromotionExpired } from '@/lib/promotionUtils';
import { formatThaiArticleDate, normalizeCategoryTag } from '@/lib/articleUtils';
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
  affiliate_url: string | null;
  end_time: string | null;
  is_active: boolean;
  shipping_time: string | null;
  description: string | null;
  sizes: string | null;
  size_chart_url: string | null;
}

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
const SIZE_CHART_BASE_URL = `${SUPABASE_URL}/storage/v1/object/public/assets/sizechart`;

const BRAND_SIZE_CHARTS: Record<string, string> = {
  nike: `${SIZE_CHART_BASE_URL}/nike.jpg`,
  jordan: `${SIZE_CHART_BASE_URL}/nike.jpg`,
  adidas: `${SIZE_CHART_BASE_URL}/adidas.jpg`,
  newbalance: `${SIZE_CHART_BASE_URL}/newbalance.jpg`,
  'new balance': `${SIZE_CHART_BASE_URL}/newbalance.jpg`,
  asics: `${SIZE_CHART_BASE_URL}/asics.jpg`,
  converse: `${SIZE_CHART_BASE_URL}/converse.jpg`,
  diadora: `${SIZE_CHART_BASE_URL}/diadora.jpg`,
  hoka: `${SIZE_CHART_BASE_URL}/hoka.jpg`,
  mizuno: `${SIZE_CHART_BASE_URL}/mizuno.jpg`,
  salomon: `${SIZE_CHART_BASE_URL}/salomon.jpg`,
  vans: `${SIZE_CHART_BASE_URL}/vans.jpg`,
  puma: `${SIZE_CHART_BASE_URL}/puma.jpg`,
  reebok: `${SIZE_CHART_BASE_URL}/reebok.jpg`,
  'on running': `${SIZE_CHART_BASE_URL}/on.jpg`,
  'on cloud': `${SIZE_CHART_BASE_URL}/on.jpg`,
  on: `${SIZE_CHART_BASE_URL}/on.jpg`,
};

function formatPriceString(price: string) {
  const clean = price.replace(/[^0-9]/g, '');
  if (!clean) return price;
  return `฿${Number(clean).toLocaleString('th-TH')}`;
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
  const [now, setNow] = useState<number>(() => Date.now());
  const [sizeChartModalUrl, setSizeChartModalUrl] = useState<string | null>(null);
  const [sizeChartBroken, setSizeChartBroken] = useState(false);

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

  const activeHighlightDeals = useMemo(
    () => deals.filter((deal) => !isPromotionExpired(deal.end_time, now)).slice(0, 2),
    [deals, now]
  );

  const articles = initialArticles || [];
  const featuredStory = articles[0] || null;
  const fallbackStories = articles.slice(1, 4);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDealModal) setShowDealModal(false);
        if (sizeChartModalUrl) setSizeChartModalUrl(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showDealModal, sizeChartModalUrl]);

  const getSizeChartUrl = (deal: Promotion) => {
    if (deal.size_chart_url) return deal.size_chart_url;
    const titleLower = deal.title.toLowerCase();
    const brandsSorted = Object.keys(BRAND_SIZE_CHARTS).sort((a, b) => b.length - a.length);
    for (const brand of brandsSorted) {
      const escapedBrand = brand.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`\\b${escapedBrand}\\b`, 'i');
      if (regex.test(titleLower)) {
        return BRAND_SIZE_CHARTS[brand];
      }
    }
    return null;
  };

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
    <section className="relative w-full bg-[var(--surface-cream)] border-b border-[var(--border-warm)] text-[var(--ink-primary)] overflow-x-hidden pt-6 sm:pt-8 pb-12 sm:pb-16">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        {/* Compact Editorial Positioning Strip + Primary CTAs */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--border-warm)] pb-5">
          <div className="min-w-0 text-left">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold text-[var(--brand-olive)] uppercase tracking-[0.16em] mb-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--brand-olive)]" />
              <span>US2TH DAILY EDITION • GLOBAL SOURCING</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[var(--ink-primary)] leading-[1.25] font-heading break-words">
              ข่าวสนีกเกอร์อัปเดตทุกวัน &amp; ดีลนำเข้าของแท้ 100%
            </h1>
            <p className="text-sm sm:text-base text-[var(--ink-muted)] mt-1.5 max-w-2xl leading-relaxed font-sans">
              ฝากสั่งซื้อสนีกเกอร์ไซส์ใหญ่ สตรีทแวร์ และของสะสมจาก USA / JP / EU / UK ราคาเหมาจ่ายเบ็ดเสร็จ จบที่หน้าบ้าน ไม่มีบวกเพิ่ม
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <a
              href="#inquiry"
              className="min-h-[48px] px-5 bg-[var(--surface-dark-olive)] hover:bg-[#23281F] text-[#F5F3EE] text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all font-heading shadow-2xs tactile-btn"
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
              className="min-h-[48px] px-5 bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all font-heading shadow-2xs tactile-btn"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>ทักแชท LINE OA</span>
            </a>
          </div>
        </div>

        {/* Dynamic Asymmetric Magazine Hero Grid (Left: Hero 7 cols | Right: Deals or LATEST + Tie-in 5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
          {/* LEFT (7 cols): Featured Story Today (Fixed 460px on Desktop for symmetry) */}
          {featuredStory && (
            <Link
              href={`/journal/${featuredStory.slug}`}
              className="lg:col-span-7 group relative block overflow-hidden rounded-sm bg-[var(--surface-dark-olive)] border border-[var(--border-warm)] hover:border-[var(--brand-olive)] transition-colors min-w-0 text-left"
            >
              <div className="relative w-full aspect-[16/10] lg:aspect-auto lg:h-[460px] overflow-hidden bg-[var(--surface-dark-card)]">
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
                <div className="absolute top-3.5 left-3.5 sm:top-5 sm:left-5 flex flex-wrap items-center gap-1.5 z-10">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-none bg-[var(--brand-olive)] text-white text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider shadow-xs">
                    <Flame className="w-3 h-3" />
                    UPDATED TODAY
                  </span>
                  <span className="px-2.5 py-1 rounded-none bg-[#141712]/80 backdrop-blur-xs border border-white/15 text-[#F5F3EE] text-[10px] sm:text-[11px] font-mono font-semibold uppercase tracking-wider">
                    {normalizeCategoryTag(featuredStory.category)}
                  </span>
                </div>

                {/* Bottom Overlay Title + Meta + Read CTA */}
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 lg:p-7 z-10 flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs text-[#F5F3EE]/85 font-sans">
                    <span>{formatThaiArticleDate(featuredStory.created_at, featuredStory.date)}</span>
                    <span className="text-white/40" aria-hidden="true">
                      •
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#C5D1AB]" />
                      {featuredStory.read_time || '4 min read'}
                    </span>
                  </div>

                  <h2 className="text-lg sm:text-2xl lg:text-[28px] font-bold !text-[#F5F3EE] leading-[1.3] font-heading line-clamp-3 break-words">
                    {featuredStory.title}
                  </h2>

                  <div className="pt-1 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-white/15 group-hover:bg-[var(--brand-olive)] backdrop-blur-xs border border-white/25 group-hover:border-[var(--brand-olive)] text-white text-xs sm:text-sm font-bold font-heading transition-colors">
                      <span>อ่านต่อ</span>
                      <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </span>

                    <span className="hidden sm:inline text-[11px] font-mono font-semibold text-[#F5F3EE]/75 uppercase tracking-wider">
                      FEATURED STORY
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          )}

          {/* RIGHT (5 cols): Live Deal Highlight (1–2 active deals) OR LATEST + Smart Tie-in (matched 460px height) */}
          <div className="lg:col-span-5 lg:h-[460px] flex flex-col gap-3 min-w-0">
            {activeHighlightDeals.length > 0 ? (
              <>
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[var(--ink-primary)] uppercase tracking-wider">
                    <Zap className="w-4 h-4 text-[var(--brand-olive)]" />
                    LIVE DEAL HIGHLIGHT
                  </span>
                  <a
                    href="#flashsale"
                    className="text-xs font-bold text-[var(--brand-olive)] hover:text-[var(--brand-olive-hover)] inline-flex items-center gap-1 font-heading"
                  >
                    <span>ดูดีลทั้งหมด</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="flex flex-col gap-4 flex-1">
                  {activeHighlightDeals.map((deal) => {
                    const countdown = getCountdownLabel(deal.end_time, now);
                    const sizeChartUrl = getSizeChartUrl(deal);
                    const isSingle = activeHighlightDeals.length === 1;

                    return (
                      <div
                        key={deal.id}
                        className="group bg-[#FDFCF9] border border-[var(--border-warm)] hover:border-[var(--brand-olive)] rounded-sm p-4 sm:p-5 flex flex-col justify-between gap-3.5 flex-1 transition-colors min-w-0 text-left"
                      >
                        <div
                          className={`flex gap-3.5 min-w-0 ${
                            isSingle ? 'flex-col' : 'flex-row items-start'
                          }`}
                        >
                          <div
                            className={`relative rounded-none overflow-hidden bg-[var(--surface-cream)] border border-[var(--border-warm)] shrink-0 ${
                              isSingle ? 'w-full aspect-[16/10] lg:h-[200px]' : 'w-28 aspect-[4/3]'
                            }`}
                          >
                            <SafeImage
                              src={deal.img_url}
                              alt={deal.title}
                              loading="lazy"
                              className="block w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                            />
                            {countdown && isSingle && (
                              <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-none bg-[var(--surface-dark-olive)] text-[#F5F3EE] text-[11px] font-mono font-bold">
                                <Timer className="w-3.5 h-3.5 text-[#C5D1AB]" />
                                {countdown}
                              </span>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1.5">
                            {countdown && !isSingle && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--surface-dark-olive)] text-[#F5F3EE] text-[10px] font-mono font-bold">
                                <Timer className="w-3 h-3 text-[#C5D1AB]" />
                                {countdown}
                              </span>
                            )}

                            <h3 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] leading-snug line-clamp-2 font-heading break-words">
                              {deal.title}
                            </h3>

                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="text-xl sm:text-2xl font-black text-[var(--ink-primary)] font-mono tracking-tight">
                                {formatPriceString(deal.deal_price)}
                              </span>
                              {deal.original_price && (
                                <span className="text-xs sm:text-sm text-[var(--ink-muted)] line-through font-mono">
                                  {deal.original_price}
                                </span>
                              )}
                            </div>

                            {deal.sizes && (
                              <p className="text-xs text-[var(--ink-muted)] line-clamp-1 font-sans">
                                <strong className="text-[var(--ink-primary)]">ไซส์:</strong> {deal.sizes}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-warm)]">
                          <button
                            type="button"
                            onClick={() => handleOrderDeal(deal)}
                            className="flex-1 min-h-[44px] px-4 bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-xs sm:text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all font-heading cursor-pointer tactile-btn"
                          >
                            <span>ฝากสั่งซื้อดีลนี้</span>
                            <ArrowRight className="w-4 h-4 shrink-0" />
                          </button>
                          {sizeChartUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setSizeChartBroken(false);
                                setSizeChartModalUrl(sizeChartUrl);
                              }}
                              className="min-h-[44px] px-3.5 bg-[#FDFCF9] hover:bg-[var(--brand-olive-soft)] border border-[var(--border-warm)] text-[var(--ink-primary)] text-xs font-bold rounded-xl transition-all cursor-pointer font-heading shrink-0"
                            >
                              ตารางไซส์
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              /* Fallback when no active Flash Sale deals today: Compact LATEST list + Adaptive Smart Tie-in */
              <div className="bg-[#FDFCF9] border border-[var(--border-warm)] rounded-sm p-4 flex flex-col h-full justify-between gap-3 flex-1 min-w-0 overflow-hidden">
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2 pb-2.5 mb-1 border-b border-[var(--ink-primary)]/15">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full bg-[var(--brand-olive)] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-xs font-mono font-bold text-[var(--ink-primary)] uppercase tracking-[0.16em]">
                        LATEST
                      </span>
                      <span className="text-xs text-[var(--ink-muted)] font-sans truncate">
                        ข่าวอัปเดตล่าสุด
                      </span>
                    </div>
                    <Link
                      href="/journal"
                      className="text-xs font-bold text-[var(--brand-olive)] hover:text-[var(--brand-olive-hover)] inline-flex items-center gap-0.5 font-heading shrink-0"
                    >
                      <span>ทั้งหมด</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  <div className="divide-y divide-[var(--border-warm)]/75">
                    {fallbackStories.map((story) => (
                      <Link
                        key={story.id}
                        href={`/journal/${story.slug}`}
                        className="group flex items-center gap-3 py-2 first:pt-2 last:pb-1 transition-colors min-w-0 text-left"
                      >
                        <div className="relative w-[84px] aspect-[4/3] rounded-none overflow-hidden bg-[var(--surface-cream)] border border-[var(--border-warm)] shrink-0">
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
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px]">
                            <span className="font-mono font-bold uppercase tracking-wider text-[var(--brand-olive)]">
                              {normalizeCategoryTag(story.category)}
                            </span>
                            <span className="text-[var(--border-warm)]">•</span>
                            <span className="text-[var(--ink-muted)] font-sans">
                              {formatThaiArticleDate(story.created_at, story.date)}
                            </span>
                          </div>
                          <h3 className="text-[13px] font-bold text-[var(--ink-primary)] group-hover:text-[var(--brand-olive)] transition-colors leading-[1.35] line-clamp-2 font-heading break-words">
                            {story.title}
                          </h3>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Desktop-only Adaptive Smart Tie-in Filler */}
                <SidebarTieIn
                  reviews={initialReviews}
                  deliveries={initialDeliveries}
                  expanded={fallbackStories.length <= 2}
                  slotSeed={0}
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

        {/* Compact 3-Pillar Trust Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
          <div className="bg-[#FDFCF9] border border-[var(--border-warm)] px-4 py-3.5 rounded-sm flex items-center gap-3 text-left min-w-0">
            <div className="w-9 h-9 rounded-sm bg-[var(--brand-olive-soft)] text-[var(--brand-olive)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--ink-primary)] font-heading leading-tight">
                การันตีของแท้ 100%
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                คัดกรองผู้ขายเข้มงวด พบปลอมคืนเงินเต็มจำนวน
              </p>
            </div>
          </div>

          <div className="bg-[#FDFCF9] border border-[var(--border-warm)] px-4 py-3.5 rounded-sm flex items-center gap-3 text-left min-w-0">
            <div className="w-9 h-9 rounded-sm bg-[var(--surface-cream)] border border-[var(--border-warm)]/70 text-[var(--ink-primary)] flex items-center justify-center font-mono font-black shrink-0">
              ฿
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--ink-primary)] font-heading leading-tight">
                ราคาเหมาจ่ายเบ็ดเสร็จ
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                จบที่หน้าบ้านยอดเดียว ไม่มีบวกเพิ่มภายหลัง
              </p>
            </div>
          </div>

          <div className="bg-[#FDFCF9] border border-[var(--border-warm)] px-4 py-3.5 rounded-sm flex items-center gap-3 text-left min-w-0">
            <div className="w-9 h-9 rounded-sm bg-[var(--surface-cream)] border border-[var(--border-warm)]/70 text-[var(--ink-primary)] flex items-center justify-center text-sm shrink-0">
              ✈️
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--ink-primary)] font-heading leading-tight">
                สั่งได้ทั่วโลก (USA / JP / EU / UK)
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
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
