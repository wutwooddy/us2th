'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, Expand } from 'lucide-react';
import SafeImage, { US2TH_PLACEHOLDER_SRC } from '@/components/SafeImage';

interface ArticleGalleryLightboxProps {
  images: string[];
  title: string;
  showImageCredit?: boolean;
  imageCredit?: string | null;
}

function ImageWatermark() {
  return (
    <span
      aria-hidden="true"
      className="absolute bottom-2 right-2.5 z-[5] opacity-35 pointer-events-none select-none font-mono font-bold text-[10px] sm:text-[11px] tracking-[0.14em] uppercase text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
    >
      us2th
    </span>
  );
}

export default function ArticleGalleryLightbox({
  images,
  title,
  showImageCredit = false,
  imageCredit = null,
}: ArticleGalleryLightboxProps) {
  const cleanCredit =
    showImageCredit && typeof imageCredit === 'string'
      ? imageCredit.trim().replace(/^cr\.?\s*/i, '').trim()
      : '';

  const preventContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);
  const validImages = useMemo(
    () =>
      Array.from(
        new Set(
          (images || [])
            .map((u) => (typeof u === 'string' ? u.trim() : ''))
            .filter(Boolean)
        )
      ),
    [images]
  );

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const contentBoxRef = useRef<HTMLDivElement>(null);
  const touchStartXRef = useRef<number | null>(null);

  const hasMultiple = validImages.length > 1;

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
      if (prev === null || validImages.length <= 1) return prev;
      return (prev - 1 + validImages.length) % validImages.length;
    });
  }, [validImages.length]);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || validImages.length <= 1) return prev;
      return (prev + 1) % validImages.length;
    });
  }, [validImages.length]);

  // Open native modal <dialog> via showModal() whenever activeIndex transitions from null -> index
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeIndex !== null && !dialog.open) {
      dialog.showModal();
    } else if (activeIndex === null && dialog.open) {
      dialog.close();
    }
  }, [activeIndex]);

  // Sync React state when native dialog closes (Esc, backdrop light-dismiss, or close())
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

  // Keyboard ArrowLeft / ArrowRight navigation while lightbox is open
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

  // Fallback placeholder if no images at all
  if (validImages.length === 0) {
    return (
      <div className="mb-7">
        <div className="w-full aspect-[16/10] relative rounded-xl overflow-hidden bg-[#F4F4F0] border border-[#E5E5E0] select-none">
          <SafeImage
            src={US2TH_PLACEHOLDER_SRC}
            alt={title}
            fetchPriority="high"
            draggable={false}
            onContextMenu={preventContextMenu}
            className="w-full h-full object-cover"
          />
          <ImageWatermark />
        </div>
        {cleanCredit && (
          <p className="text-[11px] text-[#888888] mt-2 font-sans">
            Cr. {cleanCredit}
          </p>
        )}
      </div>
    );
  }

  const renderTile = (
    src: string,
    index: number,
    className: string,
    overlayCount?: number
  ) => (
    <button
      key={`${src}-${index}`}
      type="button"
      onClick={() => openLightbox(index)}
      onContextMenu={preventContextMenu}
      aria-label={`เปิดดูรูปที่ ${index + 1} จาก ${validImages.length} ของบทความ ${title}`}
      className={`group relative overflow-hidden bg-[#F4F4F0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] cursor-pointer block w-full select-none ${className}`}
    >
      <SafeImage
        src={src}
        alt={`${title} - ภาพที่ ${index + 1}`}
        fetchPriority={index === 0 ? 'high' : undefined}
        loading={index === 0 ? undefined : 'lazy'}
        draggable={false}
        onContextMenu={preventContextMenu}
        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />
      <ImageWatermark />
      {overlayCount && overlayCount > 0 ? (
        <div className="absolute inset-0 bg-black/60 group-hover:bg-black/50 transition-colors flex flex-col items-center justify-center text-white z-10">
          <span className="text-2xl sm:text-3xl font-bold font-heading tracking-tight">
            +{overlayCount}
          </span>
          <span className="text-[11px] font-semibold text-white/85 mt-0.5">
            ดูรูปทั้งหมด
          </span>
        </div>
      ) : (
        <span
          aria-hidden="true"
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-black/55 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none"
        >
          <Expand className="w-4 h-4" />
        </span>
      )}
    </button>
  );

  const count = validImages.length;

  return (
    <>
      {/* Facebook-style Responsive Collage Grid */}
      <div className="mb-7">
        {count === 1 && (
          <div className="rounded-xl overflow-hidden border border-[#E5E5E0]">
            {renderTile(validImages[0], 0, 'aspect-[16/10]')}
          </div>
        )}

        {count === 2 && (
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 rounded-xl overflow-hidden border border-[#E5E5E0] bg-[#E5E5E0]">
            {renderTile(validImages[0], 0, 'aspect-[4/3] sm:aspect-square')}
            {renderTile(validImages[1], 1, 'aspect-[4/3] sm:aspect-square')}
          </div>
        )}

        {count === 3 && (
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 rounded-xl overflow-hidden border border-[#E5E5E0] bg-[#E5E5E0]">
            {renderTile(validImages[0], 0, 'col-span-2 aspect-[16/10]')}
            {renderTile(validImages[1], 1, 'aspect-[4/3]')}
            {renderTile(validImages[2], 2, 'aspect-[4/3]')}
          </div>
        )}

        {count === 4 && (
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 rounded-xl overflow-hidden border border-[#E5E5E0] bg-[#E5E5E0]">
            {validImages.slice(0, 4).map((src, idx) =>
              renderTile(src, idx, 'aspect-[4/3]')
            )}
          </div>
        )}

        {count >= 5 && (
          <div className="space-y-1.5 sm:space-y-2 rounded-xl overflow-hidden border border-[#E5E5E0] bg-[#E5E5E0]">
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
              {renderTile(validImages[0], 0, 'aspect-[4/3]')}
              {renderTile(validImages[1], 1, 'aspect-[4/3]')}
            </div>
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              {renderTile(validImages[2], 2, 'aspect-square')}
              {renderTile(validImages[3], 3, 'aspect-square')}
              {renderTile(
                validImages[4],
                4,
                'aspect-square',
                count > 5 ? count - 5 : undefined
              )}
            </div>
          </div>
        )}

        {(count > 1 || cleanCredit) && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans">
            {cleanCredit ? (
              <p className="text-[#888888]">Cr. {cleanCredit}</p>
            ) : (
              <span />
            )}
            {count > 1 && (
              <p className="text-[#666666] text-right">
                คลิกที่รูปภาพเพื่อขยายขนาดเต็มและเลื่อนดูทั้งหมด ({count} รูป)
              </p>
            )}
          </div>
        )}
      </div>

      {/* Native Modal <dialog> Lightbox with Light-Dismiss & Keyboard/Touch Navigation */}
      <dialog
        ref={dialogRef}
        aria-label={`แกลเลอรีรูปภาพ: ${title}`}
        {...({ closedby: 'any' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
        className="lightbox-dialog m-auto p-0 bg-transparent border-0 max-w-none max-h-none w-[min(96vw,1120px)] h-[min(94vh,860px)] flex-col items-center justify-center overflow-visible"
      >
        {activeIndex !== null && (
          <div
            ref={contentBoxRef}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative w-full h-full flex flex-col items-center justify-between gap-3 py-2 sm:py-4 select-none"
          >
            {/* Top Bar: Counter + Close Button */}
            <div className="w-full flex items-center justify-between gap-3 px-2 sm:px-4 z-10">
              <div className="px-3 py-1.5 rounded-full bg-black/65 border border-white/15 text-white text-xs font-mono font-bold">
                {activeIndex + 1} / {validImages.length}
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

            {/* Main Image Stage with Prev / Next Controls */}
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
                <div className="relative inline-flex max-w-full max-h-full items-center justify-center">
                  <SafeImage
                    src={validImages[activeIndex]}
                    alt={`${title} - ภาพที่ ${activeIndex + 1}`}
                    draggable={false}
                    onContextMenu={preventContextMenu}
                    className="max-w-full max-h-[calc(92vh-140px)] w-auto h-auto object-contain rounded-xl shadow-2xl"
                  />
                  <ImageWatermark />
                </div>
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

            {/* Bottom Thumbnail Strip (for multi-image posts) */}
            {hasMultiple && (
              <div className="w-full max-w-2xl overflow-x-auto px-2 pb-1">
                <div className="flex items-center justify-center gap-2 w-max mx-auto">
                  {validImages.map((thumbSrc, idx) => {
                    const isCurrent = idx === activeIndex;
                    return (
                      <button
                        key={`${thumbSrc}-thumb-${idx}`}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        aria-label={`ไปยังรูปที่ ${idx + 1}`}
                        className={`w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                          isCurrent
                            ? 'border-emerald-400 scale-105 opacity-100'
                            : 'border-white/20 opacity-55 hover:opacity-90'
                        }`}
                      >
                        <SafeImage
                          src={thumbSrc}
                          alt={`ภาพย่อที่ ${idx + 1}`}
                          loading="lazy"
                          draggable={false}
                          onContextMenu={preventContextMenu}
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
    </>
  );
}
