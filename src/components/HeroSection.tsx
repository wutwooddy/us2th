'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  MessageCircle,
  Send,
  ArrowRight,
  ArrowUpRight,
  ShieldCheck,
  X,
  Clock,
  Flame,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Ruler,
  Truck,
  ZoomIn,
  Camera,
  Download,
  Check,
  Share2,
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
  show_gallery?: boolean | null;
  gallery_layout?: 'row' | 'circle' | 'square' | null;
  affiliate_url: string | null;
  end_time: string | null;
  is_active: boolean;
  shipping_time: string | null;
  description: string | null;
  sizes: string | null;
  size_chart_url: string | null;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read blob as data URL'));
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

async function fetchImageAsDataUrl(src: string): Promise<string | null> {
  if (!src || src.startsWith('data:')) return null;
  const isRemote = /^https?:\/\//i.test(src);
  const proxyUrl = isRemote ? `/api/cms/image-proxy?url=${encodeURIComponent(src)}` : null;
  // Prefer same-origin image proxy first for R2/Supabase URLs (avoids CORS errors when R2 omits ACAO header)
  const tryUrls = proxyUrl ? [proxyUrl, src] : [src];
  for (const url of tryUrls) {
    try {
      const res = await fetch(url, { mode: 'cors', cache: 'force-cache' });
      if (!res.ok) continue;
      const blob = await res.blob();
      if (!blob.type.startsWith('image/')) continue;
      return await blobToDataUrl(blob);
    } catch {
      // Try next candidate URL
    }
  }
  return null;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
}

