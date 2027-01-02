'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, Plus } from 'lucide-react';
import SafeImage from '@/components/SafeImage';

export interface DeliveryItem {
  id: number;
  title?: string | null;
  country?: string | null;
  category?: string | null;
  price?: string | null;
  image_url: string | null;
  is_visible?: boolean;
  is_pinned?: boolean;
  sort_order?: number | null;
  created_at?: string | null;
}

export const defaultDeliveredItems: DeliveryItem[] = [
  {
    id: 1,
    title: 'US2TH Delivery 1',
    image_url:
      'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&q=80&w=600',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 2,
    title: 'US2TH Delivery 2',
    image_url:
      'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=600',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 3,
    title: 'US2TH Delivery 3',
    image_url:
      'https://images.unsplash.com/photo-1559563458-527698bf5295?auto=format&fit=crop&q=80&w=600',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 4,
    title: 'US2TH Delivery 4',
    image_url:
      'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&q=80&w=600',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 5,
    title: 'US2TH Delivery 5',
    image_url:
      'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&q=80&w=600',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 6,
    title: 'US2TH Delivery 6',
    image_url:
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=600',
    is_visible: true,
    is_pinned: false,
  },
];

const INITIAL_VISIBLE_COUNT = 18;
const LOAD_MORE_STEP = 18;

