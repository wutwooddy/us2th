'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, MessageCircle, Star } from 'lucide-react';
import { defaultReviews, type ReviewItem } from '@/components/TestimonialsSection';
import { defaultDeliveredItems, type DeliveryItem } from '@/components/DeliveredGallery';
import SafeImage from '@/components/SafeImage';
import NewsletterSignup from '@/components/NewsletterSignup';
import { trackEvent } from '@/lib/analytics';

export type SidebarTieInMode = 'review' | 'delivery' | 'action' | 'newsletter';

interface SidebarTieInProps {
  reviews?: ReviewItem[];
  deliveries?: DeliveryItem[];
  /** When true, renders a rich dual-block filler (2 sticky notes + action OR delivery slide + action) */
  expanded?: boolean;
  /** Differentiates multiple slots on the same page so they don't repeat the same card */
  slotSeed?: number;
  /** Optional explicit mode override */
  forcedMode?: SidebarTieInMode;
}

const MODES: readonly SidebarTieInMode[] = ['delivery', 'review', 'action'];
const DELIVERY_SLIDE_MS = 3800;

export default function SidebarTieIn({
  reviews,
  deliveries,
  expanded = false,
  slotSeed = 0,
  forcedMode,
}: SidebarTieInProps) {
  const reviewPool = useMemo(() => {
    const live = (reviews || []).filter(
      (r) => r.is_visible !== false && Boolean(r.quote?.trim())
    );
    return live.length > 0 ? live : defaultReviews;
  }, [reviews]);

  const deliveryPool = useMemo(() => {
    const live = (deliveries || []).filter(
      (d) => d.is_visible !== false && Boolean(d.image_url?.trim())
    );
    const source = live.length > 0 ? live : defaultDeliveredItems;
    return source.slice(0, 8);
  }, [deliveries]);

  // Deterministic SSR initial state (prevents hydration mismatch), then gently randomizes on client mount
  const [randomOffset, setRandomOffset] = useState(0);
  const [deliverySlideIdx, setDeliverySlideIdx] = useState(0);

  useEffect(() => {
    if (forcedMode) return;
    const timer = window.setTimeout(() => {
      const seed = Math.floor(Math.random() * 12);
      setRandomOffset(seed);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [forcedMode]);

  const isExpandedDualMode = !forcedMode && expanded;
  const dualVariant = (randomOffset + Math.abs(slotSeed)) % 2; // 0: 2 sticky reviews + action | 1: delivery slide + action
  const activeMode: SidebarTieInMode =
    forcedMode || MODES[(randomOffset + Math.abs(slotSeed)) % MODES.length];

  const deliverySlides = useMemo(() => {
    if (deliveryPool.length <= 4) return deliveryPool;
    const start = (randomOffset + slotSeed) % deliveryPool.length;
    const picked: DeliveryItem[] = [];
    for (let i = 0; i < 4; i++) {
      picked.push(deliveryPool[(start + i) % deliveryPool.length]);
    }
    return picked;
  }, [deliveryPool, randomOffset, slotSeed]);

  const pickedReviews = useMemo(() => {
    if (reviewPool.length === 0) return defaultReviews.slice(0, 2);
    const idx1 = (randomOffset + Math.abs(slotSeed)) % reviewPool.length;
    const idx2 = (idx1 + 1) % reviewPool.length;
    return reviewPool.length > 1
      ? [reviewPool[idx1], reviewPool[idx2]]
      : [reviewPool[idx1]];
  }, [reviewPool, randomOffset, slotSeed]);

  const needsDeliveryInterval =
    (isExpandedDualMode && dualVariant === 1) ||
    (!isExpandedDualMode && activeMode === 'delivery');

  useEffect(() => {
    if (!needsDeliveryInterval || deliverySlides.length <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      setDeliverySlideIdx((prev) => (prev + 1) % deliverySlides.length);
    }, DELIVERY_SLIDE_MS);

    return () => window.clearInterval(interval);
  }, [needsDeliveryInterval, deliverySlides.length]);

  const currentDelivery =
    deliverySlides[deliverySlideIdx % Math.max(1, deliverySlides.length)] ||
    defaultDeliveredItems[0];

  const renderQuickActionBar = (compact = false) => (
    <div
      className={`rounded-xl bg-[var(--surface-dark-olive)] text-[#F5F3EE] border border-[#2C3226] text-left ${
        compact ? 'p-3 space-y-2' : 'p-3.5 space-y-2.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-mono font-bold uppercase tracking-[0.07em] text-[#D3DFB9]">
          US2TH CONCIERGE
        </span>
        <span className="text-[13px] text-[#C8CDC0] font-sans">
          ราคาเหมาจ่ายจบหน้าบ้าน
        </span>
      </div>

      {!compact && (
        <p className="text-sm font-bold text-[#F5F3EE] leading-snug font-heading">
          เจอคู่ที่ใช่หรือหาไซส์ใหญ่ไม่เจอ? ส่งลิงก์เช็คราคาฟรี
        </p>
      )}

      <div className="flex items-center gap-1.5">
        <Link
          href="/#inquiry"
          className="flex-1 min-h-[38px] px-2.5 rounded-lg bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-[13px] font-bold inline-flex items-center justify-center gap-1 transition-colors font-heading whitespace-nowrap"
        >
          <span>ฝากหาของ / เช็คราคา</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </Link>

        <a
          href="https://bit.ly/3FFICJz"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            trackEvent('click_social_contact', {
              channel: 'line_openchat',
              location: 'sidebar_tiein',
            })
          }
          title="เข้ากลุ่ม LINE OpenChat"
          className="min-h-[38px] px-2.5 rounded-lg bg-[var(--surface-dark-card)] hover:bg-[#252B20] border border-white/10 text-[#F5F3EE] text-[13px] font-bold inline-flex items-center gap-1 transition-colors font-heading shrink-0"
        >
          <MessageCircle className="w-3.5 h-3.5 text-[#D3DFB9]" />
          <span>OpenChat</span>
        </a>

        <a
          href="https://www.facebook.com/us2th"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            trackEvent('click_social_contact', {
              channel: 'facebook_page',
              location: 'sidebar_tiein',
            })
          }
          title="เพจ Facebook US2TH"
          className="min-h-[38px] px-2.5 rounded-lg bg-[var(--surface-dark-card)] hover:bg-[#252B20] border border-white/10 text-[#F5F3EE] text-[13px] font-bold inline-flex items-center gap-0.5 transition-colors font-heading shrink-0"
        >
          <span>FB</span>
          <ArrowUpRight className="w-3.5 h-3.5 text-[#C8CDC0]" />
        </a>
      </div>
    </div>
  );

  const renderDeliverySlide = (tall = false) => (
    <Link
      href="/#showcase"
      className={`group relative block rounded-xl overflow-hidden border border-[var(--border-warm)] hover:border-[var(--brand-olive)] bg-[var(--surface-dark-olive)] w-full transition-colors text-left ${
        tall ? 'flex-1 min-h-[126px]' : 'h-[118px]'
      }`}
    >
      <SafeImage
        key={currentDelivery.id}
        src={currentDelivery.image_url}
        alt={currentDelivery.title?.trim() || 'US2TH Delivery Photo'}
        loading="lazy"
        className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
      />

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#141712]/80 via-[#141712]/20 to-transparent"
      />

      <div className="absolute top-2 left-2.5 z-10">
        <span className="px-2 py-0.5 rounded bg-[var(--surface-dark-olive)]/80 backdrop-blur-xs border border-white/15 text-[13px] font-mono font-bold uppercase tracking-[0.06em] text-[#D3DFB9]">
          DELIVERY GALLERY
        </span>
      </div>

      <div className="absolute inset-x-0 bottom-0 p-2.5 z-10 flex items-end justify-between gap-2">
        <p className="text-[13px] font-bold text-[#F5F3EE] leading-snug font-heading truncate">
          ของถึงมือจริง · อัปเดตเรื่อยๆ
        </p>

        <div className="flex items-center gap-1 shrink-0 pb-0.5">
          {deliverySlides.map((slide, idx) => (
            <span
              key={slide.id}
              className={`h-1.5 rounded-full transition-all ${
                idx === deliverySlideIdx % deliverySlides.length
                  ? 'w-3.5 bg-[#C5D1AB]'
                  : 'w-1.5 bg-white/45'
              }`}
            />
          ))}
        </div>
      </div>
    </Link>
  );

  const renderSingleReviewNote = (review: ReviewItem, compact = false) => (
    <Link
      href="/#testimonials"
      className={`group relative block rounded-xl bg-[#FFFDF5] border border-[#EAE3C8] shadow-[0_2px_8px_rgba(17,17,17,0.05)] hover:shadow-[0_6px_16px_rgba(17,17,17,0.09)] rotate-[-0.8deg] hover:rotate-0 transition-all duration-300 text-left ${
        compact ? 'px-3.5 pt-3.5 pb-2.5' : 'px-3.5 pt-4 pb-3'
      }`}
    >
      <span
        aria-hidden="true"
        className="absolute -top-2 left-1/2 -translate-x-1/2 w-9 h-3 rounded-[2px] bg-[#F3E8C8]/80 border border-[#E2D4AA]/60 backdrop-blur-[1px] -rotate-2 pointer-events-none"
      />

      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-0.5" aria-label="คะแนน 5 จาก 5 ดาว">
          {[...Array(5)].map((_, i) => (
            <Star
              key={i}
              className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]"
            />
          ))}
        </div>
        <span className="text-[13px] font-mono font-bold uppercase tracking-[0.07em] text-[#6B5B2E]">
          REVIEW
        </span>
      </div>

      <p className="text-[13px] sm:text-sm text-[#262626] leading-snug line-clamp-2 font-sans break-words">
        &ldquo;{review.quote?.trim()}&rdquo;
      </p>

      <div className="mt-2 pt-1.5 border-t border-black/[0.06] flex items-center justify-between text-[13px]">
        <span className="font-bold text-[#4A4A4A] font-heading truncate">
          — {review.customer_name.trim().replace(/^—\s*/, '')}
        </span>
        <span className="inline-flex items-center gap-0.5 font-bold text-[var(--brand-olive)] shrink-0 font-heading">
          <span>รีวิว</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </Link>
  );

  // Hidden on mobile (< lg) so mobile stays compact and uncluttered
  return (
    <div
      className={`hidden lg:flex flex-col min-w-0 ${
        isExpandedDualMode
          ? 'flex-1 justify-end gap-2.5 pt-2.5 border-t border-[var(--border-warm)]/75'
          : 'mt-auto pt-2.5 border-t border-[var(--border-warm)]/75'
      }`}
    >
      {isExpandedDualMode ? (
        dualVariant === 0 ? (
          <>
            {/* 2 Mini Sticky Review Notes side-by-side + Quick Action Bar */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {pickedReviews.map((rev, idx) => (
                <Link
                  key={rev.id}
                  href="/#testimonials"
                  className={`group relative block rounded-xl border px-3 pt-4 pb-2.5 shadow-[0_2px_8px_rgba(17,17,17,0.05)] hover:shadow-[0_6px_14px_rgba(17,17,17,0.09)] hover:rotate-0 transition-all duration-300 text-left ${
                    idx === 0
                      ? 'bg-[#FFFDF5] border-[#EAE3C8] rotate-[-1deg]'
                      : 'bg-[#FFF7ED] border-[#F2DFC8] rotate-[1deg]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute -top-2 left-1/2 -translate-x-1/2 w-8 h-3 rounded-[2px] border backdrop-blur-[1px] pointer-events-none ${
                      idx === 0
                        ? 'bg-[#F3E8C8]/80 border-[#E2D4AA]/60 -rotate-2'
                        : 'bg-[#FDE6CE]/80 border-[#ECCBAE]/60 rotate-2'
                    }`}
                  />
                  <div className="flex items-center gap-0.5 mb-1">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]"
                      />
                    ))}
                  </div>
                  <p className="text-[13px] text-[#262626] leading-snug line-clamp-2 font-sans break-words">
                    &ldquo;{rev.quote?.trim()}&rdquo;
                  </p>
                  <span className="block mt-1.5 text-xs font-bold text-[#444444] font-heading truncate">
                    — {rev.customer_name.trim().replace(/^—\s*/, '')}
                  </span>
                </Link>
              ))}
            </div>
            {renderQuickActionBar(true)}
          </>
        ) : (
          <>
            {/* Delivery Slide + Compact Quick Action Bar */}
            {renderDeliverySlide(true)}
            {renderQuickActionBar(true)}
          </>
        )
      ) : (
        <>
          {activeMode === 'review' && pickedReviews[0] && renderSingleReviewNote(pickedReviews[0], true)}
          {activeMode === 'delivery' && renderDeliverySlide(false)}
          {activeMode === 'action' && renderQuickActionBar(false)}
          {activeMode === 'newsletter' && <NewsletterSignup variant="sidebar" />}
        </>
      )}
    </div>
  );
}
