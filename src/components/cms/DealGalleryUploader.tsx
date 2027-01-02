'use client';

import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle,
  ClipboardPaste,
  ExternalLink,
  Images,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import { compressImageToWebP } from '@/lib/imageCompressor';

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

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (uploading) return;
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

  const handleRemove = (index: number) => {
    const next = values.filter((_, idx) => idx !== index);
    onChange(next);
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
          setDragActive(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragActive(false);
        }}
        onDrop={handleDrop}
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
              เลือกหลายไฟล์พร้อมกัน, ลากวาง หรือคลิกกล่องนี้แล้วกด{' '}
              <kbd className="px-1 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">
                Ctrl+V
              </kbd>{' '}
              /{' '}
              <kbd className="px-1 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">
                Cmd+V
              </kbd>{' '}
              วางรูปขึ้น Cloudflare R2 ทันที
            </p>
            <p className="text-[11px] font-semibold text-sky-700 mt-1 inline-flex items-center gap-1">
              <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
              <span>แสดงเป็นแถว Thumbnail เหนือชื่อสินค้าบนการ์ด FLASH DEAL (แยกจากภาพพื้นหลัง) + กดเปิด Lightbox เต็มจอ</span>
            </p>
          </div>

          <button
            type="button"
            disabled={uploading || remainingSlots <= 0}
            onClick={() => inputRef.current?.click()}
            className="min-h-[42px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed font-heading shrink-0"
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

        {/* Thumbnails Grid */}
        {values.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            {values.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="group relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-white shadow-2xs"
              >
                <SafeImage
                  src={url}
                  alt={`Deal gallery ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-mono font-bold">
                  #{idx + 1}
                </span>
                <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="เปิดดูรูปขนาดเต็ม"
                    className="w-7 h-7 rounded-lg bg-black/65 hover:bg-black text-white flex items-center justify-center transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    title="ลบรูปนี้"
                    className="w-7 h-7 rounded-lg bg-red-600/90 hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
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
    </div>
  );
}