export default function DeliveredGallery({
  initialDeliveries,
}: {
  initialDeliveries?: DeliveryItem[];
}) {
  const photos = useMemo(() => {
    const live = (initialDeliveries || [])
      .filter((item) => item.is_visible !== false && Boolean(item.image_url?.trim()))
      .slice()
      .sort((a, b) => {
        const orderA =
          typeof a.sort_order === 'number' && Number.isFinite(a.sort_order)
            ? a.sort_order
            : Number.MAX_SAFE_INTEGER;
        const orderB =
          typeof b.sort_order === 'number' && Number.isFinite(b.sort_order)
            ? b.sort_order
            : Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;

        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
      });
    return live.length > 0 ? live : defaultDeliveredItems;
  }, [initialDeliveries]);

  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const contentBoxRef = useRef<HTMLDivElement>(null);
  const touchStartXRef = useRef<number | null>(null);

  const visiblePhotos = photos.slice(0, visibleCount);
  const remainingCount = Math.max(0, photos.length - visiblePhotos.length);
  const hasMultiple = photos.length > 1;

  const openLightbox = useCallback((index: number) => {
    setActiveIndex(index);
  }, []);

  const closeLightbox = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    } else {
      setActiveIndex(null);
    }
  }, []);

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || photos.length <= 1) return prev;
      return (prev - 1 + photos.length) % photos.length;
    });
  }, [photos.length]);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || photos.length <= 1) return prev;
      return (prev + 1) % photos.length;
    });
  }, [photos.length]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeIndex !== null && !dialog.open) {
      dialog.showModal();
    } else if (activeIndex === null && dialog.open) {
      dialog.close();
    }
  }, [activeIndex]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      setActiveIndex(null);
    };

    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('close', handleClose);
    };
  }, []);

  // Light-dismiss fallback for browsers without native <dialog closedby="any"> support (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof HTMLDialogElement === 'undefined') return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutsideContent = (e: PointerEvent) => {
      const box = contentBoxRef.current;
      if (!box) return e.target === dialog;
      const r = box.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutsideContent(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutsideContent(e) && dialog.open) {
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
  }, []);

  useEffect(() => {
    if (activeIndex === null || !hasMultiple) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, hasMultiple, goPrev, goNext]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!hasMultiple || touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? null;
    if (endX === null) return;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) >= 45) {
      if (delta > 0) goPrev();
      else goNext();
    }
  };

  return (
    <section
      id="showcase"
      className="w-full bg-[var(--surface-cream)] py-4 sm:py-5 px-4 sm:px-5 lg:px-6 border-b border-[var(--border-warm)] text-[var(--ink-primary)] relative overflow-x-hidden"
    >
      <div className="max-w-[1480px] mx-auto">
        {/* Casual, Modern Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-[var(--border-warm)] pb-2.5 mb-3.5 sm:mb-4 gap-2 text-left">
          <div>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-[var(--ink-primary)] font-heading">
              DELIVERY GALLERY
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-muted)] mt-1 font-sans">
              รูปแพ็กจริง ส่งจริง อัปเดตเรื่อยๆ
            </p>
          </div>
          <span className="text-[11px] font-mono font-semibold text-[var(--ink-muted)] uppercase tracking-wider">
            {photos.length} PHOTOS
          </span>
        </div>

        {/* Photo-Only IG Profile / Mosaic Grid (3 cols mobile, 5-6 cols desktop) */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-1.5 sm:gap-2">
          {visiblePhotos.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openLightbox(idx)}
              aria-label={`เปิดดูรูปส่งมอบที่ ${idx + 1} จาก ${photos.length}`}
              className="group relative aspect-square w-full overflow-hidden rounded-md sm:rounded-lg bg-[#EAE7DF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-olive)] cursor-pointer block"
            >
              <SafeImage
                src={item.image_url}
                alt={item.title?.trim() || `US2TH Delivery Photo ${idx + 1}`}
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
              />
            </button>
          ))}
        </div>

        {/* Load More Button when more photos exist */}
        {remainingCount > 0 && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + LOAD_MORE_STEP)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FDFCF9] hover:bg-[var(--brand-olive)] text-[var(--ink-primary)] hover:text-white border border-[var(--border-warm)] hover:border-[var(--brand-olive)] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading"
            >
              <Plus className="w-4 h-4" />
              <span>ดูเพิ่มเติม (+{remainingCount})</span>
            </button>
          </div>
        )}
      </div>

      {/* Native Modal <dialog> Lightbox (No watermark, No right-click block) */}
      <dialog
        ref={dialogRef}
        aria-label="ดูรูปภาพ Delivery Gallery ขนาดเต็ม"
        {...({ closedby: 'any' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
        className="lightbox-dialog m-auto p-0 bg-transparent border-0 max-w-none max-h-none w-[min(96vw,1120px)] h-[min(94vh,860px)] flex-col items-center justify-center overflow-visible"
      >
        {activeIndex !== null && photos[activeIndex] && (
          <div
            ref={contentBoxRef}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative w-full h-full flex flex-col items-center justify-between gap-3 py-2 sm:py-4 select-none"
          >
            {/* Top Bar */}
            <div className="w-full flex items-center justify-between gap-3 px-2 sm:px-4 z-10">
              <div className="px-3 py-1.5 rounded-full bg-black/65 border border-white/15 text-white text-xs font-mono font-bold">
                {activeIndex + 1} / {photos.length}
              </div>

              <button
                type="button"
                onClick={closeLightbox}
                autoFocus
                aria-label="ปิดหน้าต่างรูปภาพ"
                className="w-11 h-11 rounded-full bg-black/65 hover:bg-white text-white hover:text-black border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Main Image Stage with Prev / Next */}
            <div className="relative flex-1 min-h-0 w-full flex items-center justify-center px-2 sm:px-14">
              {hasMultiple && (
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="รูปก่อนหน้า"
                  className="absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 z-10 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-black/65 hover:bg-white text-white hover:text-black border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              )}

              <div className="w-full h-full flex items-center justify-center">
                <SafeImage
                  src={photos[activeIndex].image_url}
                  alt={photos[activeIndex].title?.trim() || `Delivery Photo ${activeIndex + 1}`}
                  className="max-w-full max-h-[calc(92vh-140px)] w-auto h-auto object-contain rounded-xl shadow-2xl"
                />
              </div>

              {hasMultiple && (
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="รูปถัดไป"
                  className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 z-10 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-black/65 hover:bg-white text-white hover:text-black border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              )}
            </div>

            {/* Thumbnail Strip */}
            {hasMultiple && (
              <div className="w-full max-w-2xl overflow-x-auto px-2 pb-1">
                <div className="flex items-center justify-center gap-2 w-max mx-auto">
                  {photos.map((thumb, idx) => {
                    const isCurrent = idx === activeIndex;
                    return (
                      <button
                        key={`del-thumb-${thumb.id}`}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        aria-label={`ไปยังรูปที่ ${idx + 1}`}
                        className={`w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                          isCurrent
                            ? 'border-[#C5D1AB] scale-105 opacity-100'
                            : 'border-white/20 opacity-55 hover:opacity-90'
                        }`}
                      >
                        <SafeImage
                          src={thumb.image_url}
                          alt={`ภาพย่อที่ ${idx + 1}`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </dialog>
    </section>
  );
}
