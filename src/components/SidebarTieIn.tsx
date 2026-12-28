'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, MessageCircle, Star } from 'lucide-react';
import { defaultReviews, type ReviewItem } from '@/components/TestimonialsSection';
import { defaultDeliveredItems, type DeliveryItem } from '@/components/DeliveredGallery';
import SafeImage from '@/components/SafeImage';
import { trackEvent } from '@/lib/analytics';

export type SidebarTieInMode = 'review' | 'delivery' | 'action';

interface SidebarTieInProps {
  reviews?: ReviewItem[];
  deliveries?: DeliveryItem[];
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
    // Use setTimeout(0) so the random selection runs cleanly as a client callback after hydration
    const timer = window.setTimeout(() => {
      const seed = Math.floor(Math.random() * 12);
      setRandomOffset(seed);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [forcedMode]);

  const activeMode: SidebarTieInMode =
    forcedMode || MODES[(randomOffset + Math.abs(slotSeed)) % MODES.length];

  // Pick up to 4 slides for Mini Delivery Slide based on offset so each load varies naturally
  const deliverySlides = useMemo(() => {
    if (deliveryPool.length <= 4) return deliveryPool;
    const start = (randomOffset + slotSeed) % deliveryPool.length;
    const picked: DeliveryItem[] = [];
    for (let i = 0; i < 4; i++) {
      picked.push(deliveryPool[(start + i) % deliveryPool.length]);
    }
    return picked;
  }, [deliveryPool, randomOffset, slotSeed]);

  // Pick 1 review note for Mini Review Note
  const activeReview = useMemo(() => {
    if (reviewPool.length === 0) return defaultReviews[0];
    return reviewPool[(randomOffset + Math.abs(slotSeed)) % reviewPool.length];
  }, [reviewPool, randomOffset, slotSeed]);

  // Auto-slide delivery photos when in 'delivery' mode
  useEffect(() => {
    if (activeMode !== 'delivery' || deliverySlides.length <= 1) return;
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
  }, [activeMode, deliverySlides.length]);

  const currentDelivery =
    deliverySlides[deliverySlideIdx % Math.max(1, deliverySlides.length)] ||
    defaultDeliveredItems[0];

  // Hidden on mobile (< lg) so mobile stays fast, compact, and uncluttered
  return (
    <div className="hidden lg:flex flex-col mt-auto pt-3.5 border-t border-[#EDEDE8] min-w-0">
      {/* MODE 1: MINI REVIEW NOTE (Sticky Note Style) */}
      {activeMode === 'review' && activeReview && (
        <Link
          href="/#testimonials"
          className="group relative block rounded-xl bg-[#FFFDF5] border border-[#EAE3C8] px-4 pt-5 pb-3.5 shadow-[0_2px_8px_rgba(17,17,17,0.05)] hover:shadow-[0_6px_16px_rgba(17,17,17,0.09)] rotate-[-1deg] hover:rotate-0 transition-all duration-300 text-left"
        >
          {/* Translucent Tape Strip */}
          <span
            aria-hidden="true"
            className="absolute -top-2 left-1/2 -translate-x-1/2 w-10 h-3.5 rounded-[2px] bg-[#F3E8C8]/80 border border-[#E2D4AA]/60 backdrop-blur-[1px] -rotate-2 pointer-events-none"
          />

          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-0.5" aria-label="คะแนน 5 จาก 5 ดาว">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]"
                />
              ))}
            </div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8C7B48]">
              CUSTOMER NOTE
            </span>
          </div>

          <p className="text-xs text-[#262626] leading-[1.6] line-clamp-2 font-sans break-words">
            &ldquo;{activeReview.quote?.trim()}&rdquo;
          </p>

          <div className="mt-2.5 pt-2 border-t border-black/[0.06] flex items-center justify-between text-[11px]">
            <span className="font-bold text-[#444444] font-heading">
              — {activeReview.customer_name.trim().replace(/^—\s*/, '')}
            </span>
            <span className="inline-flex items-center gap-0.5 font-bold text-[#059669] group-hover:translate-x-0.5 transition-transform font-heading">
              <span>ดูรีวิว</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </Link>
      )}

      {/* MODE 2: MINI DELIVERY SLIDE (Auto-Sliding Real Delivery Photos) */}
      {activeMode === 'delivery' && currentDelivery && (
        <Link
          href="/#showcase"
          className="group relative block rounded-xl overflow-hidden border border-[#E5E5E0] hover:border-[#111111]/40 bg-[#111111] aspect-[16/9] max-h-[152px] w-full transition-colors text-left"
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
            className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"
          />

          <div className="absolute top-2.5 left-2.5 z-10">
            <span className="px-2 py-0.5 rounded bg-black/60 backdrop-blur-xs border border-white/15 text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-300">
              DELIVERY GALLERY
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-3 z-10 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-white leading-snug font-heading truncate">
                ของถึงมือจริง · อัปเดตเรื่อยๆ
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0 pb-0.5">
              {deliverySlides.map((slide, idx) => (
                <span
                  key={slide.id}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === deliverySlideIdx % deliverySlides.length
                      ? 'w-4 bg-emerald-400'
                      : 'w-1.5 bg-white/45'
                  }`}
                />
              ))}
            </div>
          </div>
        </Link>
      )}

      {/* MODE 3: QUICK ACTION / SOCIAL EDITORIAL CARD */}
      {activeMode === 'action' && (
        <div className="rounded-xl bg-[#111111] text-white p-3.5 space-y-2.5 text-left border border-[#222222]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-emerald-400">
              US2TH CONCIERGE
            </span>
            <span className="text-[10px] text-zinc-400 font-sans">
              ราคาเหมาจ่ายจบหน้าบ้าน
            </span>
          </div>

          <p className="text-xs font-bold text-white leading-snug font-heading">
            เจอคู่ที่ใช่หรือหาไซส์ใหญ่ไม่เจอ? ส่งลิงก์ให้ทีมงานช่วยเช็คราคาฟรี
          </p>

          <div className="flex items-center gap-1.5 pt-0.5">
            <Link
              href="/#inquiry"
              className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors font-heading"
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
              className="min-h-[36px] px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-[11px] font-bold inline-flex items-center gap-1 transition-colors font-heading shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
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
              className="min-h-[36px] px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-[11px] font-bold inline-flex items-center gap-0.5 transition-colors font-heading shrink-0"
            >
              <span>FB</span>
              <ArrowUpRight className="w-3 h-3 text-zinc-400" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
