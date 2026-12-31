'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle,
  Columns2,
  Columns3,
  Download,
  Image as ImageIcon,
  LayoutGrid,
  LayoutPanelLeft,
  LayoutPanelTop,
  Loader2,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import { createStoreZipBlob, type ZipFileEntry } from '@/lib/clientZip';
import { formatImageCredit } from '@/lib/articleUtils';

export type SplitPatternId =
  | 'fb-top-1-bottom-2'
  | 'fb-left-1-right-2'
  | 'grid-2x2'
  | 'carousel-2'
  | 'carousel-3';

export type SplitExportFormat = 'png' | 'webp';
type SplitSourceKind = 'studio' | 'custom';
type SplitFitMode = 'cover' | 'contain';

interface SplitTileRect {
  index: number;
  code: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SplitPatternSpec {
  id: SplitPatternId;
  label: string;
  shortLabel: string;
  description: string;
  masterW: number;
  masterH: number;
  icon: React.ComponentType<{ className?: string }>;
  tiles: SplitTileRect[];
}

const SPLIT_PATTERNS: SplitPatternSpec[] = [
  {
    id: 'fb-top-1-bottom-2',
    label: 'FB 3-Photo (1 บน + 2 ล่าง)',
    shortLabel: 'FB 1 บน + 2 ล่าง',
    description: 'ชิ้น 01 กว้างเต็มบน (2:1) + ชิ้น 02 ล่างซ้าย + ชิ้น 03 ล่างขวา',
    masterW: 1600,
    masterH: 1600,
    icon: LayoutPanelTop,
    tiles: [
      { index: 0, code: '01', label: 'ครึ่งบน (เต็มกว้าง)', x: 0, y: 0, w: 1600, h: 800 },
      { index: 1, code: '02', label: 'ล่างซ้าย', x: 0, y: 800, w: 800, h: 800 },
      { index: 2, code: '03', label: 'ล่างขวา', x: 800, y: 800, w: 800, h: 800 },
    ],
  },
  {
    id: 'fb-left-1-right-2',
    label: 'FB 3-Photo (1 ซ้าย + 2 ขวา)',
    shortLabel: 'FB 1 ซ้าย + 2 ขวา',
    description: 'ชิ้น 01 ซ้ายเต็มสูง (1:2) + ชิ้น 02 ขวาบน + ชิ้น 03 ขวาล่าง',
    masterW: 1600,
    masterH: 1600,
    icon: LayoutPanelLeft,
    tiles: [
      { index: 0, code: '01', label: 'ฝั่งซ้าย (เต็มสูง)', x: 0, y: 0, w: 800, h: 1600 },
      { index: 1, code: '02', label: 'ขวาบน', x: 800, y: 0, w: 800, h: 800 },
      { index: 2, code: '03', label: 'ขวาล่าง', x: 800, y: 800, w: 800, h: 800 },
    ],
  },
  {
    id: 'grid-2x2',
    label: 'Grid 2×2 (4 ชิ้น)',
    shortLabel: 'Grid 2×2 (4 ชิ้น)',
    description: '4 ช่องจัตุรัสเท่ากัน (01 ซ้ายบน, 02 ขวาบน, 03 ซ้ายล่าง, 04 ขวาล่าง)',
    masterW: 1600,
    masterH: 1600,
    icon: LayoutGrid,
    tiles: [
      { index: 0, code: '01', label: 'ซ้ายบน', x: 0, y: 0, w: 800, h: 800 },
      { index: 1, code: '02', label: 'ขวาบน', x: 800, y: 0, w: 800, h: 800 },
      { index: 2, code: '03', label: 'ซ้ายล่าง', x: 0, y: 800, w: 800, h: 800 },
      { index: 3, code: '04', label: 'ขวาล่าง', x: 800, y: 800, w: 800, h: 800 },
    ],
  },
  {
    id: 'carousel-2',
    label: 'Carousel 2 ใบ (แนวนอน)',
    shortLabel: 'Carousel 2 ใบ',
    description: 'แบ่งแนวนอน 2 สไลด์เท่ากัน (1080×1080 ต่อใบ) ปัดซ้าย-ขวาไร้รอยต่อ',
    masterW: 2160,
    masterH: 1080,
    icon: Columns2,
    tiles: [
      { index: 0, code: '01', label: 'สไลด์ซ้าย', x: 0, y: 0, w: 1080, h: 1080 },
      { index: 1, code: '02', label: 'สไลด์ขวา', x: 1080, y: 0, w: 1080, h: 1080 },
    ],
  },
  {
    id: 'carousel-3',
    label: 'Carousel 3 ใบ (แนวนอน)',
    shortLabel: 'Carousel 3 ใบ',
    description: 'แบ่งแนวนอน 3 สไลด์เท่ากัน (1080×1080 ต่อใบ) ปัดต่อเนื่องแบบพาโนรามา',
    masterW: 3240,
    masterH: 1080,
    icon: Columns3,
    tiles: [
      { index: 0, code: '01', label: 'สไลด์ 1 (ซ้าย)', x: 0, y: 0, w: 1080, h: 1080 },
      { index: 1, code: '02', label: 'สไลด์ 2 (กลาง)', x: 1080, y: 0, w: 1080, h: 1080 },
      { index: 2, code: '03', label: 'สไลด์ 3 (ขวา)', x: 2160, y: 0, w: 1080, h: 1080 },
    ],
  },
];

interface SeamlessSplitPanelProps {
  /** Returns a freshly rendered clean composite canvas from Studio Mode 1 */
  getStudioMasterCanvas: () => HTMLCanvasElement | null;
  hasStudioArtwork: boolean;
  /** Increments when Studio composite updates so preview refreshes */
  studioVersion: number;
  galleryImages: string[];
  backdropHex: string;
  folder: 'articles' | 'deals' | 'inline' | 'reviews' | 'deliveries' | 'popups';
  adminPassword: string;
  creditInput: string;
  onCreditChange: (value: string) => void;
  onUploadBatchComplete: (urls: string[], credit?: string) => void;
  onBusyChange?: (busy: boolean) => void;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('blob:') && !src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ภาพต้นทางได้'));
    img.src = src;
  });
}

function buildFetchUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return `/api/cms/image-proxy?url=${encodeURIComponent(trimmed)}`;
}

function canvasToEncodedBlob(
  canvas: HTMLCanvasElement,
  format: SplitExportFormat,
  quality = 0.92
): Promise<Blob> {
  const mime = format === 'webp' ? 'image/webp' : 'image/png';
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob && blob.size > 0) {
          resolve(blob);
          return;
        }
        if (format === 'webp') {
          canvas.toBlob((pngBlob) => {
            if (pngBlob && pngBlob.size > 0) resolve(pngBlob);
            else reject(new Error('ไม่สามารถแปลงภาพเป็นไฟล์ได้'));
          }, 'image/png');
        } else {
          reject(new Error('ไม่สามารถแปลงภาพ PNG ได้'));
        }
      },
      mime,
      format === 'webp' ? quality : undefined
    );
  });
}

/**
 * Renders the source image (Canvas or HTMLImageElement) onto the target Seamless Split master canvas.
 */
function renderMasterSplitCanvas(
  targetCanvas: HTMLCanvasElement,
  source: HTMLCanvasElement | HTMLImageElement,
  masterW: number,
  masterH: number,
  fitMode: SplitFitMode,
  posX: number,
  posY: number,
  backdropHex: string
) {
  if (targetCanvas.width !== masterW || targetCanvas.height !== masterH) {
    targetCanvas.width = masterW;
    targetCanvas.height = masterH;
  }
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = backdropHex || '#F3F1EC';
  ctx.fillRect(0, 0, masterW, masterH);

  const srcW =
    source instanceof HTMLCanvasElement ? source.width : source.naturalWidth || source.width || 1;
  const srcH =
    source instanceof HTMLCanvasElement ? source.height : source.naturalHeight || source.height || 1;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const scale =
    fitMode === 'cover'
      ? Math.max(masterW / srcW, masterH / srcH)
      : Math.min(masterW / srcW, masterH / srcH);

  const drawW = srcW * scale;
  const drawH = srcH * scale;

  const extraX = masterW - drawW;
  const extraY = masterH - drawH;
  const drawX = extraX * (posX / 100);
  const drawY = extraY * (posY / 100);

  ctx.drawImage(source, drawX, drawY, drawW, drawH);
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function SeamlessSplitPanel({
  getStudioMasterCanvas,
  hasStudioArtwork,
  studioVersion,
  galleryImages,
  backdropHex,
  folder,
  adminPassword,
  creditInput,
  onCreditChange,
  onUploadBatchComplete,
  onBusyChange,
}: SeamlessSplitPanelProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const loadSeqRef = useRef(0);

  const [patternId, setPatternId] = useState<SplitPatternId>('fb-top-1-bottom-2');
  const [sourceKind, setSourceKind] = useState<SplitSourceKind>(
    hasStudioArtwork ? 'studio' : 'custom'
  );
  const [customImg, setCustomImg] = useState<HTMLImageElement | null>(null);
  const [customLabel, setCustomLabel] = useState('');
  const [isLoadingSource, setIsLoadingSource] = useState(false);
  const [fitMode, setFitMode] = useState<SplitFitMode>('cover');
  const [posX, setPosX] = useState(50);
  const [posY, setPosY] = useState(50);
  const [exportFormat, setExportFormat] = useState<SplitExportFormat>('png');
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const pattern = useMemo(
    () => SPLIT_PATTERNS.find((p) => p.id === patternId) || SPLIT_PATTERNS[0],
    [patternId]
  );

  const trackObjectUrl = useCallback((url: string) => {
    objectUrlsRef.current.push(url);
    return url;
  }, []);

  useEffect(() => {
    return () => {
      for (const u of objectUrlsRef.current) URL.revokeObjectURL(u);
      objectUrlsRef.current = [];
    };
  }, []);

  useEffect(() => {
    onBusyChange?.(isExporting || isLoadingSource);
  }, [isExporting, isLoadingSource, onBusyChange]);

  const effectiveSourceKind: SplitSourceKind =
    sourceKind === 'studio' && hasStudioArtwork ? 'studio' : 'custom';

  const getActiveMasterSource = useCallback((): HTMLCanvasElement | HTMLImageElement | null => {
    if (effectiveSourceKind === 'studio' && hasStudioArtwork) {
      return getStudioMasterCanvas();
    }
    return customImg;
  }, [effectiveSourceKind, hasStudioArtwork, getStudioMasterCanvas, customImg]);

  const hasMasterSource =
    (effectiveSourceKind === 'studio' && hasStudioArtwork) || Boolean(customImg);

  // Live render master preview canvas whenever source, pattern, fit, or focal point changes
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    const src = getActiveMasterSource();
    if (!src) {
      canvas.width = pattern.masterW;
      canvas.height = pattern.masterH;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = backdropHex || '#F3F1EC';
        ctx.fillRect(0, 0, pattern.masterW, pattern.masterH);
      }
      return;
    }

    renderMasterSplitCanvas(
      canvas,
      src,
      pattern.masterW,
      pattern.masterH,
      fitMode,
      posX,
      posY,
      backdropHex
    );
  }, [
    getActiveMasterSource,
    pattern,
    fitMode,
    posX,
    posY,
    backdropHex,
    studioVersion,
  ]);

  const handleLoadLocalFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP หรือ AVIF)');
      return;
    }
    const seq = ++loadSeqRef.current;
    setErrorMsg('');
    setStatusMsg('');
    setIsLoadingSource(true);
    try {
      const objUrl = trackObjectUrl(URL.createObjectURL(file));
      const img = await loadImageElement(objUrl);
      if (loadSeqRef.current !== seq) return;
      setCustomImg(img);
      setCustomLabel(file.name);
      setSourceKind('custom');
      setPosX(50);
      setPosY(50);
    } catch (err) {
      if (loadSeqRef.current !== seq) return;
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถโหลดไฟล์รูปภาพได้');
    } finally {
      if (loadSeqRef.current === seq) setIsLoadingSource(false);
    }
  };

  const handleLoadGalleryUrl = async (url: string, idx: number) => {
    const seq = ++loadSeqRef.current;
    setErrorMsg('');
    setStatusMsg('');
    setIsLoadingSource(true);
    try {
      const res = await fetch(buildFetchUrl(url));
      if (!res.ok) {
        let serverError = `โหลดรูปไม่สำเร็จ (HTTP ${res.status})`;
        try {
          const j = (await res.json()) as { error?: string };
          if (j?.error) serverError = j.error;
        } catch {
          // keep fallback
        }
        throw new Error(serverError);
      }
      const blob = await res.blob();
      const objUrl = trackObjectUrl(URL.createObjectURL(blob));
      const img = await loadImageElement(objUrl);
      if (loadSeqRef.current !== seq) return;
      setCustomImg(img);
      setCustomLabel(`รูปจากแกลเลอรี #${idx + 1}`);
      setSourceKind('custom');
      setPosX(50);
      setPosY(50);
    } catch (err) {
      if (loadSeqRef.current !== seq) return;
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถดึงรูปจากแกลเลอรีได้');
    } finally {
      if (loadSeqRef.current === seq) setIsLoadingSource(false);
    }
  };

  /**
   * Produces all sliced tile blobs cleanly from an offscreen master canvas.
   */
  const sliceTiles = async (
    format: SplitExportFormat
  ): Promise<Array<{ tile: SplitTileRect; blob: Blob; filename: string }>> => {
    const src = getActiveMasterSource();
    if (!src) {
      throw new Error('กรุณาเลือกรูปภาพต้นทางก่อนหั่นภาพ');
    }

    const masterCanvas = document.createElement('canvas');
    renderMasterSplitCanvas(
      masterCanvas,
      src,
      pattern.masterW,
      pattern.masterH,
      fitMode,
      posX,
      posY,
      backdropHex
    );

    const results: Array<{ tile: SplitTileRect; blob: Blob; filename: string }> = [];

    for (const tile of pattern.tiles) {
      const tileCanvas = document.createElement('canvas');
      tileCanvas.width = tile.w;
      tileCanvas.height = tile.h;
      const tCtx = tileCanvas.getContext('2d');
      if (!tCtx) {
        throw new Error('ไม่สามารถสร้าง Canvas สำหรับหั่นภาพได้');
      }
      tCtx.imageSmoothingEnabled = true;
      tCtx.imageSmoothingQuality = 'high';
      tCtx.drawImage(masterCanvas, tile.x, tile.y, tile.w, tile.h, 0, 0, tile.w, tile.h);

      const blob = await canvasToEncodedBlob(tileCanvas, format, 0.92);
      const ext = blob.type === 'image/webp' ? 'webp' : 'png';
      const filename = `us2th-split-${tile.code}.${ext}`;
      results.push({ tile, blob, filename });
    }

    return results;
  };

  const handleDownloadSingleTile = async (tileIdx: number) => {
    if (!hasMasterSource || isExporting) return;
    setErrorMsg('');
    setStatusMsg('');
    setIsExporting(true);
    try {
      const all = await sliceTiles(exportFormat);
      const picked = all[tileIdx];
      if (picked) {
        triggerBrowserDownload(picked.blob, picked.filename);
        setStatusMsg(`ดาวน์โหลด ${picked.filename} เรียบร้อยแล้ว`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถดาวน์โหลดไฟล์ได้');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadZip = async () => {
    if (!hasMasterSource || isExporting) return;
    setErrorMsg('');
    setStatusMsg('');
    setIsExporting(true);
    setExportProgress(`กำลังหั่นภาพและรวมไฟล์ .ZIP (${pattern.tiles.length} ชิ้น)...`);

    try {
      const sliced = await sliceTiles(exportFormat);
      const entries: ZipFileEntry[] = [];
      for (const item of sliced) {
        const ab = await item.blob.arrayBuffer();
        entries.push({ name: item.filename, data: new Uint8Array(ab) });
      }
      const zipBlob = createStoreZipBlob(entries);
      triggerBrowserDownload(zipBlob, `us2th-${pattern.id}-${Date.now()}.zip`);
      setStatusMsg(
        `ดาวน์โหลดไฟล์ ZIP ครบทั้ง ${sliced.length} ชิ้น (${sliced.map((s) => s.filename).join(', ')}) เรียบร้อยแล้ว!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถสร้างไฟล์ ZIP ได้');
    } finally {
      setIsExporting(false);
      setExportProgress('');
    }
  };

  const handleDownloadSequential = async () => {
    if (!hasMasterSource || isExporting) return;
    setErrorMsg('');
    setStatusMsg('');
    setIsExporting(true);

    try {
      const sliced = await sliceTiles(exportFormat);
      for (let i = 0; i < sliced.length; i++) {
        setExportProgress(`กำลังดาวน์โหลด ${sliced[i].filename} (${i + 1}/${sliced.length})...`);
        triggerBrowserDownload(sliced[i].blob, sliced[i].filename);
        if (i < sliced.length - 1) {
          await new Promise((r) => window.setTimeout(r, 280));
        }
      }
      setStatusMsg(`ทยอยดาวน์โหลดครบทั้ง ${sliced.length} ไฟล์เรียงตามลำดับเรียบร้อยแล้ว!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถดาวน์โหลดไฟล์ได้');
    } finally {
      setIsExporting(false);
      setExportProgress('');
    }
  };

  const handleUploadAllToR2 = async () => {
    if (!hasMasterSource || isExporting) return;
    if (!adminPassword) {
      setErrorMsg('กรุณาเข้าสู่ระบบแอดมินใหม่เพื่อยืนยันสิทธิ์ก่อนอัปโหลดขึ้น R2');
      return;
    }

    setErrorMsg('');
    setStatusMsg('');
    setIsExporting(true);
    setExportProgress(`กำลังหั่นภาพและอัปโหลด ${pattern.tiles.length} ชิ้นขึ้น Cloudflare R2...`);

    try {
      // Upload WebP quality 0.92 so /api/upload preserves exact quality directly to R2
      const sliced = await sliceTiles('webp');
      const formData = new FormData();
      formData.append('folder', folder);

      for (const item of sliced) {
        const mime = item.blob.type === 'image/webp' ? 'image/webp' : 'image/png';
        const file = new File([item.blob], item.filename, { type: mime });
        formData.append('files', file);
      }

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'x-admin-password': adminPassword,
        },
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      const uploadedUrls: string[] = Array.isArray(data.urls)
        ? data.urls.filter((u: unknown): u is string => typeof u === 'string' && Boolean(u.trim()))
        : data.url
        ? [String(data.url)]
        : [];

      if (!res.ok || !data.success || uploadedUrls.length === 0) {
        throw new Error(data.error || `อัปโหลดขึ้น R2 ไม่สำเร็จ (HTTP ${res.status})`);
      }

      const normalizedCredit = formatImageCredit(creditInput);
      onUploadBatchComplete(uploadedUrls, normalizedCredit || undefined);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดระหว่างอัปโหลดชิ้นที่หั่นขึ้น Cloudflare R2'
      );
    } finally {
      setIsExporting(false);
      setExportProgress('');
    }
  };

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="p-3 rounded-sm bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-semibold flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span className="break-words">{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-semibold flex items-start gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span className="break-words">{statusMsg}</span>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleLoadLocalFile(f);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }}
        className="hidden"
      />

      {/* Pattern Selector Bar */}
      <div className="bg-white border border-neutral-200 rounded-sm p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500">
            1. เลือกแพทเทิร์นหั่นภาพต่อเนื่อง (SEAMLESS SPLIT PRESETS)
          </span>
          <span className="text-[11px] font-sans text-neutral-500">{pattern.description}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
          {SPLIT_PATTERNS.map((spec) => {
            const Icon = spec.icon;
            const isActive = patternId === spec.id;
            return (
              <button
                key={spec.id}
                type="button"
                disabled={isExporting}
                onClick={() => setPatternId(spec.id)}
                className={`min-h-[42px] px-2.5 py-2 rounded-sm border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading ${
                  isActive
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{spec.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT (7 cols): Master Split Preview with Dashed Cut Guides & Sequence Numbers */}
        <div className="lg:col-span-7 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-700">
                CUT GUIDE PREVIEW
              </span>
              <span className="px-2 py-0.5 bg-neutral-200/80 text-neutral-700 text-[10px] font-mono font-semibold">
                {pattern.masterW}×{pattern.masterH}px → {pattern.tiles.length} ไฟล์
              </span>
            </div>
            <span className="text-[11px] text-neutral-500">
              เส้นประและเลขลำดับแสดงเฉพาะ Preview (ไม่ติดลงไฟล์จริง)
            </span>
          </div>

          <div className="bg-white border border-neutral-300 overflow-hidden flex flex-col">
            <div className="px-3 py-1.5 bg-[#111111] text-white flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider">
              <span className="truncate">{pattern.label}</span>
              <span className="text-emerald-400 shrink-0">
                {pattern.tiles.length} PIECES • .{exportFormat.toUpperCase()}
              </span>
            </div>

            {!hasMasterSource ? (
              <div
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
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragActive(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleLoadLocalFile(f);
                }}
                className={`w-full min-h-[280px] flex flex-col items-center justify-center p-6 text-center transition-colors ${
                  dragActive ? 'bg-emerald-50/70' : 'bg-neutral-50'
                }`}
              >
                <UploadCloud className="w-8 h-8 text-neutral-400 mb-2" />
                <p className="text-sm font-bold text-neutral-800 font-heading">
                  ยังไม่มีภาพต้นทางสำหรับหั่น
                </p>
                <p className="text-xs text-neutral-500 mt-1">
                  เลือกรูปจากแกลเลอรีด้านขวา อัปโหลดไฟล์ใหม่ หรือกลับไปแต่งภาพในโหมดสตูดิโอก่อนได้เลย
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 min-h-[40px] px-4 rounded-sm bg-[#111111] hover:bg-neutral-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer font-heading"
                >
                  <UploadCloud className="w-4 h-4" />
                  <span>อัปโหลดภาพผืนใหญ่จากเครื่อง</span>
                </button>
              </div>
            ) : (
              <div
                className="relative w-full bg-neutral-100 overflow-hidden select-none"
                style={{ aspectRatio: `${pattern.masterW} / ${pattern.masterH}` }}
              >
                <canvas
                  ref={previewCanvasRef}
                  aria-label={`ตัวอย่างเส้นตัดแบบ ${pattern.label}`}
                  className="block w-full h-full"
                />

                {/* Dashed Cut Guide Lines + Sequence Number Badges (UI overlay only) */}
                {pattern.tiles.map((tile) => {
                  const leftPct = (tile.x / pattern.masterW) * 100;
                  const topPct = (tile.y / pattern.masterH) * 100;
                  const widthPct = (tile.w / pattern.masterW) * 100;
                  const heightPct = (tile.h / pattern.masterH) * 100;

                  return (
                    <div
                      key={`cut-guide-${tile.code}`}
                      style={{
                        left: `${leftPct}%`,
                        top: `${topPct}%`,
                        width: `${widthPct}%`,
                        height: `${heightPct}%`,
                      }}
                      className="absolute pointer-events-none border border-dashed border-white/95 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.45)] flex items-center justify-center"
                    >
                      <div className="flex flex-col items-center gap-0.5 bg-black/70 backdrop-blur-[2px] border border-white/25 px-2.5 py-1.5 text-white shadow-md">
                        <span className="text-base sm:text-lg font-mono font-black leading-none text-emerald-400">
                          {tile.code}
                        </span>
                        <span className="text-[10px] font-heading font-bold leading-tight text-white/95 whitespace-nowrap">
                          {tile.label}
                        </span>
                        <span className="text-[9px] font-mono text-white/70">
                          {tile.w}×{tile.h}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {(isLoadingSource || isExporting) && (
                  <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px] flex flex-col items-center justify-center text-white gap-2 p-4 text-center">
                    <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
                    <span className="text-xs font-bold font-heading">
                      {isLoadingSource
                        ? 'กำลังโหลดภาพต้นทาง...'
                        : exportProgress || 'กำลังหั่นภาพ...'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Individual Tile Quick-Download Order Strip */}
          {hasMasterSource && (
            <div className="bg-white border border-neutral-200 rounded-sm p-3 space-y-2">
              <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500">
                ลำดับไฟล์สำหรับอัปโหลดขึ้น Facebook / Carousel (คลิกเพื่อโหลดเฉพาะชิ้นได้)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {pattern.tiles.map((tile) => (
                  <button
                    key={`dl-tile-${tile.code}`}
                    type="button"
                    disabled={isExporting}
                    onClick={() => void handleDownloadSingleTile(tile.index)}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-sm bg-neutral-50 hover:bg-[#111111] text-neutral-800 hover:text-white border border-neutral-200 hover:border-[#111111] text-left transition-colors cursor-pointer disabled:opacity-40 flex items-center justify-between gap-1.5"
                  >
                    <div className="min-w-0">
                      <span className="block text-[10px] font-mono font-bold truncate">
                        us2th-split-{tile.code}.{exportFormat}
                      </span>
                      <span className="block text-[9px] opacity-70 truncate">{tile.label}</span>
                    </div>
                    <Download className="w-3.5 h-3.5 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT (5 cols): Master Source Picker + Framing + Export Actions */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          {/* Source Selector */}
          <div className="bg-white border border-neutral-200 rounded-sm p-4 space-y-3">
            <span className="block text-xs font-bold text-neutral-900 font-heading">
              2. ภาพต้นทางผืนใหญ่ (Master Image)
            </span>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!hasStudioArtwork || isLoadingSource}
                onClick={() => setSourceKind('studio')}
                className={`min-h-[40px] px-2.5 rounded-sm border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 font-heading ${
                  effectiveSourceKind === 'studio'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>ใช้ภาพจากสตูดิโอ</span>
              </button>

              <button
                type="button"
                disabled={isLoadingSource}
                onClick={() => fileInputRef.current?.click()}
                className={`min-h-[40px] px-2.5 rounded-sm border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading ${
                  effectiveSourceKind === 'custom' && customImg
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                }`}
              >
                <UploadCloud className="w-3.5 h-3.5 shrink-0" />
                <span>อัปโหลดรูปใหม่</span>
              </button>
            </div>

            {effectiveSourceKind === 'custom' && customLabel && (
              <p className="text-[11px] text-neutral-600 truncate">
                กำลังใช้: <strong className="text-neutral-900">{customLabel}</strong>
              </p>
            )}

            {/* Pick from post gallery (via /api/cms/image-proxy) */}
            {galleryImages.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-neutral-100">
                <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500">
                  หรือเลือกรูปจากแกลเลอรีโพสต์นี้ ({galleryImages.length} รูป)
                </span>
                <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 max-h-[118px] overflow-y-auto pr-0.5">
                  {galleryImages.map((url, idx) => (
                    <button
                      key={`split-gal-${url}-${idx}`}
                      type="button"
                      disabled={isLoadingSource || isExporting}
                      onClick={() => void handleLoadGalleryUrl(url, idx)}
                      title={`ใช้รูปแกลเลอรี #${idx + 1} เป็นภาพต้นทางสำหรับหั่น`}
                      className="group relative aspect-square rounded-none overflow-hidden border border-neutral-200 hover:border-emerald-600 bg-neutral-100 cursor-pointer disabled:opacity-40"
                    >
                      <SafeImage
                        src={url}
                        alt={`แกลเลอรี #${idx + 1}`}
                        loading="lazy"
                        className="block w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute bottom-0.5 right-0.5 px-1 bg-black/65 text-white text-[9px] font-mono font-bold">
                        #{idx + 1}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Fit & Focal Shift Controls */}
            {hasMasterSource && (
              <div className="pt-2.5 border-t border-neutral-100 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-neutral-700 font-heading inline-flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5 text-neutral-400" />
                    <span>การจัดวางภาพผืนใหญ่:</span>
                  </span>
                  <div className="inline-flex border border-neutral-200 bg-neutral-50 rounded-sm p-0.5">
                    {(
                      [
                        { id: 'cover' as const, label: 'เต็มกรอบ (Cover)' },
                        { id: 'contain' as const, label: 'ไม่ครอป (Contain)' },
                      ]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFitMode(opt.id)}
                        className={`px-2 py-1 text-[10px] font-bold rounded-xs transition-colors cursor-pointer font-heading ${
                          fitMode === opt.id
                            ? 'bg-[#111111] text-white'
                            : 'text-neutral-600 hover:text-neutral-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-mono text-neutral-600">
                      <span>เลื่อนซ้าย-ขวา</span>
                      <span>{posX}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={posX}
                      onChange={(e) => setPosX(Number(e.target.value))}
                      className="w-full accent-[#059669] cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-mono text-neutral-600">
                      <span>เลื่อนบน-ล่าง</span>
                      <span>{posY}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={posY}
                      onChange={(e) => setPosY(Number(e.target.value))}
                      className="w-full accent-[#059669] cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Export Format + Download All (ZIP / Sequential) + Upload Batch to R2 */}
          <div className="bg-white border border-neutral-200 rounded-sm p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-neutral-900 font-heading">
                3. ดาวน์โหลดไฟล์หั่นทั้งหมด / อัปโหลดขึ้น R2
              </span>

              {/* .PNG / .WEBP Format Selector */}
              <div className="inline-flex border border-neutral-200 bg-neutral-50 rounded-sm p-0.5">
                {(['png', 'webp'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setExportFormat(fmt)}
                    className={`px-2.5 py-1 text-[10px] font-mono font-bold uppercase rounded-xs transition-colors cursor-pointer ${
                      exportFormat === fmt
                        ? 'bg-[#111111] text-white'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    .{fmt}
                  </button>
                ))}
              </div>
            </div>

            {/* Download All (.ZIP) */}
            <button
              type="button"
              disabled={!hasMasterSource || isExporting || isLoadingSource}
              onClick={() => void handleDownloadZip()}
              className="w-full min-h-[46px] px-4 rounded-sm bg-[#111111] hover:bg-neutral-800 disabled:bg-neutral-300 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shadow-xs"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{exportProgress || 'กำลังเตรียมไฟล์...'}</span>
                </>
              ) : (
                <>
                  <Archive className="w-4 h-4 text-emerald-400" />
                  <span>
                    ดาวน์โหลดทั้งหมดเป็นไฟล์ .ZIP ({pattern.tiles.length} ชิ้น .{exportFormat.toUpperCase()})
                  </span>
                </>
              )}
            </button>

            {/* Download Sequentially (Great for Mobile / Direct FB Upload) */}
            <button
              type="button"
              disabled={!hasMasterSource || isExporting || isLoadingSource}
              onClick={() => void handleDownloadSequential()}
              className="w-full min-h-[40px] px-4 rounded-sm bg-white hover:bg-neutral-100 disabled:opacity-40 text-neutral-800 border border-neutral-300 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                ทยอยดาวน์โหลดทุกชิ้นทีละไฟล์ (us2th-split-01..0{pattern.tiles.length}.{exportFormat})
              </span>
            </button>

            {/* Optional Credit + Batch Upload to R2 Gallery */}
            <div className="pt-3 border-t border-neutral-100 space-y-2">
              <label className="block text-[11px] font-bold text-neutral-600 font-heading">
                เครดิตภาพ (กรณีอัปโหลดเข้าแกลเลอรีบทความ — ไม่บังคับ)
              </label>
              <input
                type="text"
                placeholder="เช่น Images: Nike, Photos: @username"
                value={creditInput}
                onChange={(e) => onCreditChange(e.target.value)}
                className="w-full min-h-[38px] bg-neutral-50 border border-neutral-200 focus:bg-white focus:border-[#111111] rounded-sm px-3 text-xs text-neutral-800 outline-none placeholder:text-neutral-400 font-medium"
              />

              <button
                type="button"
                disabled={!hasMasterSource || isExporting || isLoadingSource}
                onClick={() => void handleUploadAllToR2()}
                className="w-full min-h-[44px] px-4 rounded-sm bg-[#059669] hover:bg-[#047857] disabled:bg-neutral-300 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shadow-xs"
              >
                <UploadCloud className="w-4 h-4" />
                <span>
                  อัปโหลดชิ้นที่หั่นทั้งหมดเข้าแกลเลอรี R2 ({pattern.tiles.length} รูป)
                </span>
              </button>
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                อัปโหลดเป็น WebP เข้า Cloudflare R2 เรียงลำดับ <code className="font-mono">01..0{pattern.tiles.length}</code> พร้อมนำไปวางต่อกันในบทความด้วย{' '}
                <code className="font-mono text-neutral-700">:::grid 2</code> หรือ{' '}
                <code className="font-mono text-neutral-700">:::grid 3</code> ได้ทันที
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
