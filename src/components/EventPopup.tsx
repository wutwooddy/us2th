'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Sparkles, X } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import {
  buildEventPopupScheduleOrFilter,
  isEventPopupLive,
  isMissingPopupsTableError,
  normalizeAutoCloseSeconds,
  sanitizePopupCtaUrl,
  type EventPopupRecord,
} from '@/lib/eventPopupUtils';
import SafeImage from '@/components/SafeImage';

const DISMISSED_STORAGE_KEY = 'us2th_dismissed_event_popups';
const MAX_STORED_DISMISSED_IDS = 50;

function readDismissedPopupIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(DISMISSED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string' && item.length > 0));
  } catch {
    return new Set();
  }
}

function recordDismissedPopupId(popupId: string) {
  if (typeof window === 'undefined' || !popupId) return;
  try {
    const existing = Array.from(readDismissedPopupIds());
    if (!existing.includes(popupId)) {
      existing.push(popupId);
    }
    const trimmed = existing.slice(-MAX_STORED_DISMISSED_IDS);
    window.localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

interface EventPopupProps {
  /** Prefetched active popup from Homepage SSR */
  initialPopup?: EventPopupRecord | null;
  /** When provided, renders immediately as a CMS preview without reading/writing localStorage */
  previewPopup?: EventPopupRecord | null;
  /** Callback invoked when CMS preview modal closes */
  onPreviewClose?: () => void;
}

export default function EventPopup({
  initialPopup = null,
  previewPopup = null,
  onPreviewClose,
}: EventPopupProps) {
  const isPreview = Boolean(previewPopup);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const isPausedRef = useRef(false);
  const titleId = useId();

  const [livePopup, setLivePopup] = useState<EventPopupRecord | null>(null);
  const [isHoverPaused, setIsHoverPaused] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  const activePopup = isPreview ? previewPopup : livePopup;
  const activePopupId = activePopup?.id ?? null;
  const autoCloseSeconds = normalizeAutoCloseSeconds(activePopup?.auto_close_seconds);

  // Storefront mode: resolve live scheduled popup (SSR initial + client-side check for exact midnight precision)
  useEffect(() => {
    if (isPreview) return;

    let cancelled = false;

    const resolvePopup = async () => {
      const dismissed = readDismissedPopupIds();
      const nowMs = Date.now();

      if (
        initialPopup &&
        isEventPopupLive(initialPopup, nowMs) &&
        !dismissed.has(initialPopup.id)
      ) {
        if (!cancelled) {
          setLivePopup(initialPopup);
        }
        return;
      }

      // Lightweight client-side check handles exact start times (e.g. midnight) even while ISR cache is warm
      try {
        const nowIso = new Date(nowMs).toISOString();
        const { data, error } = await supabase
          .from('event_popups')
          .select('*')
          .eq('is_active', true)
          .or(buildEventPopupScheduleOrFilter(nowIso))
          .order('created_at', { ascending: false })
          .limit(5);

        if (cancelled) return;
        if (error) {
          if (!isMissingPopupsTableError(error)) {
            console.warn('EventPopup client query warning:', error.message);
          }
          return;
        }

        const candidate = ((data || []) as EventPopupRecord[]).find(
          (row) => isEventPopupLive(row, Date.now()) && !dismissed.has(row.id)
        );
        if (candidate && !cancelled) {
          setLivePopup(candidate);
        }
      } catch {
        // Silently ignore network/table errors so storefront is never disrupted
      }
    };

    void resolvePopup();

    return () => {
      cancelled = true;
    };
  }, [initialPopup, isPreview]);

  // Open native <dialog> via showModal() whenever an active popup is mounted
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !activePopupId) return;

    if (!dialog.open) {
      try {
        dialog.showModal();
      } catch {
        // Ignore if already open or detached
      }
    }
  }, [activePopupId]);

  // Light-dismiss fallback for browsers without native <dialog closedby="any"> support (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !activePopupId) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [activePopupId]);

  // Auto-close countdown timer with smooth progress bar + pause on hover/focus
  useEffect(() => {
    if (!activePopupId || autoCloseSeconds <= 0) return;

    const totalMs = autoCloseSeconds * 1000;
    let remainingMs = totalMs;
    let lastTick: number | null = null;
    let lastShownSec = -1;
    let rafId = 0;

    isPausedRef.current = false;

    const step = (timestamp: number) => {
      if (lastTick !== null && !isPausedRef.current) {
        const delta = Math.max(0, Math.min(250, timestamp - lastTick));
        remainingMs = Math.max(0, remainingMs - delta);
      }
      lastTick = timestamp;

      const ratio = Math.max(0, Math.min(1, remainingMs / totalMs));
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio})`;
      }

      const secLeft = Math.ceil(remainingMs / 1000);
      if (secLeft !== lastShownSec) {
        lastShownSec = secLeft;
        setRemainingSeconds(secLeft);
      }

      if (remainingMs <= 0) {
        const dialog = dialogRef.current;
        if (dialog && dialog.open) {
          dialog.close('auto-close');
        }
        return;
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [activePopupId, autoCloseSeconds]);

  const handleCloseButton = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close('user-close');
    } else if (isPreview) {
      onPreviewClose?.();
    } else {
      if (activePopup?.id) recordDismissedPopupId(activePopup.id);
      setLivePopup(null);
    }
  }, [activePopup, isPreview, onPreviewClose]);

  const handleDialogClose = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    isPausedRef.current = false;
    setIsHoverPaused(false);

    if (isPreview) {
      onPreviewClose?.();
    } else {
      if (activePopup?.id) {
        recordDismissedPopupId(activePopup.id);
      }
      setLivePopup(null);
    }
  }, [activePopup, isPreview, onPreviewClose]);

  const handlePause = () => {
    if (autoCloseSeconds <= 0) return;
    isPausedRef.current = true;
    setIsHoverPaused(true);
  };

  const handleResume = () => {
    if (autoCloseSeconds <= 0) return;
    isPausedRef.current = false;
    setIsHoverPaused(false);
  };

  if (!activePopup) return null;

  const hasImage = Boolean(activePopup.image_url?.trim());
  const ctaUrl = sanitizePopupCtaUrl(activePopup.cta_url);
  const ctaLabel = activePopup.cta_label?.trim() || '';
  const hasCta = Boolean(ctaLabel && ctaUrl);
  const isExternalCta = Boolean(ctaUrl && /^https?:\/\//i.test(ctaUrl));
  const displayedCountdownSec = remainingSeconds > 0 ? remainingSeconds : autoCloseSeconds;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleDialogClose}
      onMouseEnter={handlePause}
      onMouseLeave={handleResume}
      onFocusCapture={handlePause}
      onBlurCapture={handleResume}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="event-popup-dialog m-auto w-[calc(100%-2rem)] max-w-[440px] sm:max-w-[480px] max-h-[90dvh] rounded-md bg-[#FAF9F6] border border-[#E5E2DA] p-0 text-left text-[#111111] shadow-[0_24px_64px_rgba(17,17,17,0.22)] overflow-hidden flex-col"
    >
      <div className="relative flex flex-col max-h-[90dvh] w-full overflow-hidden">
        {/* Always-visible X close button */}
        <button
          type="button"
          onClick={handleCloseButton}
          autoFocus
          aria-label="ปิดหน้าต่าง"
          className={`absolute top-3 right-3 z-20 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3A2B] ${
            hasImage
              ? 'bg-[#111111]/75 hover:bg-[#111111] text-white backdrop-blur-xs border border-white/25 shadow-sm'
              : 'bg-[#FFFFFF] hover:bg-[#EFECE4] text-[#333333] hover:text-[#111111] border border-[#E5E2DA] shadow-2xs'
          }`}
        >
          <X className="w-4 h-4 stroke-[2.25]" />
        </button>

        {/* Preview Pill Badge (CMS Preview only) */}
        {isPreview && (
          <span className="absolute top-3 left-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1A3A2B]/90 text-white text-[11px] font-mono font-bold uppercase tracking-wider backdrop-blur-xs shadow-xs">
            <Sparkles className="w-3 h-3" />
            PREVIEW
          </span>
        )}

        {/* Scrollable Editorial Card Body (prevents overflow on small phones) */}
        <div className="overflow-y-auto overscroll-contain flex-1 min-h-0">
          {hasImage && (
            <div className="w-full bg-[#141712] overflow-hidden border-b border-[#E5E2DA]">
              <SafeImage
                src={activePopup.image_url}
                alt={activePopup.title}
                loading="eager"
                className="block w-full h-auto max-h-[54dvh] object-cover"
              />
            </div>
          )}

          <div
            className={`px-6 sm:px-7 py-5 sm:py-6 space-y-3.5 text-center bg-[#FFFFFF] ${
              !hasImage ? 'pt-12' : ''
            }`}
          >
            <span className="inline-flex items-center justify-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#1A3A2B]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1A3A2B]" aria-hidden="true" />
              US2TH SPECIAL EVENT
            </span>

            <h1
              id={titleId}
              className="text-xl sm:text-2xl font-bold text-[#111111] font-heading leading-[1.3] tracking-tight break-words"
            >
              {activePopup.title}
            </h1>

            {activePopup.message && (
              <p className="text-sm sm:text-[15px] text-[#4A4A4A] leading-relaxed whitespace-pre-line font-sans break-words max-w-[42ch] mx-auto">
                {activePopup.message}
              </p>
            )}

            {hasCta && ctaUrl && (
              <div className="pt-2">
                {isExternalCta ? (
                  <a
                    href={ctaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleCloseButton}
                    className="w-full min-h-[46px] px-5 rounded-sm bg-[#1A3A2B] hover:bg-[#132B20] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors font-heading tracking-wide tactile-btn"
                  >
                    <span>{ctaLabel}</span>
                    <ArrowUpRight className="w-4 h-4 shrink-0" />
                  </a>
                ) : (
                  <Link
                    href={ctaUrl}
                    onClick={handleCloseButton}
                    className="w-full min-h-[46px] px-5 rounded-sm bg-[#1A3A2B] hover:bg-[#132B20] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors font-heading tracking-wide tactile-btn"
                  >
                    <span>{ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Optional Auto-Close Countdown Progress Strip */}
        {autoCloseSeconds > 0 && (
          <div className="shrink-0 bg-[#FAF9F6] border-t border-[#E5E2DA]">
            <div className="px-4 py-1.5 flex items-center justify-between text-[11px] text-[#666666] font-sans">
              <span>
                {isHoverPaused
                  ? 'หยุดนับชั่วคราว (นำเมาส์ออกเพื่อดำเนินการต่อ)'
                  : `ปิดอัตโนมัติใน ${displayedCountdownSec} วินาที`}
              </span>
              <span className="font-mono text-[#1A3A2B] font-semibold">
                {isHoverPaused ? 'PAUSED' : `${displayedCountdownSec}s`}
              </span>
            </div>
            <div className="w-full h-1 bg-[#E5E2DA] overflow-hidden">
              <div
                ref={progressBarRef}
                className="h-full w-full bg-[#1A3A2B] origin-left will-change-transform"
              />
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
