'use client';

import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle,
  ClipboardPaste,
  ExternalLink,
  Loader2,
  Ruler,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import { formatFileSize } from '@/lib/imageCompressor';

interface SizeChartUploaderProps {
  value: string;
  onChange: (url: string) => void;
  adminPassword: string;
}

export default function SizeChartUploader({
  value,
  onChange,
  adminPassword,
}: SizeChartUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const uploadSizeChartFile = async (
    rawFile: File,
    source: 'file' | 'clipboard' = 'file'
  ) => {
    if (!adminPassword) {
      setStatusMsg({
        type: 'error',
        text: 'กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนอัปโหลดรูปตารางไซส์',
      });
      return;
    }

    setUploading(true);
    setStatusMsg(null);

    try {
      const formData = new FormData();
      formData.append('file', rawFile);
      formData.append('mode', 'custom');

      const res = await fetch('/api/cms/size-charts/upload', {
        method: 'POST',
        headers: {
          'x-admin-password': adminPassword,
        },
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.url) {
        throw new Error(
          data.error || `HTTP ${res.status}: ไม่สามารถอัปโหลดรูปตารางไซส์ได้`
        );
      }

      onChange(String(data.url));

      const origBytes = Number(data.originalBytes || 0);
      const finalBytes = Number(data.size || 0);
      const width = Number(data.width || 0);
      const height = Number(data.height || 0);
      const sourcePrefix = source === 'clipboard' ? 'วางรูปจาก Clipboard + ' : '';

      setStatusMsg({
        type: 'success',
        text:
          origBytes > 0 && finalBytes > 0
            ? `${sourcePrefix}แปลง WebP (${width}×${height}px) เก็บที่ size-charts/custom/ สำเร็จ (${formatFileSize(origBytes)} → ${formatFileSize(finalBytes)})`
            : `${sourcePrefix}อัปโหลดตารางไซส์ขึ้น R2 (size-charts/custom/) และเติมลิงก์ให้เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'อัปโหลดรูปตารางไซส์ไม่สำเร็จ',
      });
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void uploadSizeChartFile(file, 'file');
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      void uploadSizeChartFile(file, 'file');
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLElement>) => {
    if (uploading) return;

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
      // Allow regular URL text paste inside the input
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const ext =
      (pastedFile.type.split('/')[1] || 'png').replace(/[^a-z0-9]/gi, '') || 'png';
    const namedFile =
      pastedFile.name && pastedFile.name !== 'image.png'
        ? pastedFile
        : new File([pastedFile], `custom-size-chart-${Date.now()}.${ext}`, {
            type: pastedFile.type || 'image/png',
          });

    void uploadSizeChartFile(namedFile, 'clipboard');
  };

  const trimmedValue = value.trim();

  return (
    <div className="space-y-2.5 min-w-0" onPaste={handlePaste}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold text-slate-700 uppercase tracking-wider font-heading inline-flex items-center gap-1.5">
          <Ruler className="w-3.5 h-3.5 text-slate-500" />
          <span>ลิงก์รูปตารางไซส์ประกอบ (Size Chart URL - ถ้ามี)</span>
        </label>
        <span className="text-[11px] font-semibold text-slate-500">
          WebP &le;1400px (q85) • size-charts/custom/
        </span>
      </div>

      {/* URL Input + Clear */}
      <div className="flex gap-2 min-w-0">
        <input
          type="text"
          placeholder="ปล่อยว่างหากใช้ตารางไซส์รองเท้ามาตรฐานอัตโนมัติ (หรือวาง URL / กด Ctrl+V วางรูป)"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={uploading}
          className="flex-1 min-w-0 min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 font-semibold disabled:opacity-60"
        />
        {trimmedValue && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => {
              onChange('');
              setStatusMsg(null);
            }}
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="ล้างลิงก์ตารางไซส์"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Upload / Clipboard Paste / Preview Zone */}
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
        className={`rounded-2xl border-2 border-dashed p-3.5 transition-all outline-none focus:border-sky-500 focus:bg-sky-50/40 focus:ring-2 focus:ring-sky-200/70 ${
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
            {trimmedValue ? (
              <a
                href={trimmedValue}
                target="_blank"
                rel="noopener noreferrer"
                title="คลิกเพื่อเปิดดูรูปตารางไซส์ขนาดเต็ม"
                className="relative group w-16 h-16 rounded-xl overflow-hidden border border-slate-200 bg-white shrink-0 block"
              >
                <SafeImage
                  src={trimmedValue}
                  alt="Size chart preview"
                  className="w-full h-full object-contain bg-white"
                />
                <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                  <ExternalLink className="w-4 h-4" />
                </span>
              </a>
            ) : (
              <div className="w-16 h-16 rounded-xl border border-dashed border-slate-300 bg-white flex items-center justify-center text-slate-400 shrink-0">
                <Ruler className="w-6 h-6" />
              </div>
            )}

            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 font-heading">
                {trimmedValue
                  ? 'พร้อมแสดงตารางไซส์เฉพาะดีลนี้'
                  : 'อัปโหลดหรือวางตารางไซส์เฉพาะรุ่น (เสื้อผ้า / กางเกง / แบรนด์ใหม่)'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                คลิกโซนนี้แล้วกด <kbd className="px-1 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">Ctrl+V</kbd> / <kbd className="px-1 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">Cmd+V</kbd> วางภาพที่แคปมา หรือเลือกไฟล์จากเครื่อง/มือถือ ระบบจะย่อ WebP (&le;1400px, q85) ขึ้น R2 อัตโนมัติ
              </p>
              <p className="text-[11px] font-semibold text-sky-700 mt-1 inline-flex items-center gap-1">
                <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
                <span>รองรับ Paste จาก Clipboard ลงช่อง URL หรือโซนนี้ทันที</span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 w-full sm:w-auto">
            {trimmedValue && (
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  onChange('');
                  setStatusMsg(null);
                }}
                className="min-h-[42px] px-3 py-2 bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-600 hover:text-red-700 disabled:opacity-50 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ล้างรูป</span>
              </button>
            )}

            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="min-h-[42px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading shrink-0"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังอัปโหลดขึ้น R2...</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4" />
                  <span>{trimmedValue ? 'เปลี่ยนรูปตารางไซส์' : 'อัปโหลดรูปตารางไซส์'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`mt-3 p-2.5 rounded-xl text-xs font-semibold flex items-start gap-2 ${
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
