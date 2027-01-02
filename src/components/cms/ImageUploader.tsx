'use client';

import React, { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { UploadCloud, Loader2, CheckCircle, AlertCircle, X, Info, Sparkles, CloudDownload, ClipboardPaste } from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import { compressImageToWebP, formatFileSize } from '@/lib/imageCompressor';
import type { SneakerBgStudioResult } from '@/components/cms/SneakerBgStudioModal';

const SneakerBgStudioModal = dynamic(
  () => import('@/components/cms/SneakerBgStudioModal'),
  { ssr: false }
);

interface ImageUploaderProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: 'deals' | 'articles' | 'inline' | 'reviews' | 'deliveries' | 'popups';
  adminPassword: string;
  placeholder?: string;
  helperText?: string;
  /** Enables the Sneaker Magazine Background Studio button next to upload */
  enableBgStudio?: boolean;
  /** Enables server-side fetch & R2 upload button next to Image URL input */
  enableUrlImport?: boolean;
  /** Enables pasting images directly from clipboard (Ctrl+V / Cmd+V) to upload to R2 */
  enableClipboardPaste?: boolean;
}

export default function ImageUploader({
  label,
  value,
  onChange,
  folder,
  adminPassword,
  placeholder = 'วางลิงก์รูปภาพ หรืออัปโหลดไฟล์จากเครื่องด้านล่าง (ไม่บังคับ)',
  helperText,
  enableBgStudio = false,
  enableUrlImport = false,
  enableClipboardPaste = false,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [importingUrl, setImportingUrl] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [compressionStats, setCompressionStats] = useState<{
    originalBytes: number;
    compressedBytes: number;
    width: number;
    height: number;
  } | null>(null);
  const [uploadStatus, setUploadStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const isBusy = uploading || importingUrl;
  const trimmedValue = value.trim();
  const canImportFromUrl =
    enableUrlImport && /^https?:\/\/.+/i.test(trimmedValue) && !isBusy;

  const uploadFile = async (rawFile: File, source: 'file' | 'clipboard' = 'file') => {
    if (!adminPassword) {
      setUploadStatus({
        type: 'error',
        text: 'กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนอัปโหลดรูป',
      });
      return;
    }

    setUploading(true);
    setUploadStatus(null);
    setCompressionStats(null);

    try {
      // Compress & resize client-side to WebP (max 1200px width, quality 0.8)
      const compressed = await compressImageToWebP(rawFile, {
        maxWidth: 1200,
        quality: 0.8,
      });

      if (compressed.wasCompressed) {
        setCompressionStats({
          originalBytes: compressed.originalBytes,
          compressedBytes: compressed.compressedBytes,
          width: compressed.width,
          height: compressed.height,
        });
      }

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
        throw new Error(data.error || 'ไม่สามารถอัปโหลดรูปภาพได้');
      }

      onChange(data.url);
      const savedPct =
        compressed.wasCompressed && compressed.originalBytes > 0
          ? Math.max(
              0,
              Math.round((1 - compressed.compressedBytes / compressed.originalBytes) * 100)
            )
          : 0;

      const sourcePrefix =
        source === 'clipboard' ? 'วางรูปจาก Clipboard + ' : '';

      setUploadStatus({
        type: 'success',
        text: compressed.wasCompressed
          ? `${sourcePrefix}บีบอัด WebP และอัปโหลดสำเร็จ (${formatFileSize(compressed.originalBytes)} → ${formatFileSize(compressed.compressedBytes)}${savedPct > 0 ? ` ประหยัด ${savedPct}%` : ''})`
          : `${sourcePrefix}อัปโหลดสำเร็จ (${data.bucket}) และใส่ลิงก์ถาวรให้เรียบร้อยแล้ว`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ';
      setUploadStatus({ type: 'error', text: msg });
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleImportFromUrl = async () => {
    if (!trimmedValue || !/^https?:\/\/.+/i.test(trimmedValue)) {
      setUploadStatus({
        type: 'error',
        text: 'กรุณาวางลิงก์รูปภาพที่ขึ้นต้นด้วย https:// หรือ http:// ก่อนกดดึงรูปขึ้น R2',
      });
      return;
    }

    if (!adminPassword) {
      setUploadStatus({
        type: 'error',
        text: 'กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนดึงรูปขึ้น R2',
      });
      return;
    }

    setImportingUrl(true);
    setUploadStatus(null);
    setCompressionStats(null);

    try {
      const res = await fetch('/api/cms/upload-from-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify({
          imageUrl: trimmedValue,
          folder,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.url) {
        throw new Error(data.error || `HTTP ${res.status}: ไม่สามารถดึงรูปภาพขึ้น R2 ได้`);
      }

      onChange(data.url);

      if (data.alreadyOnR2) {
        setUploadStatus({
          type: 'success',
          text: 'รูปภาพนี้อยู่บน Cloudflare R2 เรียบร้อยแล้ว ไม่จำเป็นต้องอัปโหลดซ้ำ',
        });
      } else {
        const origBytes = Number(data.originalBytes || 0);
        const finalBytes = Number(data.size || 0);
        const w = Number(data.width || 0);
        const h = Number(data.height || 0);

        if (origBytes > 0 && finalBytes > 0) {
          setCompressionStats({
            originalBytes: origBytes,
            compressedBytes: finalBytes,
            width: w,
            height: h,
          });
        }

        const savedPct =
          origBytes > 0 && finalBytes > 0
            ? Math.max(0, Math.round((1 - finalBytes / origBytes) * 100))
            : 0;

        setUploadStatus({
          type: 'success',
          text:
            origBytes > 0 && finalBytes > 0
              ? `ดึงรูปแปลง WebP เก็บขึ้น R2 สำเร็จ (${formatFileSize(origBytes)} → ${formatFileSize(finalBytes)}${savedPct > 0 ? ` ประหยัด ${savedPct}%` : ''}) และแทนที่ลิงก์ถาวรแล้ว`
              : `ดึงรูปเก็บขึ้น Cloudflare R2 (${data.bucket || 'us2th-media'}) และแทนที่ลิงก์ถาวรเรียบร้อยแล้ว`,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ดึงรูปภาพขึ้น R2 ไม่สำเร็จ';
      setUploadStatus({ type: 'error', text: msg });
    } finally {
      setImportingUrl(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLElement>) => {
    if (!enableClipboardPaste || isBusy) return;

    const items = e.clipboardData?.items;
    let pastedFile: File | null = null;

    if (items && items.length > 0) {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            pastedFile = file;
            break;
          }
        }
      }
    }

    if (!pastedFile && e.clipboardData?.files && e.clipboardData.files.length > 0) {
      for (let i = 0; i < e.clipboardData.files.length; i += 1) {
        const file = e.clipboardData.files[i];
        if (file.type.startsWith('image/')) {
          pastedFile = file;
          break;
        }
      }
    }

    if (!pastedFile) {
      // Allow regular text paste (e.g., pasting an Image URL into the input)
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const ext = (pastedFile.type.split('/')[1] || 'png').replace(/[^a-z0-9]/gi, '') || 'png';
    const namedFile =
      pastedFile.name && pastedFile.name !== 'image.png'
        ? pastedFile
        : new File([pastedFile], `clipboard-${Date.now()}.${ext}`, {
            type: pastedFile.type || 'image/png',
          });

    void uploadFile(namedFile, 'clipboard');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  };

  return (
    <div
      className="space-y-2.5 min-w-0"
      onPaste={enableClipboardPaste ? handlePaste : undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider font-heading">
          {label}
        </label>
        <span className="text-[11px] font-semibold text-slate-500">
          Optional • ย่อ WebP อัตโนมัติ (&le;1200px)
        </span>
      </div>

      {/* URL Input (Never required — optional with automatic placeholder fallback) */}
      <div className="flex flex-col sm:flex-row gap-2 min-w-0">
        <div className="flex gap-2 flex-1 min-w-0">
          <input
            type="text"
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={importingUrl}
            className="flex-1 min-w-0 min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-base sm:text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 font-semibold disabled:opacity-60"
          />
          {value && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                onChange('');
                setUploadStatus(null);
                setCompressionStats(null);
              }}
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="ล้างลิงก์รูปภาพ"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {enableUrlImport && (
          <button
            type="button"
            disabled={!canImportFromUrl}
            onClick={() => void handleImportFromUrl()}
            title="ดาวน์โหลดรูปจาก URL ภายนอก แปลงเป็น WebP และเก็บขึ้น Cloudflare R2 ถาวร (กันลิงก์ Facebook หมดอายุ)"
            className="min-h-[44px] px-3.5 py-2 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed font-heading shrink-0"
          >
            {importingUrl ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>กำลังดึงรูปขึ้น R2...</span>
              </>
            ) : (
              <>
                <CloudDownload className="w-4 h-4" />
                <span>ดึงรูปเก็บขึ้น R2</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Drag & Drop + Clipboard Paste + File Picker Zone */}
      <div
        tabIndex={enableClipboardPaste ? 0 : undefined}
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
        className={`rounded-2xl border-2 border-dashed p-3.5 transition-all outline-none ${
          enableClipboardPaste
            ? 'focus:border-sky-500 focus:bg-sky-50/40 focus:ring-2 focus:ring-sky-200/70'
            : ''
        } ${
          dragActive
            ? 'border-emerald-500 bg-emerald-50/70'
            : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <SafeImage
              src={value || null}
              alt="Image preview"
              className="w-14 h-14 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 font-heading">
                อัปโหลดรูปขึ้น Cloudflare R2 (ย่อ WebP อัตโนมัติ)
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                {enableClipboardPaste
                  ? 'ย่อสูงสุด 1200px แปลง WebP 80% อัตโนมัติ • คลิกกล่องนี้แล้วกด Ctrl+V / Cmd+V วางรูปจาก Clipboard, ลากวาง หรือเลือกไฟล์ได้ทันที'
                  : 'ย่อขนาดสูงสุด 1200px แปลง WebP 80% อัตโนมัติ ลากวางหรือเลือกจากมือถือได้ทันที'}
              </p>
              {enableClipboardPaste && (
                <p className="text-[11px] font-semibold text-sky-700 mt-1 inline-flex items-center gap-1">
                  <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
                  <span>รองรับวางรูป (Ctrl+V / Cmd+V) ลงในโซนนี้เพื่ออัปโหลดเข้า R2 ทันที</span>
                </p>
              )}
              {compressionStats && (
                <p className="text-[11px] font-mono font-bold text-emerald-700 mt-1">
                  ก่อน: {formatFileSize(compressionStats.originalBytes)} → หลัง:{' '}
                  {formatFileSize(compressionStats.compressedBytes)} ({compressionStats.width}×
                  {compressionStats.height}px)
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 w-full sm:w-auto">
            {enableBgStudio && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setStudioOpen(true)}
                title="ไดคัทฉากหลังและแต่งพื้นหลังไล่สีสไตล์นิตยสาร (ฟรีบนเบราว์เซอร์)"
                className="min-h-[44px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                <span>ไดคัท / แต่งพื้นหลัง</span>
              </button>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={() => inputRef.current?.click()}
              className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shrink-0"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังบีบอัด & อัปโหลด...</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4" />
                  <span>เลือกไฟล์รูปภาพ</span>
                </>
              )}
            </button>
          </div>
        </div>

        {uploadStatus && (
          <div
            className={`mt-3 p-2.5 rounded-xl text-xs font-semibold flex items-start gap-2 ${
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

      {/* Gentle optional placeholder reminder when URL is left empty */}
      {!value.trim() && (
        <div className="flex items-start gap-1.5 text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
          <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
          <span>
            ไม่จำเป็นต้องใส่รูป — หากปล่อยช่องนี้ว่างไว้ ระบบจะบันทึกผ่านตามปกติและแสดงภาพ{' '}
            <code className="font-mono text-slate-700">us2th-placeholder.svg</code> แทนให้อัตโนมัติ
          </span>
        </div>
      )}

      {helperText && (
        <p className="text-[11px] text-slate-500 leading-relaxed">{helperText}</p>
      )}

      {enableBgStudio && studioOpen && (
        <SneakerBgStudioModal
          isOpen={studioOpen}
          onClose={() => setStudioOpen(false)}
          initialImageUrl={value.trim() || null}
          galleryImages={value.trim() ? [value.trim()] : []}
          canReplace={Boolean(value.trim())}
          folder={folder}
          adminPassword={adminPassword}
          onComplete={(result: SneakerBgStudioResult) => {
            onChange(result.url);
            setCompressionStats(null);
            setUploadStatus({
              type: 'success',
              text: 'ไดคัทและอัปโหลดภาพพื้นหลังสตูดิโอขึ้น Cloudflare R2 สำเร็จแล้ว!',
            });
          }}
        />
      )}
    </div>
  );
}