function canNativeShareImageFile(blob: Blob, filename: string): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  if (typeof File === 'undefined' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const file = new File([blob], filename, { type: 'image/png' });
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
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

function formatSizesNonBreaking(raw: string): string {
  return raw
    .trim()
    .replace(/\b(US|UK|EU|EUR|CM|JP|MM|FR|IT|BR)\s+(?=\d)/gi, '$1\u00A0')
    .replace(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/g, '$1-$2')
    .replace(/\bOne\s+Size\b/gi, 'One\u00A0Size');
}

function isCompactSizeText(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.length <= 20 && !trimmed.includes('/') && !trimmed.includes(',');
}

function splitFirstSizeToken(formatted: string): { first: string; rest: string } {
  const match = formatted.match(/^(\S+)([\s\S]*)$/);
  if (!match) return { first: formatted, rest: '' };
  return { first: match[1], rest: match[2] };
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

function getCountdownParts(
  endTimeStr: string | null,
  nowMs: number
): { hours: string; minutes: string; seconds: string; days: number } | null {
  if (!endTimeStr) return null;
  const end = new Date(endTimeStr).getTime();
  if (Number.isNaN(end)) return null;
  const diff = end - nowMs;
  if (diff <= 0) return null;

  const totalHours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    hours: pad(totalHours),
    minutes: pad(mins),
    seconds: pad(secs),
    days,
  };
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
  const [showcaseSlideIndex, setShowcaseSlideIndex] = useState(0);
  const [showcasePaused, setShowcasePaused] = useState(false);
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

  // Deal Ad Image Capture (for LINE / LINE OpenChat sharing)
  const dealCaptureRef = useRef<HTMLDivElement>(null);
  const captureToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lightboxTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const showcaseTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [capturingDeal, setCapturingDeal] = useState(false);
  const [captureToast, setCaptureToast] = useState<{
    message: string;
    blob: Blob | null;
    filename: string;
    canShare: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (captureToastTimerRef.current) {
        clearTimeout(captureToastTimerRef.current);
      }
    };
  }, []);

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
  const currentDealGalleryCount = currentDeal ? getDealGalleryUrls(currentDeal).length : 0;
  const currentDealLayout =
    currentDeal?.gallery_layout === 'circle' || currentDeal?.gallery_layout === 'square'
      ? currentDeal.gallery_layout
      : 'row';
  const shouldAutoSlideShowcase = Boolean(
    currentDeal &&
      currentDeal.show_gallery !== false &&
      (currentDealLayout === 'circle' || currentDealLayout === 'square') &&
      currentDealGalleryCount > 1 &&
      !showcasePaused &&
      !dealLightbox
  );

  useEffect(() => {
    if (!shouldAutoSlideShowcase) return;
    const timer = window.setInterval(() => {
      setShowcaseSlideIndex((prev) => (prev + 1) % currentDealGalleryCount);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [shouldAutoSlideShowcase, currentDealGalleryCount]);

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

  const handleCaptureDealImage = async (deal: Promotion) => {
    const captureNode = dealCaptureRef.current;
    if (!captureNode || capturingDeal) return;

    setCapturingDeal(true);
    const restoredImgs: Array<{ img: HTMLImageElement; originalSrc: string }> = [];
    const restoredIgnoredEls: Array<{ el: HTMLElement; originalDisplay: string }> = [];

    try {
      // Hide all [data-capture-ignore="true"] elements with display:none before measuring/capturing
      // so text rows (like "ไซส์ที่มี") expand to full 100% card width with zero clipping on narrow phones
      const ignoredElements = Array.from(
        captureNode.querySelectorAll<HTMLElement>('[data-capture-ignore="true"]')
      );
      for (const el of ignoredElements) {
        restoredIgnoredEls.push({ el, originalDisplay: el.style.display });
        el.style.display = 'none';
      }

      // Pre-inline images as data URLs (with same-origin proxy fallback) so canvas never taints on CORS
      const imgElements = Array.from(captureNode.querySelectorAll('img'));
      await Promise.all(
        imgElements.map(async (img) => {
          const currentSrc = img.getAttribute('src') || img.currentSrc || '';
          if (!currentSrc || currentSrc.startsWith('data:')) return;
          const dataUrl = await fetchImageAsDataUrl(currentSrc);
          if (dataUrl) {
            restoredImgs.push({ img, originalSrc: currentSrc });
            img.src = dataUrl;
            try {
              await img.decode();
            } catch {
              // Proceed even if decode throws
            }
          }
        })
      );

      // Wait two animation frames so reflowed 100%-width layout & fonts settle completely before snapshotting
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        await document.fonts.ready.catch(() => undefined);
      }
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );

      const { toBlob } = await import('html-to-image');
      const blob = await toBlob(captureNode, {
        pixelRatio: 2,
        width: captureNode.offsetWidth,
        height: captureNode.offsetHeight,
        backgroundColor: '#101219',
        cacheBust: true,
        filter: (node) => {
          if (node instanceof HTMLElement && node.dataset?.captureIgnore === 'true') {
            return false;
          }
          return true;
        },
      });

      if (!blob) {
        throw new Error('ไม่สามารถสร้างไฟล์รูปภาพดีลได้');
      }

      const safeSlug =
        deal.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 32) || `deal-${deal.id}`;
      const filename = `us2th-flash-deal-${safeSlug}.png`;

      let copiedToClipboard = false;
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.write === 'function' &&
        typeof ClipboardItem !== 'undefined'
      ) {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          copiedToClipboard = true;
        } catch {
          copiedToClipboard = false;
        }
      }

      if (!copiedToClipboard) {
        triggerBlobDownload(blob, filename);
      }

      if (captureToastTimerRef.current) {
        clearTimeout(captureToastTimerRef.current);
      }
      const shareSupported = canNativeShareImageFile(blob, filename);
      setCaptureToast({
        message: copiedToClipboard
          ? 'คัดลอกภาพดีลแล้ว! นำไปวางส่งต่อได้เลย'
          : 'ดาวน์โหลดภาพดีล (.png) เรียบร้อยแล้ว! นำไปส่งต่อได้เลย',
        blob,
        filename,
        canShare: shareSupported,
      });
      captureToastTimerRef.current = setTimeout(() => setCaptureToast(null), 6500);
    } catch (err) {
      console.error('Failed to capture deal image:', err);
      if (captureToastTimerRef.current) {
        clearTimeout(captureToastTimerRef.current);
      }
      setCaptureToast({
        message: 'ไม่สามารถแคปภาพดีลได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
        blob: null,
        filename: '',
        canShare: false,
      });
      captureToastTimerRef.current = setTimeout(() => setCaptureToast(null), 4000);
    } finally {
      for (const { el, originalDisplay } of restoredIgnoredEls) {
        el.style.display = originalDisplay;
      }
      for (const { img, originalSrc } of restoredImgs) {
        img.src = originalSrc;
      }
      setCapturingDeal(false);
    }
  };

  const handleShareCapturedBlob = async (blob: Blob, filename: string) => {
    try {
      const file = new File([blob], filename, { type: 'image/png' });
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          files: [file],
          title: 'US2TH Flash Deal',
        });
        return;
      }
    } catch (err) {
      // Ignore user cancel (AbortError); fallback to download on other errors
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
    triggerBlobDownload(blob, filename);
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
                const countdownParts = getCountdownParts(currentDeal.end_time, now);
                const sizeChartUrl = resolveDealSizeChartUrl(currentDeal);
                const discountPct = computeDiscountPercent(
                  currentDeal.deal_price,
                  currentDeal.original_price
                );
                const galleryImages = getDealGalleryUrls(currentDeal);
                const shouldShowThumbnails =
                  currentDeal.show_gallery !== false && galleryImages.length > 0;
                const galleryLayout =
                  currentDeal.gallery_layout === 'circle' ||
                  currentDeal.gallery_layout === 'square'
                    ? currentDeal.gallery_layout
                    : 'row';
                const activeShowcaseIdx =
                  galleryImages.length > 0
                    ? showcaseSlideIndex % galleryImages.length
                    : 0;
                const lightboxImages = getDealShowcaseImages(currentDeal);
                const openLightboxAt = (idx: number) => {
                  if (lightboxImages.length === 0) return;
                  setDealLightbox({
                    images: lightboxImages,
                    index: Math.min(Math.max(0, idx), lightboxImages.length - 1),
                    title: currentDeal.title,
                  });
                };

                // Dynamic thumbnail grid & height based on actual gallery count (1..6) for `row` layout
                // For 5-6 items on narrow mobile (<640px), use smooth horizontal snap-scroll strip so thumbnails stay tappable
                const thumbContainerClass =
                  galleryImages.length === 1
                    ? 'flex items-center'
                    : galleryImages.length === 2
                    ? 'grid grid-cols-2 gap-2'
                    : galleryImages.length === 3
                    ? 'grid grid-cols-3 gap-2'
                    : galleryImages.length === 4
                    ? 'grid grid-cols-4 gap-1.5'
                    : galleryImages.length === 5
                    ? 'flex gap-2 overflow-x-auto no-scrollbar pb-0.5 snap-x snap-mandatory sm:grid sm:grid-cols-5 sm:gap-1.5 sm:overflow-visible sm:pb-0'
                    : 'flex gap-2 overflow-x-auto no-scrollbar pb-0.5 snap-x snap-mandatory sm:grid sm:grid-cols-6 sm:gap-1.5 sm:overflow-visible sm:pb-0';

                const thumbButtonClass =
                  galleryImages.length === 1
                    ? 'w-[172px] sm:w-[200px] max-w-full h-28 sm:h-32 aspect-[4/3]'
                    : galleryImages.length === 2
                    ? 'w-full h-24 sm:h-28'
                    : galleryImages.length === 3
                    ? 'w-full h-20 sm:h-24'
                    : galleryImages.length === 4
                    ? 'w-full h-16 sm:h-16'
                    : 'w-16 h-16 shrink-0 snap-start sm:w-full sm:h-16';

                return (
                  <div className="p-[2.5px] rounded-xl bg-gradient-to-br from-amber-300 via-orange-500 to-red-600 flash-deal-frame flex-1 flex flex-col min-h-0 min-w-0">
                    <article className="relative rounded-[9.5px] overflow-hidden bg-[#101219] text-white flex flex-col flex-1 min-h-[490px] sm:min-h-[536px] lg:min-h-0 lg:h-full group text-left">
                      {/* CAPTURE ZONE: Full-Bleed Cover Image + Ad Content (from top edge through sizes — EXCLUDES bottom CTA bar) */}
                      <div
                        ref={dealCaptureRef}
                        onClick={() => openLightboxAt(0)}
                        className={`relative flex-1 min-h-0 w-full overflow-hidden bg-[#181B24] flex flex-col justify-between ${
                          lightboxImages.length > 0 ? 'cursor-zoom-in' : ''
                        }`}
                      >
                        <SafeImage
                          src={currentDeal.img_url}
                          alt={currentDeal.title}
                          loading="eager"
                          className="absolute inset-0 block w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                        />

                        {/* Top dark vignette so yellow badge & floating digital countdown pop */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 top-0 h-[34%] bg-gradient-to-b from-black/88 via-black/45 to-transparent"
                        />

                        {/* Deep bottom gradient overlay for gallery thumbnails, title, price & sizes */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-[78%] bg-gradient-to-t from-black/95 via-black/72 to-transparent"
                        />

                        {/* TOP OVERLAY: Left Yellow "⚡ FLASH DEAL • ดีลด่วนพิเศษ" | Right "สิ้นสุดใน" + Borderless HH : MM : SS */}
                        <div className="relative z-10 p-3 sm:p-4 space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-w-0">
                            <span className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-1 rounded-md bg-gradient-to-r from-yellow-300 via-yellow-400 to-amber-400 border border-yellow-100/90 text-black text-[10.5px] sm:text-xs font-heading font-extrabold tracking-wide max-w-full shrink-0 shadow-[0_6px_18px_-4px_rgba(250,204,21,0.75)] flash-deal-badge-pulse">
                              <span className="relative flex h-2 w-2 shrink-0">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-600 opacity-90" />
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600" />
                              </span>
                              <span className="truncate">⚡ FLASH DEAL • ดีลด่วนพิเศษ</span>
                            </span>

                            {countdownParts && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                aria-label={`สิ้นสุดใน ${countdownParts.hours} ชั่วโมง ${countdownParts.minutes} นาที ${countdownParts.seconds} วินาที`}
                                className="inline-flex items-baseline gap-1 sm:gap-1.5 shrink-0 ml-auto whitespace-nowrap"
                              >
                                <span className="text-[10.5px] sm:text-xs font-heading font-semibold text-amber-200/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] whitespace-nowrap">
                                  สิ้นสุดใน
                                </span>
                                <div className="inline-flex items-baseline gap-0.5 sm:gap-1 font-mono font-black text-[22px] sm:text-[28px] lg:text-[26px] xl:text-[32px] leading-none tracking-tight tabular-nums whitespace-nowrap text-amber-300 drop-shadow-[0_3px_12px_rgba(0,0,0,0.95)]">
                                  <span className="text-white">{countdownParts.hours}</span>
                                  <span
                                    aria-hidden="true"
                                    className="flash-colon-blink text-amber-400 select-none"
                                  >
                                    :
                                  </span>
                                  <span className="text-amber-300">{countdownParts.minutes}</span>
                                  <span
                                    aria-hidden="true"
                                    className="flash-colon-blink text-amber-400 select-none"
                                  >
                                    :
                                  </span>
                                  <span className="text-amber-300">{countdownParts.seconds}</span>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Subtle Utility Controls Row (Pager / FB Link — excluded from captured image) */}
                          {(activeDeals.length > 1 || currentDeal.affiliate_url) && (
                            <div
                              data-capture-ignore="true"
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center justify-end gap-1.5"
                            >
                              {activeDeals.length > 1 && (
                                <div className="inline-flex items-center gap-0.5 bg-black/70 backdrop-blur-xs border border-white/25 rounded-full px-1.5 py-0.5 text-[11px] font-mono font-bold text-white">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveDealIndex((prev) =>
                                        prev <= 0 ? activeDeals.length - 1 : prev - 1
                                      );
                                      setShowcaseSlideIndex(0);
                                    }}
                                    className="w-7 h-7 sm:w-6 sm:h-6 flex items-center justify-center hover:text-amber-300 transition-colors cursor-pointer"
                                    aria-label="ดีลก่อนหน้า"
                                  >
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="px-0.5">
                                    {safeDealIndex + 1}/{activeDeals.length}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveDealIndex((prev) =>
                                        prev >= activeDeals.length - 1 ? 0 : prev + 1
                                      );
                                      setShowcaseSlideIndex(0);
                                    }}
                                    className="w-7 h-7 sm:w-6 sm:h-6 flex items-center justify-center hover:text-amber-300 transition-colors cursor-pointer"
                                    aria-label="ดีลถัดไป"
                                  >
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}

                              {currentDeal.affiliate_url && (
                                <a
                                  href={currentDeal.affiliate_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    trackEvent('click_flashsale_deal', {
                                      deal_id: currentDeal.id,
                                      deal_title: currentDeal.title,
                                      deal_price: currentDeal.deal_price,
                                      source: 'hero_external_post',
                                    });
                                  }}
                                  title="ดูโพสต์ต้นฉบับบน Facebook"
                                  className="w-8 h-8 sm:w-7 sm:h-7 rounded-md bg-black/65 hover:bg-black/90 backdrop-blur-xs border border-white/25 text-white/90 hover:text-white flex items-center justify-center transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          )}
                        </div>

                        {/* BOTTOM OVERLAY: Gallery (`circle` / `square` / `row`) -> Title -> Price -> Sizes & Capture Button */}
                        <div className="relative z-10 px-3.5 pb-3 sm:px-4.5 sm:pb-4 pt-1 flex flex-col gap-2 min-w-0">
                          {/* Product Gallery + Title grouped tightly */}
                          <div className="flex flex-col items-start min-w-0">
                            {/* Large `circle` or `square` showcase — left-aligned directly above title with inner overlay dots */}
                            {shouldShowThumbnails &&
                              (galleryLayout === 'circle' || galleryLayout === 'square') && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  onMouseEnter={() => setShowcasePaused(true)}
                                  onMouseLeave={() => setShowcasePaused(false)}
                                  onTouchStart={(e) => {
                                    if (galleryImages.length <= 1) return;
                                    const t = e.touches[0];
                                    if (t) {
                                      showcaseTouchStartRef.current = { x: t.clientX, y: t.clientY };
                                    }
                                  }}
                                  onTouchEnd={(e) => {
                                    if (galleryImages.length <= 1 || !showcaseTouchStartRef.current) return;
                                    const t = e.changedTouches[0];
                                    if (!t) return;
                                    const dx = t.clientX - showcaseTouchStartRef.current.x;
                                    const dy = t.clientY - showcaseTouchStartRef.current.y;
                                    showcaseTouchStartRef.current = null;
                                    if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                                      e.stopPropagation();
                                      setShowcaseSlideIndex((prev) =>
                                        dx < 0
                                          ? (prev + 1) % galleryImages.length
                                          : prev <= 0
                                          ? galleryImages.length - 1
                                          : prev - 1
                                      );
                                    }
                                  }}
                                  className="mb-1.5 flex items-start justify-start max-w-full"
                                >
                                  <div
                                    className={`group/thumb relative w-36 h-36 min-[390px]:w-44 min-[390px]:h-44 sm:w-48 sm:h-48 lg:w-[188px] lg:h-[188px] xl:w-[216px] xl:h-[216px] overflow-hidden border-[2.5px] border-white/95 hover:border-amber-300 bg-black/75 shadow-[0_14px_34px_-10px_rgba(0,0,0,0.95)] transition-transform duration-300 hover:scale-[1.02] shrink-0 ${
                                      galleryLayout === 'circle'
                                        ? 'rounded-full'
                                        : 'aspect-square rounded-2xl'
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => openLightboxAt(activeShowcaseIdx)}
                                      title="คลิกเพื่อดูรูปสินค้าขนาดใหญ่"
                                      className="relative block w-full h-full cursor-pointer"
                                    >
                                      {galleryImages.map((imgUrl, idx) => (
                                        <SafeImage
                                          key={`${imgUrl}-showcase-${idx}`}
                                          src={imgUrl}
                                          alt={`${currentDeal.title} รูปที่ ${idx + 1}`}
                                          loading={idx === 0 ? 'eager' : 'lazy'}
                                          className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-out ${
                                            idx === activeShowcaseIdx
                                              ? 'opacity-100 scale-100 z-10'
                                              : 'opacity-0 scale-105 z-0 pointer-events-none'
                                          }`}
                                        />
                                      ))}
                                      <span className="absolute inset-0 z-20 bg-black/25 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center text-white">
                                        <ZoomIn className="w-6 h-6 drop-shadow-sm" />
                                      </span>
                                    </button>

                                    {galleryImages.length > 1 && (
                                      <div
                                        data-capture-ignore="true"
                                        onClick={(e) => e.stopPropagation()}
                                        className={`absolute left-1/2 -translate-x-1/2 z-30 flex items-center justify-center gap-1 px-1.5 py-1 rounded-full bg-black/50 backdrop-blur-xs max-w-[85%] ${
                                          galleryLayout === 'circle' ? 'bottom-3' : 'bottom-2'
                                        }`}
                                      >
                                        {galleryImages.map((_, idx) => (
                                          <button
                                            key={`showcase-dot-${idx}`}
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setShowcaseSlideIndex(idx);
                                            }}
                                            aria-label={`ดูรูปที่ ${idx + 1}`}
                                            className={`h-1.5 rounded-full transition-all cursor-pointer shrink-0 ${
                                              idx === activeShowcaseIdx
                                                ? 'w-3 sm:w-3.5 bg-amber-300 shadow-xs'
                                                : 'w-1.5 bg-white/70 hover:bg-white'
                                            }`}
                                          />
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}

                            {/* Row Thumbnails (only when `row` layout + show_gallery !== false + gallery_urls > 0) */}
                            {shouldShowThumbnails && galleryLayout === 'row' && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className={`w-full min-w-0 mb-2 ${thumbContainerClass}`}
                              >
                                {galleryImages.map((thumbUrl, idx) => (
                                  <button
                                    key={`${thumbUrl}-${idx}`}
                                    type="button"
                                    onClick={() => openLightboxAt(idx)}
                                    title={`ดูรูปสินค้าที่ ${idx + 1} / ${galleryImages.length}`}
                                    className={`group/thumb relative rounded-lg overflow-hidden border-[1.5px] border-white/90 hover:border-amber-300 bg-black/70 shadow-md transition-all duration-200 hover:scale-[1.03] cursor-pointer ${thumbButtonClass}`}
                                  >
                                    <SafeImage
                                      src={thumbUrl}
                                      alt={`${currentDeal.title} รูปที่ ${idx + 1}`}
                                      loading="lazy"
                                      className="w-full h-full object-cover"
                                    />
                                    <span className="absolute inset-0 bg-black/30 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center text-white">
                                      <ZoomIn className="w-4 h-4 drop-shadow-xs" />
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Product Title & Optional 1-line Description */}
                            <div className="w-full min-w-0 space-y-0.5">
                              <h3 className="text-[15px] sm:text-lg font-bold !text-white leading-snug line-clamp-2 font-heading break-words drop-shadow-xs">
                                {currentDeal.title}
                              </h3>
                              {currentDeal.description && (
                                <p className="text-xs text-white/80 line-clamp-1 font-sans break-words">
                                  {currentDeal.description}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Deal Price Block ("เหลือแค่เพียง ฿X,XXX" + "ส่งฟรี! ทั่วไทย" + Original Price & Discount %) */}
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-xs sm:text-sm font-bold text-amber-200 font-heading whitespace-nowrap">
                                  เหลือแค่เพียง
                                </span>
                                <span className="text-2xl sm:text-[30px] font-black text-amber-300 font-mono leading-none tracking-tight drop-shadow-[0_2px_10px_rgba(251,191,36,0.35)]">
                                  {formatPriceString(currentDeal.deal_price)}
                                </span>
                              </div>

                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500 border border-emerald-300/70 text-white text-[11px] font-heading font-extrabold tracking-wide shadow-sm whitespace-nowrap">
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

                          {/* Sizes & Shipping + Bottom-Right "แคปภาพ" Button (hidden via display:none during capture for full 100% width) */}
                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 text-xs font-sans min-w-0 w-full">
                            <div
                              className={`flex flex-wrap items-center gap-x-2 gap-y-1.5 min-w-0 ${
                                capturingDeal ? 'w-full flex-none' : 'flex-1'
                              }`}
                            >
                              {currentDeal.sizes &&
                                (() => {
                                  const formattedSizes = formatSizesNonBreaking(currentDeal.sizes);
                                  if (isCompactSizeText(currentDeal.sizes)) {
                                    return (
                                      <p className="text-white/95 leading-snug whitespace-nowrap shrink-0 overflow-visible">
                                        <span className="text-white/65 font-medium">
                                          ไซส์ที่มี:{'\u00A0'}
                                        </span>
                                        <span className="font-semibold">{formattedSizes}</span>
                                      </p>
                                    );
                                  }
                                  const { first, rest } = splitFirstSizeToken(formattedSizes);
                                  return (
                                    <p className="text-white/95 leading-snug break-words overflow-visible min-w-0">
                                      <span className="whitespace-nowrap">
                                        <span className="text-white/65 font-medium">
                                          ไซส์ที่มี:{'\u00A0'}
                                        </span>
                                        <span className="font-semibold">{first}</span>
                                      </span>
                                      {rest && <span className="font-semibold">{rest}</span>}
                                    </p>
                                  );
                                })()}
                              {currentDeal.shipping_time && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/65 border border-amber-400/40 text-amber-200 text-[11px] font-semibold whitespace-nowrap">
                                  <Truck className="w-3 h-3 text-amber-300 shrink-0" />
                                  <span>{currentDeal.shipping_time}</span>
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              data-capture-ignore="true"
                              disabled={capturingDeal}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleCaptureDealImage(currentDeal);
                              }}
                              title="คัดลอกหรือดาวน์โหลดภาพดีลนี้ (ไม่ติดแถบปุ่มล่าง)"
                              aria-label="แคปภาพดีล"
                              className={
                                capturingDeal
                                  ? 'hidden'
                                  : 'min-h-[38px] sm:min-h-[32px] px-3 sm:px-2.5 rounded-lg sm:rounded-md bg-black/75 hover:bg-black/95 disabled:opacity-60 backdrop-blur-xs border border-white/25 text-white/95 hover:text-amber-300 inline-flex items-center gap-1.5 sm:gap-1 text-xs sm:text-[11px] font-heading font-semibold transition-colors cursor-pointer shrink-0 ml-auto'
                              }
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span>แคปภาพ</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Compact Action Strip Flush at Bottom Edge (Touch-Friendly >= 44px even at 360px) */}
                      <div className="relative z-10 bg-[#090B11] border-t border-amber-400/25 px-2.5 sm:px-3 py-2.5 flex items-stretch gap-2 shrink-0 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleOrderDeal(currentDeal)}
                          className="flash-cta-shimmer flex-1 min-w-0 min-h-[44px] px-3 sm:px-4 bg-gradient-to-r from-amber-400 via-orange-500 to-red-600 hover:from-amber-300 hover:via-orange-400 hover:to-red-500 text-white text-[13px] sm:text-[15px] font-extrabold rounded-lg flex items-center justify-center gap-1 sm:gap-1.5 transition-all font-heading tracking-wide cursor-pointer tactile-btn shadow-[0_10px_24px_-6px_rgba(239,68,68,0.75)] [text-shadow:0_1px_2px_rgba(0,0,0,0.35)] whitespace-nowrap"
                        >
                          <span className="truncate">⚡ ฝากสั่งซื้อดีลนี้ด่วน</span>
                          <ArrowRight className="w-4 h-4 shrink-0" />
                        </button>

                        {sizeChartUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setSizeChartBroken(false);
                              setSizeChartModalUrl(sizeChartUrl);
                            }}
                            className="min-h-[44px] px-2.5 sm:px-3.5 bg-white/12 hover:bg-white/22 border border-white/25 text-white text-[11px] sm:text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-all cursor-pointer font-heading shrink-0 tactile-btn whitespace-nowrap"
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

      {/* Floating Toast after Capturing Deal Ad Image (Always above StickyMobileBottomBar) */}
      {captureToast && (
        <div
          role="status"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-1.5rem)] max-w-md bg-[#101219] text-white px-3.5 sm:px-4 py-3 rounded-2xl shadow-2xl border border-amber-400/50 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs sm:text-sm font-bold leading-snug break-words">
              {captureToast.message}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            {captureToast.blob && captureToast.canShare && (
              <button
                type="button"
                onClick={() => {
                  if (captureToast.blob) {
                    void handleShareCapturedBlob(captureToast.blob, captureToast.filename);
                  }
                }}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-[11px] font-heading font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>แชร์รูป</span>
              </button>
            )}
            {captureToast.blob && (
              <button
                type="button"
                onClick={() => {
                  if (captureToast.blob) {
                    triggerBlobDownload(captureToast.blob, captureToast.filename);
                  }
                }}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-black text-[11px] font-heading font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>ดาวน์โหลด</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCaptureToast(null)}
              aria-label="ปิดการแจ้งเตือน"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-white/65 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Deal Order Modal */}
      {showDealModal && (
        <div
          onClick={() => setShowDealModal(false)}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#141712]/65 backdrop-blur-xs"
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

      {/* Deal Gallery Lightbox Modal (Full-Screen Unobstructed Image Viewer with Touch Swipe) */}
      {dealLightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`ดูรูปภาพสินค้า ${dealLightbox.title}`}
          onClick={() => setDealLightbox(null)}
          className="fixed inset-0 z-[60] bg-black/94 backdrop-blur-sm flex flex-col items-center justify-between p-3 sm:p-6"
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
                {dealLightbox.images.length > 1 ? (
                  <>
                    <span className="sm:hidden"> • ปัดซ้าย-ขวาเพื่อเลื่อนรูป</span>
                    <span className="hidden sm:inline"> • ใช้ลูกศรซ้าย-ขวา หรือ Esc เพื่อปิด</span>
                  </>
                ) : (
                  <span className="hidden sm:inline"> • กด Esc หรือคลิกพื้นที่ว่างเพื่อปิด</span>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDealLightbox(null)}
              aria-label="ปิดหน้าต่างดูรูปใหญ่"
              className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 active:bg-white/30 border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Center Image + Left/Right Controls + Touch Swipe */}
          <div
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              if (dealLightbox.images.length <= 1) return;
              const t = e.touches[0];
              if (t) {
                lightboxTouchStartRef.current = { x: t.clientX, y: t.clientY };
              }
            }}
            onTouchEnd={(e) => {
              if (dealLightbox.images.length <= 1 || !lightboxTouchStartRef.current) return;
              const t = e.changedTouches[0];
              if (!t) return;
              const dx = t.clientX - lightboxTouchStartRef.current.x;
              const dy = t.clientY - lightboxTouchStartRef.current.y;
              lightboxTouchStartRef.current = null;
              if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                setDealLightbox((prev) =>
                  prev
                    ? {
                        ...prev,
                        index:
                          dx < 0
                            ? prev.index >= prev.images.length - 1
                              ? 0
                              : prev.index + 1
                            : prev.index <= 0
                            ? prev.images.length - 1
                            : prev.index - 1,
                      }
                    : null
                );
              }
            }}
            className="relative flex-1 w-full max-w-5xl flex items-center justify-center my-2 sm:my-3 min-h-0 touch-pan-y"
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
                className="absolute left-1 sm:left-3 z-10 w-11 h-11 rounded-full bg-black/70 hover:bg-black/90 active:bg-black border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shadow-lg"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={dealLightbox.images[dealLightbox.index]}
              alt={`${dealLightbox.title} ภาพที่ ${dealLightbox.index + 1}`}
              className="max-h-[70vh] sm:max-h-[74vh] max-w-full w-auto h-auto object-contain rounded-xl shadow-2xl select-none"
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
                className="absolute right-1 sm:right-3 z-10 w-11 h-11 rounded-full bg-black/70 hover:bg-black/90 active:bg-black border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shadow-lg"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          {/* Bottom Thumbnail Strip (mx-auto w-fit avoids left-edge clip on overflow-x) */}
          {dealLightbox.images.length > 1 ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full overflow-x-auto no-scrollbar py-1"
            >
              <div className="flex items-center gap-2 w-fit mx-auto px-2">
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
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#141712]/65 backdrop-blur-xs"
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
