'use client';

import React, { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  UploadCloud,
  Loader2,
  CheckCircle,
  AlertCircle,
  X,
  Star,
  ChevronLeft,
  ChevronRight,
  Plus,
  Images,
  Info,
  Sparkles,
  GripVertical,
} from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import { compressImageToWebP, formatFileSize } from '@/lib/imageCompressor';
import type { SneakerBgStudioResult } from '@/components/cms/SneakerBgStudioModal';

const SneakerBgStudioModal = dynamic(
  () => import('@/components/cms/SneakerBgStudioModal'),
  { ssr: false }
);

export type InlineImageLayout = 'full' | 'left' | 'right';

interface MultiImageUploaderProps {
  label: string;
  values: string[];
  onChange: (urls: string[]) => void;
  /** Optional 1-click insert callback to drop ![image|full/left/right](url) into article content */
  onInsertImage?: (url: string, layout: InlineImageLayout) => void;
  folder?: 'articles' | 'deals' | 'inline' | 'reviews' | 'deliveries';
  adminPassword: string;
  helperText?: string;
  /** Optional current credit text to prefill the Studio modal */
  currentCredit?: string;
  /** Optional callback when user enters a Photo:/Image: credit inside the Studio modal */
  onCreditChange?: (credit: string) => void;
}

