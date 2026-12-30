'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import type { Article } from '@/lib/mockArticles';
import {
  formatThaiArticleDate,
  normalizeArticlePlacement,
  normalizeCategoryTag,
  sortArticlesByPlacementOrder,
} from '@/lib/articleUtils';
import { trackEvent } from '@/lib/analytics';
import SafeImage from '@/components/SafeImage';
import SidebarTieIn from '@/components/SidebarTieIn';
import NewsletterSignup from '@/components/NewsletterSignup';
import type { ReviewItem } from '@/components/TestimonialsSection';
import type { DeliveryItem } from '@/components/DeliveredGallery';

interface EditorialNewsFeedProps {
  articles: Article[];
  /** Optional reviews & deliveries for desktop SidebarTieIn filler */
  reviews?: ReviewItem[];
  deliveries?: DeliveryItem[];
  /** Distinct slot seed so multiple sections on the same page don't duplicate Tie-in mode */
  tieInSeed?: number;
  /** Show "ทั้งหมด" link in the LATEST header (used on homepage, hidden on /journal) */
  showViewAllInLatest?: boolean;
  /** Prioritize hero image loading on /journal where it is above the fold */
  heroPriority?: boolean;
  /** Optional label above the bottom Asymmetric Magazine Grid */
  moreHeading?: string;
}

const HERO_AUTOPLAY_MS = 5000;

