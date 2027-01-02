'use client';

import React, { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  AlertCircle,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  ExternalLink,
  GripVertical,
  Images,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import { compressImageToWebP } from '@/lib/imageCompressor';
import type { SneakerBgStudioResult } from '@/components/cms/SneakerBgStudioModal';

const SneakerBgStudioModal = dynamic(
  () => import('@/components/cms/SneakerBgStudioModal'),
  { ssr: false }
);

interface DealGalleryUploaderProps {
  values: string[];
  onChange: (urls: string[]) => void;
  adminPassword: string;
  maxImages?: number;
}

export default function DealGalleryUploader({
  values,
  onChange,
  adminPassword,
  maxImages = 6,
}: DealGalleryUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [studioState, setStudioState] = useState<{
    open: boolean;
    targetIndex: number | null;
    imageUrl: string | null;
  }>({
    open: false,
    targetIndex: null,
    imageUrl: null,
  });
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const remainingSlots = Math.max(0, maxImages - values.length);

  const uploadFiles = async (
    rawFiles: File[],
    source: 'file' | 'clipboard' = 'file'
  ) => {
    if (!adminPassword) {
      setStatusMsg({
        type: 'error',
        text: 'กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนอัปโหลดรูป',
      });
      return;
    }

    const imageFiles = rawFiles.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    if (remainingSlots <= 0) {
      setStatusMsg({
        type: 'error',
        text: `อัปโหลดรูปประกอบครบสูงสุด ${maxImages} รูปแล้ว กรุณาลบรูปเดิมออกก่อนเพิ่มใหม่`,
      });
      return;
    }

    const toUpload = imageFiles.slice(0, remainingSlots);
    setUploading(true);
    setStatusMsg(null);

    try {
      const formData = new FormData();
      formData.append('folder', 'deals');

      for (const rawFile of toUpload) {
        const compressed = await compressImageToWebP(rawFile, {
          maxWidth: 1200,
          quality: 0.8,
        });
        formData.append('files', compressed.file);
      }

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'x-admin-password': adminPassword,
        },
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `HTTP ${res.status}: อัปโหลดรูปประกอบไม่สำเร็จ`);
      }

      const uploadedUrls: string[] = Array.isArray(data.urls)
        ? data.urls.filter((u: unknown): u is string => typeof u === 'string' && Boolean(u.trim()))
        : typeof data.url === 'string' && data.url.trim()
        ? [data.url.trim()]
        : [];

      if (uploadedUrls.length === 0) {
        throw new Error('ไม่ได้รับ URL รูปภาพจาก Cloudflare R2');
      }

      const merged = Array.from(new Set([...values, ...uploadedUrls])).slice(0, maxImages);
      onChange(merged);

      const sourcePrefix = source === 'clipboard' ? 'วางรูปจาก Clipboard + ' : '';
      setStatusMsg({
        type: 'success',
        text: `${sourcePrefix}อัปโหลดรูปประกอบเพิ่ม ${uploadedUrls.length} รูปขึ้น R2 เรียบร้อยแล้ว (${merged.length}/${maxImages})`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'อัปโหลดรูปประกอบไม่สำเร็จ',
      });
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      void uploadFiles(files, 'file');
    }
  };

  const handleZoneDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    // Ignore internal thumbnail reorder drops
    if (draggedIndex !== null || uploading) return;
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      void uploadFiles(files, 'file');
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLElement>) => {
    if (uploading) return;

    const pastedFiles: File[] = [];
    const items = e.clipboardData?.items;
    if (items && items.length > 0) {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) {
            const ext = (f.type.split('/')[1] || 'png').replace(/[^a-z0-9]/gi, '') || 'png';
            pastedFiles.push(
              f.name && f.name !== 'image.png'
                ? f
                : new File([f], `deal-gallery-${Date.now()}-${i}.${ext}`, {
                    type: f.type || 'image/png',
                  })
            );
          }
        }
      }
    }

    if (pastedFiles.length === 0) return;

    e.preventDefault();
    e.stopPropagation();
    void uploadFiles(pastedFiles, 'clipboard');
  };

  const moveImage = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= values.length ||
      toIndex >= values.length
    ) {
      return;
    }
    const next = [...values];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onChange(next);
  };

  const handleRemove = (index: number) => {
    const next = values.filter((_, idx) => idx !== index);
    onChange(next);
  };

  const handleStudioComplete = (result: SneakerBgStudioResult) => {
    const { url, urls } = result;
    const targetIdx = studioState.targetIndex;

    if (Array.isArray(urls) && urls.length > 1) {
      const merged = Array.from(new Set([...values, ...urls])).slice(0, maxImages);
      onChange(merged);
      setStatusMsg({
        type: 'success',
        text: `หั่นภาพและอัปโหลดเพิ่มขึ้น R2 เรียบร้อยแล้ว (${merged.length}/${maxImages})`,
      });
    } else if (targetIdx !== null && targetIdx >= 0 && targetIdx < values.length && url) {
      const next = [...values];
      next[targetIdx] = url;
      onChange(Array.from(new Set(next)));
      setStatusMsg({
        type: 'success',
        text: `ครอป/แต่งพื้นหลังและแทนที่รูปที่ #${targetIdx + 1} บน Cloudflare R2 เรียบร้อยแล้ว!`,
      });
    } else if (url) {
      const merged = Array.from(new Set([...values, url])).slice(0, maxImages);
      onChange(merged);
      setStatusMsg({
        type: 'success',
        text: 'ครอป/แต่งพื้นหลังและเพิ่มเข้าแกลเลอรี R2 สำเร็จแล้ว!',
      });
    }

    setStudioState({ open: false, targetIndex: null, imageUrl: null });
  };

  return (
    <div className="space-y-2.5 min-w-0" onPaste={handlePaste}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold text-slate-700 uppercase tracking-wider font-heading inline-flex items-center gap-1.5">
          <Images className="w-3.5 h-3.5 text-slate-500" />
          <span>รูปสินค้าจริงเพิ่มเติม (Gallery สูงสุด {maxImages} รูป)</span>
        </label>
        <span className="text-[11px] font-mono font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
          {values.length} / {maxImages} รูป
        </span>
      </div>

      {/* Drop / Paste / Multi-Upload Zone */}
      <div
        tabIndex={0}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (draggedIndex === null) setDragActive(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragActive(false);
        }}
        onDrop={handleZoneDrop}
        className={`rounded-2xl border-2 border-dashed p-3.5 space-y-3 transition-all outline-none focus:border-sky-500 focus:bg-sky-50/40 focus:ring-2 focus:ring-sky-200/70 ${
          dragActive
            ? 'border-emerald-500 bg-emerald-50/70'
            : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-800 font-heading">
              โซนโชว์ภาพสินค้าจริงบนการ์ดดีล (แยกจากภาพพื้นหลัง • สูงสุด {maxImages} รูป)
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              เลือกหลายไฟล์, ลากวาง หรือคลิกกล่องนี้แล้วกด{' '}
              <kbd className="px-1 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">
                Ctrl+V
              </kbd>{' '}
              /{' '}
              <kbd className="px-1 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">
                Cmd+V
              </kbd>{' '}
              วางรูปขึ้น R2 • ลากการ์ดรูปด้านล่างเพื่อสลับลำดับ #1–#{maxImages} ได้ทันที
            </p>
            <p className="text-[11px] font-semibold text-sky-700 mt-1 inline-flex items-center gap-1">
              <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
              <span>แสดงเป็นแถว Thumbnail เหนือชื่อสินค้าบนการ์ด FLASH DEAL + กดเปิด Lightbox เต็มจอ</span>
            </p>
          </div>

          <button
            type="button"
            disabled={uploading || remainingSlots <= 0}
            onClick={() => inputRef.current?.click()}
            className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed font-heading shrink-0"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>กำลังอัปโหลด...</span>
              </>
            ) : (
              <>
                <UploadCloud className="w-4 h-4" />
                <span>
                  {remainingSlots <= 0
                    ? `ครบ ${maxImages} รูปแล้ว`
                    : `เพิ่มรูปประกอบ (+${remainingSlots})`}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Reorderable Thumbnails Grid with Touch-Friendly Studio Crop/Edit + Left/Right Controls */}
        {values.length > 0 && (
          <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            {values.map((url, idx) => {
              const isBeingDragged = draggedIndex === idx;
              const isDropTarget = dragOverIndex === idx && draggedIndex !== null && draggedIndex !== idx;

              return (
                <div
                  key={`${url}-${idx}`}
                  draggable
                  onDragStart={(e) => {
                    setDraggedIndex(idx);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(idx));
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (draggedIndex !== null && draggedIndex !== idx) {
                      setDragOverIndex(idx);
                    }
                  }}
                  onDragLeave={() => {
                    setDragOverIndex((prev) => (prev === idx ? null : prev));
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (draggedIndex !== null && draggedIndex !== idx) {
                      moveImage(draggedIndex, idx);
                    }
                    setDraggedIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDraggedIndex(null);
                    setDragOverIndex(null);
                  }}
                  className={`rounded-xl overflow-hidden border bg-white shadow-2xs flex flex-col min-w-0 transition-all ${
                    isDropTarget
                      ? 'border-emerald-500 ring-2 ring-emerald-400/40 scale-[1.02]'
                      : isBeingDragged
                      ? 'opacity-50 border-slate-400'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Image Preview + Top Overlay Controls (Touch-Friendly) */}
                  <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden cursor-grab active:cursor-grabbing">
                    <SafeImage
                      src={url}
                      alt={`Deal gallery ${idx + 1}`}
                      className="w-full h-full object-cover pointer-events-none"
                    />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/75 text-white text-[11px] font-mono font-bold inline-flex items-center gap-0.5">
                      <GripVertical className="w-3 h-3 text-white/75" />
                      <span>#{idx + 1}</span>
                    </span>
                    <div className="absolute top-1.5 right-1.5 flex items-center gap-1.5">
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="เปิดดูรูปขนาดเต็ม"
                        aria-label={`เปิดดูรูปที่ ${idx + 1} ขนาดเต็ม`}
                        className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-black/70 hover:bg-black text-white flex items-center justify-center transition-colors"
                      >
                        <ExternalLink className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleRemove(idx)}
                        title="ลบรูปนี้"
                        aria-label={`ลบรูปที่ ${idx + 1}`}
                        className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-red-600/90 hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Card Footer: Row 1 Full-width Studio Crop/Bg + Row 2 Touch-Friendly Reorder Buttons */}
                  <div className="p-2 bg-white border-t border-slate-100 flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setStudioState({
                          open: true,
                          targetIndex: idx,
                          imageUrl: url,
                        })
                      }
                      title="ครอป ไดคัท หรือแต่งพื้นหลังสตูดิโอแล้วแทนที่รูปนี้บน R2"
                      className="w-full min-h-[40px] sm:min-h-[36px] px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 hover:border-emerald-600 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">ครอป / แต่งพื้นหลัง</span>
                    </button>

                    {values.length > 1 && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveImage(idx, idx - 1)}
                          title="เลื่อนไปก่อนหน้า"
                          aria-label={`เลื่อนรูปที่ ${idx + 1} ไปซ้าย`}
                          className="min-h-[40px] sm:min-h-[34px] px-2 rounded-lg bg-slate-100 hover:bg-slate-200 active:bg-slate-300 disabled:opacity-35 text-slate-700 text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed font-heading"
                        >
                          <ChevronLeft className="w-4 h-4 shrink-0" />
                          <span>ซ้าย</span>
                        </button>
                        <button
                          type="button"
                          disabled={idx === values.length - 1}
                          onClick={() => moveImage(idx, idx + 1)}
                          title="เลื่อนไปถัดไป"
                          aria-label={`เลื่อนรูปที่ ${idx + 1} ไปขวา`}
                          className="min-h-[40px] sm:min-h-[34px] px-2 rounded-lg bg-slate-100 hover:bg-slate-200 active:bg-slate-300 disabled:opacity-35 text-slate-700 text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed font-heading"
                        >
                          <span>ขวา</span>
                          <ChevronRight className="w-4 h-4 shrink-0" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {statusMsg && (
          <div
            className={`p-2.5 rounded-xl text-xs font-semibold flex items-start gap-2 ${
              statusMsg.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-200 text-red-700'
            }`}
          >
            {statusMsg.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            )}
            <span className="break-words">{statusMsg.text}</span>
          </div>
        )}
      </div>

      {studioState.open && (
        <SneakerBgStudioModal
          isOpen={studioState.open}
          onClose={() =>
            setStudioState({ open: false, targetIndex: null, imageUrl: null })
          }
          initialImageUrl={studioState.imageUrl}
          galleryImages={values}
          canReplace={studioState.targetIndex !== null}
          folder="deals"
          adminPassword={adminPassword}
          onComplete={handleStudioComplete}
        />
      )}
    </div>
  );
}