export default function MultiImageUploader({
  label,
  values,
  onChange,
  onInsertImage,
  folder = 'articles',
  adminPassword,
  helperText,
  currentCredit = '',
  onCreditChange,
}: MultiImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [reorderAnnouncement, setReorderAnnouncement] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [uploadStatus, setUploadStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [studioState, setStudioState] = useState<{
    open: boolean;
    targetIndex: number | null;
    imageUrl: string | null;
  }>({
    open: false,
    targetIndex: null,
    imageUrl: null,
  });

  const handleOpenStudioForNew = () => {
    setStudioState({ open: true, targetIndex: null, imageUrl: null });
  };

  const handleOpenStudioForExisting = (idx: number, url: string) => {
    setStudioState({ open: true, targetIndex: idx, imageUrl: url });
  };

  const handleStudioComplete = (result: SneakerBgStudioResult) => {
    const { url, urls, mode, credit } = result;
    if (Array.isArray(urls) && urls.length > 1) {
      const merged = Array.from(new Set([...values, ...urls]));
      onChange(merged);
      setUploadStatus({
        type: 'success',
        text: `หั่นภาพต่อเนื่องและอัปโหลดครบ ${urls.length} ชิ้นขึ้นแกลเลอรี Cloudflare R2 สำเร็จแล้ว! (พร้อมวางต่อกันใน :::grid 2 หรือ :::grid 3)`,
      });
    } else if (
      mode === 'replace' &&
      studioState.targetIndex !== null &&
      studioState.targetIndex >= 0 &&
      studioState.targetIndex < values.length
    ) {
      const next = [...values];
      next[studioState.targetIndex] = url;
      onChange(Array.from(new Set(next)));
      setUploadStatus({
        type: 'success',
        text: 'ไดคัทและแทนที่ภาพด้วยพื้นหลังสตูดิโอบน Cloudflare R2 สำเร็จแล้ว!',
      });
    } else {
      const merged = Array.from(new Set([...values, url]));
      onChange(merged);
      setUploadStatus({
        type: 'success',
        text: 'ไดคัทและอัปโหลดภาพพื้นหลังสตูดิโอเพิ่มเข้าแกลเลอรี R2 สำเร็จแล้ว!',
      });
    }

    if (credit && onCreditChange) {
      onCreditChange(credit);
    }
  };

  const handleUploadFiles = async (rawFiles: File[]) => {
    const imageFiles = rawFiles.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      setUploadStatus({
        type: 'error',
        text: 'กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP, GIF หรือ AVIF)',
      });
      return;
    }

    if (!adminPassword) {
      setUploadStatus({
        type: 'error',
        text: 'กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนอัปโหลดรูป',
      });
      return;
    }

    setUploading(true);
    setUploadStatus(null);

    let totalOriginalBytes = 0;
    let totalCompressedBytes = 0;
    const uploadedUrls: string[] = [];
    const errors: string[] = [];

    try {
      for (let i = 0; i < imageFiles.length; i++) {
        const rawFile = imageFiles[i];
        setProgressText(`กำลังบีบอัดและอัปโหลดรูปที่ ${i + 1} / ${imageFiles.length}...`);

        try {
          const compressed = await compressImageToWebP(rawFile, {
            maxWidth: 1200,
            quality: 0.8,
          });
          totalOriginalBytes += compressed.originalBytes;
          totalCompressedBytes += compressed.compressedBytes;

          const formData = new FormData();
          formData.append('file', compressed.file);
          formData.append('folder', folder);

          const res = await fetch('/api/upload', {
            method: 'POST',
            headers: {
              'x-admin-password': adminPassword,
            },
            body: formData,
          });

          const data = await res.json();
          if (!res.ok || !data.success || !data.url) {
            throw new Error(data.error || `อัปโหลดไฟล์ ${rawFile.name} ไม่สำเร็จ`);
          }

          uploadedUrls.push(String(data.url));
        } catch (err) {
          errors.push(
            `${rawFile.name}: ${err instanceof Error ? err.message : 'อัปโหลดไม่สำเร็จ'}`
          );
        }
      }

      if (uploadedUrls.length > 0) {
        const merged = Array.from(new Set([...values, ...uploadedUrls]));
        onChange(merged);

        const savedPct =
          totalOriginalBytes > 0
            ? Math.max(0, Math.round((1 - totalCompressedBytes / totalOriginalBytes) * 100))
            : 0;

        setUploadStatus({
          type: errors.length > 0 ? 'error' : 'success',
          text:
            errors.length > 0
              ? `อัปโหลดสำเร็จ ${uploadedUrls.length} รูป แต่มี ${errors.length} รูปไม่สำเร็จ (${errors[0]})`
              : `บีบอัด WebP และอัปโหลดขึ้น R2 สำเร็จ ${uploadedUrls.length} รูป (${formatFileSize(totalOriginalBytes)} → ${formatFileSize(totalCompressedBytes)}${savedPct > 0 ? ` ประหยัด ${savedPct}%` : ''})`,
        });
      } else if (errors.length > 0) {
        setUploadStatus({
          type: 'error',
          text: errors[0],
        });
      }
    } finally {
      setUploading(false);
      setProgressText('');
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) {
      void handleUploadFiles(files);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (draggedIndex !== null) return;
    const files = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
    if (files.length > 0) {
      void handleUploadFiles(files);
    }
  };

  const handleAddManualUrl = () => {
    const trimmed = manualUrl.trim();
    if (!trimmed) return;
    if (!values.includes(trimmed)) {
      onChange([...values, trimmed]);
    }
    setManualUrl('');
  };

  const handleRemove = (index: number) => {
    onChange(values.filter((_, idx) => idx !== index));
  };

  const handleSetAsCover = (index: number) => {
    if (index <= 0 || index >= values.length) return;
    const next = [...values];
    const [picked] = next.splice(index, 1);
    next.unshift(picked);
    onChange(next);
    setReorderAnnouncement(`ตั้งรูปที่ ${index + 1} เป็นภาพปก (ตำแหน่งที่ 1) แล้ว`);
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= values.length) return;
    const next = [...values];
    const tmp = next[index];
    next[index] = next[target];
    next[target] = tmp;
    onChange(next);
    setReorderAnnouncement(
      target === 0
        ? `ย้ายรูปที่ ${index + 1} ไปเป็นภาพปก (ตำแหน่งที่ 1) แล้ว`
        : `ย้ายรูปที่ ${index + 1} ไปยังตำแหน่งที่ ${target + 1} แล้ว`
    );
  };

  const isInternalCardDrag = (e: React.DragEvent<HTMLDivElement>) =>
    draggedIndex !== null ||
    Array.from(e.dataTransfer.types || []).includes('application/x-us2th-reorder-index');

  const handleCardDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    index: number,
    url: string
  ) => {
    setDraggedIndex(index);
    setDragOverIndex(null);
    e.dataTransfer.setData('application/x-us2th-reorder-index', String(index));
    e.dataTransfer.setData('application/x-us2th-image-url', url);
    e.dataTransfer.setData('text/plain', url);
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  const handleCardDragEnter = (
    e: React.DragEvent<HTMLDivElement>,
    index: number
  ) => {
    if (!isInternalCardDrag(e)) return;
    e.preventDefault();
    if (draggedIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleCardDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    index: number
  ) => {
    if (!isInternalCardDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (draggedIndex === index) {
      if (dragOverIndex !== null) setDragOverIndex(null);
    } else if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleCardDragLeave = (
    e: React.DragEvent<HTMLDivElement>,
    index: number
  ) => {
    if (dragOverIndex !== index) return;
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragOverIndex(null);
    }
  };

  const handleCardDrop = (
    e: React.DragEvent<HTMLDivElement>,
    targetIndex: number
  ) => {
    const rawSource = e.dataTransfer.getData('application/x-us2th-reorder-index');
    const parsedSource = rawSource !== '' ? Number.parseInt(rawSource, 10) : NaN;
    const sourceIndex =
      draggedIndex !== null ? draggedIndex : Number.isNaN(parsedSource) ? null : parsedSource;

    setDraggedIndex(null);
    setDragOverIndex(null);

    if (
      sourceIndex === null ||
      sourceIndex === targetIndex ||
      sourceIndex < 0 ||
      sourceIndex >= values.length ||
      targetIndex < 0 ||
      targetIndex >= values.length
    ) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const next = [...values];
    const [moved] = next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, moved);
    onChange(next);
    setReorderAnnouncement(
      targetIndex === 0
        ? `ย้ายรูปที่ ${sourceIndex + 1} ไปเป็นภาพปก (ตำแหน่งที่ 1) แล้ว`
        : `ย้ายรูปที่ ${sourceIndex + 1} ไปยังตำแหน่งที่ ${targetIndex + 1} แล้ว`
    );
  };

  const handleCardDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold text-slate-700 uppercase tracking-wider font-heading flex items-center gap-1.5">
          <Images className="w-4 h-4 text-emerald-600" />
          <span>{label}</span>
          {values.length > 0 && (
            <span className="ml-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-mono">
              {values.length} รูป
            </span>
          )}
        </label>
        <span className="text-[11px] font-semibold text-slate-500">
          รูปแรก = ภาพปก • ลากการ์ดจัดเรียงลำดับได้ • ย่อ WebP (&le;1200px, q=80) ขึ้น Cloudflare R2
        </span>
      </div>

      {/* Drag & Drop Multi-file Zone */}
      <div
        onDragOver={(e) => {
          if (draggedIndex !== null) return;
          e.preventDefault();
          e.stopPropagation();
          setDragActive(true);
        }}
        onDragLeave={(e) => {
          if (draggedIndex !== null) return;
          e.preventDefault();
          e.stopPropagation();
          setDragActive(false);
        }}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-4 sm:p-5 transition-all ${
          dragActive
            ? 'border-emerald-500 bg-emerald-50/70'
            : 'border-slate-200 bg-slate-50/80 hover:border-slate-300'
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

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 font-heading">
                ลากวางหรือเลือกอัปโหลดหลายรูปพร้อมกันขึ้น Cloudflare R2
              </p>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                ระบบจะบีบอัดและแปลงเป็น <code className="font-mono text-slate-700">.webp</code> (กว้างไม่เกิน 1,200px, quality 80%) บนเบราว์เซอร์ก่อนส่งขึ้น R2 โดยรูปแรกจะถูกใช้เป็นภาพปกอัตโนมัติ
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 w-full sm:w-auto">
            <button
              type="button"
              disabled={uploading}
              onClick={handleOpenStudioForNew}
              title="เปิดสตูดิโอไดคัทฉากหลังและสร้างพื้นหลังไล่สีสไตล์นิตยสารจากตัวรองเท้า (ฟรีบนเบราว์เซอร์)"
              className="min-h-[46px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>ไดคัท / แต่งพื้นหลัง</span>
            </button>

            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="min-h-[46px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shrink-0"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{progressText || 'กำลังบีบอัด & อัปโหลด...'}</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4" />
                  <span>เลือกหลายรูปภาพ</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Manual URL Adder */}
        <div className="mt-4 pt-3.5 border-t border-slate-200/80 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="หรือวางลิงก์รูปภาพ (URL) แล้วกดเพิ่ม..."
            value={manualUrl}
            onChange={(e) => setManualUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddManualUrl();
              }
            }}
            className="flex-1 min-w-0 min-h-[44px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-medium"
          />
          <button
            type="button"
            onClick={handleAddManualUrl}
            disabled={!manualUrl.trim()}
            className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-slate-900 text-slate-800 hover:text-white disabled:opacity-40 border border-slate-200 hover:border-slate-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่มลิงก์รูป</span>
          </button>
        </div>

        {uploadStatus && (
          <div
            className={`mt-3 p-3 rounded-xl text-xs font-semibold flex items-start gap-2 ${
              uploadStatus.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-200 text-red-700'
            }`}
          >
            {uploadStatus.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            )}
            <span className="break-words">{uploadStatus.text}</span>
          </div>
        )}
      </div>

      {/* Uploaded Gallery Grid */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {reorderAnnouncement}
      </div>
      {values.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {values.map((url, idx) => {
            const isCover = idx === 0;
            const isDragging = draggedIndex === idx;
            const isDragOver =
              dragOverIndex === idx && draggedIndex !== null && draggedIndex !== idx;
            return (
              <div
                key={`${url}-${idx}`}
                draggable={true}
                onDragStart={(e) => handleCardDragStart(e, idx, url)}
                onDragEnter={(e) => handleCardDragEnter(e, idx)}
                onDragOver={(e) => handleCardDragOver(e, idx)}
                onDragLeave={(e) => handleCardDragLeave(e, idx)}
                onDrop={(e) => handleCardDrop(e, idx)}
                onDragEnd={handleCardDragEnd}
                title={
                  onInsertImage
                    ? 'ลากการ์ดเพื่อจัดเรียงลำดับรูปภาพ หรือลากไปวางในช่อง Markdown Editor ด้านล่าง'
                    : 'ลากการ์ดเพื่อจัดเรียงลำดับรูปภาพ (ใบแรกจะเป็นภาพปกอัตโนมัติ)'
                }
                className={`group relative rounded-2xl overflow-hidden border-2 bg-white flex flex-col cursor-grab active:cursor-grabbing transition-all duration-150 motion-reduce:transition-none ${
                  isDragging
                    ? 'opacity-50 scale-[0.98] border-slate-400 ring-2 ring-slate-300/60'
                    : isDragOver
                      ? 'border-dashed border-emerald-500 ring-4 ring-emerald-500/25 bg-emerald-50/30 scale-[1.02]'
                      : isCover
                        ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                  <SafeImage
                    src={url}
                    alt={`รูปที่ ${idx + 1}`}
                    loading="lazy"
                    className="w-full h-full object-cover pointer-events-none select-none"
                  />

                  {/* Drop Target Overlay */}
                  {isDragOver && (
                    <div className="pointer-events-none absolute inset-0 bg-emerald-500/15 flex items-center justify-center">
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold font-heading shadow-sm">
                        {isCover ? 'วางเป็นภาพปก' : `วางตำแหน่ง #${idx + 1}`}
                      </span>
                    </div>
                  )}

                  {/* Cover or index badge with drag grip */}
                  <span
                    className={`absolute top-2 left-2 px-2 py-0.5 rounded-lg text-[10px] font-bold font-heading shadow-xs inline-flex items-center gap-1 select-none ${
                      isCover
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900/75 text-white'
                    }`}
                  >
                    <GripVertical className="w-3 h-3 opacity-85 shrink-0" aria-hidden="true" />
                    <span>{isCover ? 'ภาพปก (Cover)' : `#${idx + 1}`}</span>
                  </span>

                  {/* Remove button */}
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    title="ลบรูปนี้"
                    className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-slate-900/80 hover:bg-red-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Controls */}
                <div className="p-2 flex items-center justify-between gap-1 bg-slate-50 border-t border-slate-100">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      title="เลื่อนไปทางซ้าย"
                      className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-900 hover:text-white disabled:opacity-30 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === values.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      title="เลื่อนไปทางขวา"
                      className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-900 hover:text-white disabled:opacity-30 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {!isCover ? (
                    <button
                      type="button"
                      onClick={() => handleSetAsCover(idx)}
                      title="ตั้งเป็นภาพปก"
                      className="px-2 h-7 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white text-[10px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer font-heading"
                    >
                      <Star className="w-3 h-3" />
                      <span>ตั้งปก</span>
                    </button>
                  ) : (
                    <span className="text-[10px] font-bold text-emerald-700 font-heading pr-1">
                      รูปหลัก
                    </span>
                  )}
                </div>

                {/* Cutout / Magazine Studio Action */}
                <div className="px-2 py-1.5 bg-white border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleOpenStudioForExisting(idx, url)}
                    title="ไดคัทพื้นหลังและแต่งฉากหลังสตูดิโอสไตล์นิตยสารสำหรับรูปนี้"
                    className="w-full min-h-[32px] px-2 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 hover:border-emerald-600 text-[10px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer font-heading"
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>ไดคัท / แต่งพื้นหลัง</span>
                  </button>
                </div>

                {/* 1-Click Insert into Article Content (Full / Left / Right) */}
                {onInsertImage && (
                  <div className="px-2 pb-2 pt-1.5 bg-white border-t border-slate-100 space-y-1">
                    <span className="block text-[10px] font-bold text-slate-500 font-heading">
                      + แทรกลงเนื้อหา:
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { layout: 'full', label: 'เต็ม' },
                          { layout: 'left', label: 'ซ้าย' },
                          { layout: 'right', label: 'ขวา' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.layout}
                          type="button"
                          onClick={() => onInsertImage(url, opt.layout)}
                          title={`แทรกรูปนี้แบบ${opt.label}ลงตำแหน่งเคอร์เซอร์ในเนื้อหา`}
                          className="min-h-[30px] px-1 rounded-lg bg-slate-100 hover:bg-emerald-600 text-slate-700 hover:text-white border border-slate-200 hover:border-emerald-600 text-[10px] font-bold transition-colors cursor-pointer font-heading"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex items-start gap-1.5 text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
          <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
          <span>
            ยังไม่ได้เลือกรูปภาพ — หากปล่อยว่างไว้ ระบบจะแสดงภาพ{' '}
            <code className="font-mono text-slate-700">us2th-placeholder.svg</code> แทนให้อัตโนมัติ
          </span>
        </div>
      )}

      {helperText && (
        <p className="text-[11px] text-slate-500 leading-relaxed">{helperText}</p>
      )}

      {studioState.open && (
        <SneakerBgStudioModal
          isOpen={studioState.open}
          onClose={() =>
            setStudioState({ open: false, targetIndex: null, imageUrl: null })
          }
          initialImageUrl={studioState.imageUrl}
          galleryImages={values}
          canReplace={studioState.targetIndex !== null}
          folder={folder}
          adminPassword={adminPassword}
          initialCredit={currentCredit}
          onComplete={handleStudioComplete}
        />
      )}
    </div>
  );
}