function HoverTintOverlay({ variant = 'emerald' }: { variant?: 'emerald' | 'dark' }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity duration-500 ${
        variant === 'dark' ? 'bg-white/[0.06]' : 'bg-black/[0.08]'
      }`}
    />
  );
}

function getHeroBadgeLabel(article: Article): string {
  const cat = normalizeCategoryTag(article.category);
  if (cat === 'DROP') return 'HOT DROP';
  return cat;
}

export default function EditorialNewsFeed({
  articles,
  reviews,
  deliveries,
  tieInSeed = 1,
  showViewAllInLatest = false,
  heroPriority = false,
  moreHeading = 'ข่าวและบทความทั้งหมด',
}: EditorialNewsFeedProps) {
  const [rawSlideIndex, setRawSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  // Allocate articles cleanly across the 3 zones without duplicates, respecting placement & sort_order
  const { heroSlides, latestArticles, circleHighlights, darkBandArticles, magazineArticles } = useMemo(() => {
    if (!articles || articles.length === 0) {
      return {
        heroSlides: [] as Article[],
        latestArticles: [] as Article[],
        circleHighlights: [] as Article[],
        darkBandArticles: [] as Article[],
        magazineArticles: [] as Article[],
      };
    }

    const usedIds = new Set<number>();

    const byPlacement = {
      hero_slide: sortArticlesByPlacementOrder(
        articles.filter((a) => normalizeArticlePlacement(a.placement) === 'hero_slide')
      ),
      latest: sortArticlesByPlacementOrder(
        articles.filter((a) => normalizeArticlePlacement(a.placement) === 'latest')
      ),
      dark_band: sortArticlesByPlacementOrder(
        articles.filter((a) => normalizeArticlePlacement(a.placement) === 'dark_band')
      ),
      standard: sortArticlesByPlacementOrder(
        articles.filter((a) => normalizeArticlePlacement(a.placement) === 'standard')
      ),
    };

    const claim = (list: Article[], limit: number, target: Article[]) => {
      for (const item of list) {
        if (target.length >= limit) break;
        if (usedIds.has(item.id)) continue;
        usedIds.add(item.id);
        target.push(item);
      }
    };

    // 1. HERO CAROUSEL (up to 3 slides)
    // Prefer explicit hero_slide first, then featured, then standard/latest (avoid stealing explicit dark_band unless needed)
    const heroTargetCount = articles.length >= 4 ? 3 : Math.min(3, articles.length);
    const hero: Article[] = [];
    claim(byPlacement.hero_slide, 3, hero);

    if (hero.length < heroTargetCount) {
      const featuredFallback = sortArticlesByPlacementOrder(
        articles.filter((a) => a.featured && normalizeArticlePlacement(a.placement) !== 'dark_band')
      );
      claim(featuredFallback, heroTargetCount, hero);
    }
    if (hero.length < heroTargetCount) {
      claim(byPlacement.standard, heroTargetCount, hero);
    }
    if (hero.length < heroTargetCount) {
      claim(byPlacement.latest, heroTargetCount, hero);
    }
    if (hero.length < heroTargetCount) {
      claim(byPlacement.dark_band, heroTargetCount, hero);
    }

    // 2. DARK EDITORIAL BAND (reserve explicit dark_band first so LATEST backfill won't steal them)
    const darkBand: Article[] = [];
    claim(byPlacement.dark_band, 4, darkBand);

    // 3. SIDE EDITORIAL COLUMN (up to 3 stories: 1 wide horizontal row + 2 compact square/grid cards + adaptive Tie-in)
    const latest: Article[] = [];
    claim(byPlacement.latest, 3, latest);
    const latestTargetCount = 3;
    if (latest.length < latestTargetCount) {
      claim(byPlacement.standard, latestTargetCount, latest);
    }
    if (latest.length < latestTargetCount) {
      claim(byPlacement.hero_slide, latestTargetCount, latest);
    }

    // 4. Backfill DARK EDITORIAL BAND to 4 cards if explicit dark_band < 4 and enough stories remain
    const remainingPool = sortArticlesByPlacementOrder(
      articles.filter((a) => !usedIds.has(a.id))
    );
    if (darkBand.length > 0 && darkBand.length < 4 && remainingPool.length > 0) {
      claim(remainingPool, 4, darkBand);
    } else if (darkBand.length === 0 && remainingPool.length >= 4) {
      // Auto-populate THE STANDARD-style dark band when enough stories exist
      claim(remainingPool, 4, darkBand);
    }

    // 5. BOTTOM ASYMMETRIC MAGAZINE GRID (all remaining stories)
    const magazine = sortArticlesByPlacementOrder(
      articles.filter((a) => !usedIds.has(a.id))
    );

    // 6. VOGUE-STYLE CIRCLE HIGHLIGHTS (4–5 curated quick-jump stories: HOT DROP / dark_band / featured / newest)
    const circleSeen = new Set<number>();
    const circles: Article[] = [];
    const circlePriorityPool = [
      ...sortArticlesByPlacementOrder(
        articles.filter((a) => normalizeCategoryTag(a.category) === 'DROP')
      ),
      ...byPlacement.dark_band,
      ...sortArticlesByPlacementOrder(articles.filter((a) => a.featured)),
      ...sortArticlesByPlacementOrder(articles),
    ];
    for (const item of circlePriorityPool) {
      if (circles.length >= 5) break;
      if (circleSeen.has(item.id)) continue;
      circleSeen.add(item.id);
      circles.push(item);
    }

    return {
      heroSlides: hero,
      latestArticles: latest,
      circleHighlights: circles,
      darkBandArticles: darkBand,
      magazineArticles: magazine,
    };
  }, [articles]);

  const slideCount = heroSlides.length;
  const activeSlide = slideCount > 0 ? ((rawSlideIndex % slideCount) + slideCount) % slideCount : 0;

  const goPrevSlide = useCallback(() => {
    if (slideCount <= 1) return;
    setRawSlideIndex((prev) => (prev - 1 + slideCount) % slideCount);
  }, [slideCount]);

  const goNextSlide = useCallback(() => {
    if (slideCount <= 1) return;
    setRawSlideIndex((prev) => (prev + 1) % slideCount);
  }, [slideCount]);

  // Auto-play Hero Carousel every ~5 seconds (pauses on hover/focus and respects reduced motion)
  useEffect(() => {
    if (slideCount <= 1 || isPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setRawSlideIndex((prev) => (prev + 1) % slideCount);
    }, HERO_AUTOPLAY_MS);

    return () => window.clearInterval(timer);
  }, [slideCount, isPaused]);

  const handleHeroTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleHeroTouchEnd = (e: React.TouchEvent) => {
    if (slideCount <= 1 || touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? null;
    if (endX === null) return;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) >= 40) {
      if (delta > 0) goPrevSlide();
      else goNextSlide();
    }
  };

  if (heroSlides.length === 0) return null;

  const currentHero = heroSlides[activeSlide];
  const heroCategory = getHeroBadgeLabel(currentHero);
  const heroDate = formatThaiArticleDate(currentHero.created_at, currentHero.date);

  const hasAsymmetricLead = magazineArticles.length >= 3;
  const asymLeadFeature = hasAsymmetricLead ? magazineArticles[0] : null;
  const asymSidePair = hasAsymmetricLead ? magazineArticles.slice(1, 3) : [];
  const asymGridRest = hasAsymmetricLead ? magazineArticles.slice(3) : magazineArticles;
  const gridRemLg = asymGridRest.length % 3;
  const gridRemSm = asymGridRest.length % 2;

  const sideLeadStory = latestArticles[0] || null;
  const sideMiniPair = latestArticles.slice(1, 3);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* ================================================================= */}
      {/* ZONE 1: FLIPPED RHYTHM ON DESKTOP                                 */}
      {/* LEFT (5 cols): 1 Wide Row + 2 Mini Cards + Adaptive Tie-in        */}
      {/* RIGHT (7 cols): 3-Slide Hero Carousel (stays TOP on Mobile)       */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* 1A. HERO SLIDER / CAROUSEL (Right 7 cols on Desktop via lg:order-2, First on Mobile) */}
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="ไฮไลต์ข่าวเด่นประจำวัน"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocus={() => setIsPaused(true)}
          onBlur={() => setIsPaused(false)}
          onTouchStart={handleHeroTouchStart}
          onTouchEnd={handleHeroTouchEnd}
          className={`relative overflow-hidden rounded-sm bg-[var(--surface-dark-olive)] border border-[var(--border-warm)] hover:border-[var(--brand-olive)] transition-colors min-w-0 text-left ${
            latestArticles.length > 0 ? 'lg:order-2 lg:col-span-7' : 'lg:col-span-12'
          }`}
        >
          <div className="relative w-full aspect-[16/10] lg:aspect-auto lg:h-[460px] overflow-hidden bg-[var(--surface-dark-card)]">
            {/* Slide Link Surface */}
            <Link
              key={currentHero.id}
              href={`/journal/${currentHero.slug}`}
              className="group block w-full h-full relative focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C5D1AB]"
            >
              <SafeImage
                src={currentHero.img_url}
                alt={currentHero.title}
                fetchPriority={heroPriority && activeSlide === 0 ? 'high' : undefined}
                loading={heroPriority && activeSlide === 0 ? undefined : 'eager'}
                className="block w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] group-active:scale-[1.03]"
              />

              {/* Hover / Active Editorial Sheen */}
              <HoverTintOverlay variant="dark" />

              {/* Dark Bottom Gradient Overlay */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#141712]/92 via-[#141712]/45 to-[#141712]/10"
              />

              {/* Top-Left Category & Highlight Badge */}
              <div className="absolute top-3.5 left-3.5 sm:top-5 sm:left-5 flex flex-wrap items-center gap-1.5 z-10 pr-24">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-none bg-[var(--brand-olive)] text-white text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-widest shadow-xs">
                  <Flame className="w-3 h-3" />
                  {heroCategory}
                </span>
                {slideCount > 1 && (
                  <span className="px-2 py-1 rounded-none bg-[#141712]/75 backdrop-blur-xs border border-white/15 text-[#F5F3EE]/90 text-[10px] font-mono font-semibold">
                    {activeSlide + 1} / {slideCount}
                  </span>
                )}
              </div>

              {/* Bottom Overlay Content */}
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 lg:p-7 pb-12 sm:pb-14 z-10 flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs text-[#F5F3EE]/85 font-sans">
                  {heroDate && <span>{heroDate}</span>}
                  {heroDate && (
                    <span className="text-white/40" aria-hidden="true">
                      •
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#C5D1AB]" />
                    {currentHero.read_time || '4 min read'}
                  </span>
                </div>

                <h3 className="text-lg sm:text-2xl lg:text-[30px] font-bold !text-[#F5F3EE] leading-[1.28] font-heading line-clamp-3 break-words drop-shadow-xs">
                  {currentHero.title}
                </h3>

                <div className="pt-1 flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-white/15 group-hover:bg-[var(--brand-olive)] backdrop-blur-xs border border-white/25 group-hover:border-[var(--brand-olive)] text-white text-xs sm:text-sm font-bold transition-colors font-heading">
                    <span>อ่านต่อ</span>
                    <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </div>
            </Link>

            {/* Carousel Prev / Next Controls (Sibling elements outside <Link> for valid HTML) */}
            {slideCount > 1 && (
              <>
                <div className="absolute top-3.5 right-3.5 sm:top-5 sm:right-5 z-20 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={goPrevSlide}
                    aria-label="สไลด์ก่อนหน้า"
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#141712]/65 hover:bg-[var(--surface-cream)] text-[#F5F3EE] hover:text-[var(--ink-primary)] backdrop-blur-xs border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextSlide}
                    aria-label="สไลด์ถัดไป"
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#141712]/65 hover:bg-[var(--surface-cream)] text-[#F5F3EE] hover:text-[var(--ink-primary)] backdrop-blur-xs border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                </div>

                {/* Slide Indicator Dots */}
                <div
                  role="tablist"
                  aria-label="เลือกสไลด์ข่าวเด่น"
                  className="absolute bottom-3.5 left-4 sm:bottom-4 sm:left-6 lg:left-7 z-20 flex items-center gap-2"
                >
                  {heroSlides.map((slide, idx) => {
                    const isActive = idx === activeSlide;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`ไปยังสไลด์ที่ ${idx + 1}: ${slide.title}`}
                        onClick={() => setRawSlideIndex(idx)}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          isActive
                            ? 'w-7 bg-[#C5D1AB]'
                            : 'w-2 bg-white/45 hover:bg-white/80'
                        }`}
                      />
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* 1B. FLIPPED LEFT COLUMN (5 cols on Desktop via lg:order-1, exact 460px height symmetry) */}
        {latestArticles.length > 0 && (
          <aside
            aria-label="ข่าวล่าสุด"
            className="lg:order-1 lg:col-span-5 lg:h-[460px] bg-[#FDFCF9] border border-[var(--border-warm)] rounded-sm p-4 flex flex-col justify-between gap-3 min-w-0 overflow-hidden"
          >
            <div className="space-y-2.5 min-w-0">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--ink-primary)]/15">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full bg-[var(--brand-olive)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-xs font-mono font-bold uppercase tracking-[0.16em] text-[var(--ink-primary)]">
                    LATEST
                  </span>
                  <span className="text-xs text-[var(--ink-muted)] font-sans truncate">
                    ข่าวอัปเดตล่าสุด
                  </span>
                </div>

                {showViewAllInLatest ? (
                  <Link
                    href="/journal"
                    className="text-xs font-bold text-[var(--brand-olive)] hover:text-[var(--brand-olive-hover)] inline-flex items-center gap-0.5 shrink-0 font-heading"
                  >
                    <span>ทั้งหมด</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <span className="text-[11px] font-mono font-semibold text-[var(--ink-muted)]">
                    {latestArticles.length} STORIES
                  </span>
                )}
              </div>

              {/* Top Wide Horizontal Row (Story #1) */}
              {sideLeadStory && (
                <Link
                  href={`/journal/${sideLeadStory.slug}`}
                  className="group flex items-center gap-3 pb-2.5 border-b border-[var(--border-warm)]/75 transition-colors min-w-0 text-left"
                >
                  <div className="relative w-[104px] aspect-[4/3] rounded-none overflow-hidden bg-[var(--surface-cream)] border border-[var(--border-warm)] shrink-0">
                    <SafeImage
                      src={sideLeadStory.img_url}
                      alt={sideLeadStory.title}
                      loading="lazy"
                      className="block w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] group-active:scale-[1.03]"
                    />
                    <HoverTintOverlay variant="emerald" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px]">
                      <span className="font-mono font-bold uppercase tracking-wider text-[var(--brand-olive)]">
                        {normalizeCategoryTag(sideLeadStory.category)}
                      </span>
                      <span className="text-[var(--border-warm)]" aria-hidden="true">
                        •
                      </span>
                      <span className="text-[var(--ink-muted)] font-sans">
                        {formatThaiArticleDate(sideLeadStory.created_at, sideLeadStory.date)}
                      </span>
                    </div>

                    <h4 className="text-[13px] sm:text-sm font-bold text-[var(--ink-primary)] group-hover:text-[var(--brand-olive)] transition-colors leading-[1.35] line-clamp-2 font-heading break-words">
                      {sideLeadStory.title}
                    </h4>
                  </div>
                </Link>
              )}

              {/* Middle Pair: 2 Compact Visual Cards Side-by-Side (Stories #2 & #3) */}
              {sideMiniPair.length > 0 && (
                <div className="grid grid-cols-2 gap-2.5">
                  {sideMiniPair.map((article) => (
                    <Link
                      key={article.id}
                      href={`/journal/${article.slug}`}
                      className="group flex flex-col gap-1.5 min-w-0 text-left"
                    >
                      <div className="relative aspect-[16/10] lg:aspect-auto lg:h-[92px] w-full rounded-none overflow-hidden bg-[var(--surface-cream)] border border-[var(--border-warm)]">
                        <SafeImage
                          src={article.img_url}
                          alt={article.title}
                          loading="lazy"
                          className="block w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] group-active:scale-[1.03]"
                        />
                        <HoverTintOverlay variant="emerald" />
                      </div>

                      <div className="space-y-0.5 min-w-0">
                        <span className="block text-[9px] sm:text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--brand-olive)] truncate">
                          {normalizeCategoryTag(article.category)}
                        </span>
                        <h4 className="text-xs font-bold text-[var(--ink-primary)] group-hover:text-[var(--brand-olive)] transition-colors leading-[1.32] line-clamp-2 font-heading break-words">
                          {article.title}
                        </h4>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Desktop-only Adaptive Smart Tie-in Filler (expands to dual-block when <= 1 story) */}
            <SidebarTieIn
              reviews={reviews}
              deliveries={deliveries}
              expanded={latestArticles.length <= 1}
              slotSeed={tieInSeed}
            />

            {/* Mobile-only compact preorder footer */}
            <div className="flex lg:hidden pt-2.5 border-t border-[var(--border-warm)]/75 items-center justify-between gap-2 text-xs">
              <span className="text-[var(--ink-muted)] font-sans truncate">
                เจอคู่ที่ใช่? ส่งลิงก์เช็คราคาเหมาจ่ายฟรี
              </span>
              <Link
                href="/#inquiry"
                className="font-bold text-[var(--ink-primary)] hover:text-[var(--brand-olive)] inline-flex items-center gap-1 shrink-0 font-heading transition-colors"
              >
                <span>ฝากหาของ</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[var(--brand-olive)]" />
              </Link>
            </div>
          </aside>
        )}
      </div>

      {/* ================================================================= */}
      {/* CIRCLE HIGHLIGHT ROW (VOGUE SHOPPING HIGHLIGHT / IG STORIES FEEL) */}
      {/* ================================================================= */}
      {circleHighlights.length >= 3 && (
        <section aria-label="ไฮไลต์เด่นทรงวงกลม" className="space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-warm)] pb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[var(--brand-olive)]">
                HIGHLIGHT PICKS
              </span>
              <span className="text-[var(--border-warm)]" aria-hidden="true">
                /
              </span>
              <h3 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] font-heading truncate">
                รุ่นฮิตและข่าวเด่นน่าสนใจ
              </h3>
            </div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-muted)] shrink-0">
              QUICK BROWSE
            </span>
          </div>

          <div
            className={`flex overflow-x-auto snap-x snap-mandatory gap-4 py-1.5 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid ${
              circleHighlights.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3 lg:grid-cols-5'
            } sm:gap-5`}
          >
            {circleHighlights.map((item) => {
              const badge = getHeroBadgeLabel(item);
              return (
                <Link
                  key={`circle-${item.id}`}
                  href={`/journal/${item.slug}`}
                  className="group snap-start shrink-0 w-[118px] sm:w-auto flex flex-col items-center text-center gap-2.5 min-w-0"
                >
                  {/* Circular Editorial Frame with Ring + Smooth Hover Zoom */}
                  <div className="relative w-[104px] h-[104px] sm:w-[122px] sm:h-[122px] lg:w-[136px] lg:h-[136px] aspect-square rounded-full overflow-hidden bg-[#FDFCF9] border border-[var(--border-warm)] ring-0 ring-offset-2 ring-offset-[var(--surface-cream)] group-hover:ring-2 group-hover:ring-[var(--brand-olive)] group-active:ring-2 group-active:ring-[var(--brand-olive)] transition-all duration-300">
                    <SafeImage
                      src={item.img_url}
                      alt={item.title}
                      loading="lazy"
                      className="block w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] group-active:scale-[1.03]"
                    />
                    <HoverTintOverlay variant="emerald" />
                  </div>

                  <div className="space-y-0.5 w-full px-0.5">
                    <span className="block text-[9px] sm:text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--brand-olive)] truncate">
                      {badge}
                    </span>
                    <h4 className="text-xs sm:text-[13px] font-bold text-[var(--ink-primary)] group-hover:text-[var(--brand-olive)] group-active:text-[var(--brand-olive)] transition-colors leading-[1.35] line-clamp-2 font-heading break-words">
                      {item.title}
                    </h4>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* ZONE 2: FULL-WIDTH DARK EDITORIAL BAND (DARK OLIVE, 4 COLUMNS)    */}
      {/* ================================================================= */}
      {darkBandArticles.length > 0 && (
        <section
          aria-label="ไฮไลต์คัดพิเศษ"
          className="relative left-1/2 -translate-x-1/2 w-screen bg-[var(--surface-dark-olive)] text-[#F5F3EE] py-9 sm:py-12 border-y border-[#2A3024]"
        >
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
            {/* Dark Band Header */}
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#2A3024] pb-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-1.5 h-6 rounded-full bg-[var(--brand-olive)] shrink-0" aria-hidden="true" />
                <div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-[#C5D1AB]">
                    <Sparkles className="w-3 h-3" />
                    DARK EDITION • CURATED PICKS
                  </span>
                  <h3 className="text-lg sm:text-xl font-bold !text-[#F5F3EE] font-heading leading-tight mt-0.5">
                    คัดพิเศษน่าจับตา
                  </h3>
                </div>
              </div>

              <span className="px-2.5 py-1 bg-[var(--brand-olive)] text-[#F5F3EE] text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-widest">
                US2TH SPOTLIGHT
              </span>
            </div>

            {/* 4-Col Desktop | 2-Col Tablet | Horizontal Snap Carousel on Mobile */}
            <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
              {darkBandArticles.map((article) => {
                const category = normalizeCategoryTag(article.category);
                const dateLabel = formatThaiArticleDate(article.created_at, article.date);

                return (
                  <Link
                    key={article.id}
                    href={`/journal/${article.slug}`}
                    className="group snap-start shrink-0 w-[76vw] max-w-[290px] sm:w-auto sm:max-w-none flex flex-col justify-between bg-[var(--surface-dark-card)] hover:bg-[#23281F] border border-[#2C3226] hover:border-[#6F7D52] rounded-sm overflow-hidden transition-colors text-left min-w-0"
                  >
                    <div className="min-w-0">
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--surface-dark-olive)]">
                        <SafeImage
                          src={article.img_url}
                          alt={article.title}
                          loading="lazy"
                          className="block w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] group-active:scale-[1.03]"
                        />
                        <HoverTintOverlay variant="dark" />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-[#141712]/50 via-transparent to-transparent"
                        />
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-none bg-[var(--brand-olive)] text-[#F5F3EE] text-[10px] font-mono font-bold uppercase tracking-wider shadow-xs">
                          {category}
                        </span>
                      </div>

                      <div className="p-3.5 sm:p-4 space-y-2">
                        <div className="flex items-center gap-2 text-[11px] text-[#A4A89B] font-sans">
                          <span>{dateLabel}</span>
                          <span className="text-[#4F5548]">•</span>
                          <span>{article.read_time || '4 min read'}</span>
                        </div>

                        <h4 className="text-[15px] font-bold !text-[#F5F3EE] group-hover:text-[#C5D1AB] transition-colors leading-[1.4] line-clamp-2 font-heading break-words">
                          {article.title}
                        </h4>
                      </div>
                    </div>

                    <div className="px-3.5 sm:px-4 pb-3.5 pt-2 border-t border-[#2C3226] flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold uppercase tracking-wider text-[#C5D1AB] group-hover:text-[#F5F3EE] transition-colors">
                        READ STORY
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-[#C5D1AB] group-hover:text-[#F5F3EE] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* ZONE 3: ASYMMETRIC MAGAZINE GRID (LIGHT SURFACE)                  */}
      {/* ================================================================= */}
      {magazineArticles.length > 0 && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-warm)] pb-2.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[var(--brand-olive)]">
                MAGAZINE FEED
              </span>
              <span className="text-[var(--border-warm)]" aria-hidden="true">
                /
              </span>
              <h3 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] font-heading">
                {moreHeading}
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[var(--ink-muted)]">
              {magazineArticles.length} บทความ
            </span>
          </div>

          {/* 3A. Asymmetric Lead Block (Balanced 7-col feature + 5-col compact horizontal pair on Desktop) */}
          {hasAsymmetricLead && asymLeadFeature && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
              {/* Left 7 cols: Wide Editorial Feature Card (flex-1 image fills exact height cleanly on Desktop) */}
              <Link
                href={`/journal/${asymLeadFeature.slug}`}
                className="lg:col-span-7 group flex flex-col h-auto lg:h-full bg-[#FFFFFF] border border-[#E5E2DA] hover:border-[#1A3A2B] rounded-sm overflow-hidden transition-colors text-left min-w-0"
              >
                <div className="relative aspect-[16/10] lg:aspect-auto lg:flex-1 lg:min-h-[290px] w-full overflow-hidden bg-[var(--surface-cream)] border-b border-[#E5E2DA]">
                  <SafeImage
                    src={asymLeadFeature.img_url}
                    alt={asymLeadFeature.title}
                    loading="lazy"
                    className="block w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] group-active:scale-[1.03]"
                  />
                  <HoverTintOverlay variant="emerald" />
                  <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-none bg-[#1A3A2B] text-white text-[10px] font-mono font-bold uppercase tracking-wider">
                    {normalizeCategoryTag(asymLeadFeature.category)}
                  </span>
                </div>

                <div className="p-4 sm:p-5 flex flex-col gap-2.5 shrink-0 min-w-0">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)] font-sans">
                      <span>
                        {formatThaiArticleDate(asymLeadFeature.created_at, asymLeadFeature.date)}
                      </span>
                      <span className="text-[#D4D0C5]">•</span>
                      <span>{asymLeadFeature.read_time || '4 min read'}</span>
                    </div>
                    <h4 className="text-lg sm:text-xl font-bold text-[#111111] group-hover:text-[#1A3A2B] transition-colors leading-[1.35] line-clamp-2 font-heading break-words">
                      {asymLeadFeature.title}
                    </h4>
                    {asymLeadFeature.excerpt && (
                      <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-[1.6] line-clamp-2 font-sans break-words">
                        {asymLeadFeature.excerpt}
                      </p>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-[#E5E2DA]/80 flex items-center justify-between text-xs">
                    <span className="font-mono text-[11px] text-[var(--ink-muted)] uppercase tracking-wider">
                      FEATURED PICK
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#111111] group-hover:text-[#1A3A2B] font-heading">
                      <span>อ่านบทความ</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#1A3A2B]" />
                    </span>
                  </div>
                </div>
              </Link>

              {/* Right 5 cols: 2 Compact Horizontal Cards (image left, crisp editorial text right — matches Hero height rhythm) */}
              <div className="lg:col-span-5 flex flex-col gap-3.5 sm:gap-4 min-w-0">
                {asymSidePair.map((article) => {
                  const category = normalizeCategoryTag(article.category);
                  const dateLabel = formatThaiArticleDate(article.created_at, article.date);

                  return (
                    <Link
                      key={article.id}
                      href={`/journal/${article.slug}`}
                      className="group h-auto lg:flex-1 flex flex-row items-stretch bg-[#FFFFFF] border border-[#E5E2DA] hover:border-[#1A3A2B] rounded-sm overflow-hidden transition-colors text-left min-w-0"
                    >
                      <div className="relative w-28 sm:w-44 lg:w-[44%] aspect-[4/3] lg:aspect-auto lg:min-h-[208px] overflow-hidden bg-[var(--surface-cream)] border-r border-[#E5E2DA] shrink-0">
                        <SafeImage
                          src={article.img_url}
                          alt={article.title}
                          loading="lazy"
                          className="block w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] group-active:scale-[1.03]"
                        />
                        <HoverTintOverlay variant="emerald" />
                      </div>

                      <div className="p-3 sm:p-4 flex flex-col justify-between flex-1 gap-2 min-w-0">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px]">
                            <span className="font-mono font-bold uppercase tracking-wider text-[#1A3A2B]">
                              {category}
                            </span>
                            <span className="text-[#D4D0C5]" aria-hidden="true">
                              •
                            </span>
                            <span className="text-[var(--ink-muted)] font-sans">{dateLabel}</span>
                          </div>
                          <h4 className="text-[13px] sm:text-[15px] font-bold text-[#111111] group-hover:text-[#1A3A2B] transition-colors leading-[1.38] line-clamp-2 sm:line-clamp-3 font-heading break-words">
                            {article.title}
                          </h4>
                          {article.excerpt && (
                            <p className="hidden sm:line-clamp-2 text-xs text-[var(--ink-muted)] leading-relaxed font-sans break-words">
                              {article.excerpt}
                            </p>
                          )}
                        </div>

                        <div className="pt-2 border-t border-[#E5E2DA]/70 flex items-center justify-between text-[11px]">
                          <span className="text-[var(--ink-muted)] font-sans">
                            {article.read_time || '4 min read'}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-bold text-[#111111] group-hover:text-[#1A3A2B] font-heading">
                            อ่านต่อ
                            <ArrowUpRight className="w-3.5 h-3.5 text-[#1A3A2B]" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3B. Remaining Stories: Clean 3-Column Grid (Desktop) / Compact Horizontal Rows (Mobile) */}
          {asymGridRest.length > 0 && (
            <div className="flex flex-col divide-y divide-[var(--border-warm)]/80 bg-[#FDFCF9] sm:bg-transparent border border-[var(--border-warm)] sm:border-0 rounded-sm sm:rounded-none px-3.5 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4 lg:gap-5 sm:divide-y-0">
              {asymGridRest.map((article) => {
                const category = normalizeCategoryTag(article.category);
                const dateLabel = formatThaiArticleDate(article.created_at, article.date);

                return (
                  <Link
                    key={article.id}
                    href={`/journal/${article.slug}`}
                    className="group block min-w-0 text-left py-3 sm:py-0"
                  >
                    {/* Mobile (< sm): Compact Horizontal Row */}
                    <div className="flex sm:hidden items-center gap-3 min-w-0">
                      <div className="relative w-[96px] aspect-[4/3] rounded-none overflow-hidden bg-[var(--surface-cream)] border border-[var(--border-warm)] shrink-0">
                        <SafeImage
                          src={article.img_url}
                          alt={article.title}
                          loading="lazy"
                          className="block w-full h-full object-cover transition-transform duration-500 ease-out group-active:scale-[1.03]"
                        />
                        <HoverTintOverlay variant="emerald" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <span className="font-mono font-bold uppercase tracking-wider text-[var(--brand-olive)]">
                            {category}
                          </span>
                          <span className="text-[var(--border-warm)]">•</span>
                          <span className="text-[var(--ink-muted)] font-sans">{dateLabel}</span>
                        </div>
                        <h4 className="text-[13px] font-bold text-[var(--ink-primary)] group-hover:text-[var(--brand-olive)] leading-[1.38] line-clamp-2 font-heading break-words">
                          {article.title}
                        </h4>
                      </div>
                    </div>

                    {/* Tablet & Desktop (sm+): Crisp Editorial Card */}
                    <div className="hidden sm:flex flex-col h-full bg-[#FFFFFF] border border-[#E5E2DA] hover:border-[#1A3A2B] rounded-sm overflow-hidden transition-colors">
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--surface-cream)] border-b border-[#E5E2DA]">
                        <SafeImage
                          src={article.img_url}
                          alt={article.title}
                          loading="lazy"
                          className="block w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] group-active:scale-[1.03]"
                        />
                        <HoverTintOverlay variant="emerald" />
                      </div>

                      <div className="p-3.5 sm:p-4 flex flex-col justify-between flex-1 gap-2.5 min-w-0">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2 text-[10px] sm:text-[11px]">
                            <span className="font-mono font-bold uppercase tracking-wider text-[var(--brand-olive)]">
                              {category}
                            </span>
                            <span className="text-[var(--border-warm)]" aria-hidden="true">
                              /
                            </span>
                            <span className="text-[var(--ink-muted)] font-sans">
                              {article.read_time || '4 min read'}
                            </span>
                          </div>

                          <h4 className="text-[15px] font-bold text-[var(--ink-primary)] group-hover:text-[var(--brand-olive)] transition-colors leading-[1.38] line-clamp-2 font-heading break-words">
                            {article.title}
                          </h4>
                        </div>

                        <div className="pt-2 border-t border-[var(--border-warm)]/65 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                          <span className="font-sans">{dateLabel}</span>
                          <span className="inline-flex items-center gap-0.5 font-bold text-[var(--ink-primary)] group-hover:text-[var(--brand-olive)] font-heading">
                            <span>อ่านต่อ</span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-[var(--brand-olive)]" />
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}

              {/* Auto-Fill Trailing Empty Grid Slots (prevents orphan whitespace on 2-col & 3-col grids) */}
              {gridRemLg === 1 && gridRemSm === 1 && (
                <div className="hidden sm:block sm:col-span-1 lg:col-span-2 h-auto sm:h-full">
                  <NewsletterSignup variant="card" wide />
                </div>
              )}

              {gridRemLg === 1 && gridRemSm === 0 && (
                <>
                  <div className="hidden sm:block h-auto sm:h-full">
                    <NewsletterSignup variant="card" />
                  </div>
                  <aside
                    aria-label="บริการฝากหาของและ LINE OpenChat US2TH"
                    className="hidden sm:flex flex-col justify-between gap-5 h-auto sm:h-full rounded-sm bg-[#1A3A2B] text-white border border-[#142D21] p-5 sm:p-6 text-left"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-3">
                        <span className="text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#C5D1AB]">
                          US2TH CONCIERGE
                        </span>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-white/70">
                          6,200+ MEMBERS
                        </span>
                      </div>

                      <h4 className="text-lg sm:text-xl font-bold !text-white font-heading leading-[1.35]">
                        เจอคู่ที่ใช่หรือหาไซส์ใหญ่ไม่เจอ? ฝาก US2TH เช็คราคาฟรี
                      </h4>

                      <p className="text-xs sm:text-sm text-white/80 leading-relaxed font-sans">
                        บริการสั่งซื้อและนำเข้าของแท้ 100% จาก USA / JP / EU / UK ราคาเหมาจ่ายจบหน้าบ้าน ไม่มีบวกเพิ่ม
                      </p>
                    </div>

                    <div className="flex flex-col gap-2">
                      <Link
                        href="/#inquiry"
                        className="min-h-[44px] px-4 rounded-md bg-white hover:bg-[#F5F4EF] text-[#111111] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors font-heading tactile-btn"
                      >
                        <span>ฝากหาของ / เช็คราคาฟรี</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </Link>
                      <a
                        href="https://bit.ly/3FFICJz"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackEvent('click_social_contact', {
                            channel: 'line_openchat',
                            location: 'journal_grid_tiein',
                          })
                        }
                        className="min-h-[42px] px-4 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors font-heading tactile-btn"
                      >
                        <MessageCircle className="w-4 h-4 text-[#C5D1AB] shrink-0" />
                        <span>เข้ากลุ่ม LINE OpenChat</span>
                      </a>
                    </div>
                  </aside>
                </>
              )}

              {gridRemLg === 2 && (
                <div
                  className={
                    gridRemSm === 0
                      ? 'hidden sm:block sm:col-span-2 lg:col-span-1 h-auto sm:h-full'
                      : 'hidden sm:block sm:col-span-1 lg:col-span-1 h-auto sm:h-full'
                  }
                >
                  <NewsletterSignup variant="card" />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
