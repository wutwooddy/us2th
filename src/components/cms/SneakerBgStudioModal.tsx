'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  X,
  UploadCloud,
  Sparkles,
  Loader2,
  CheckCircle,
  AlertCircle,
  Palette,
  RefreshCw,
  Columns2,
  Square,
  RectangleHorizontal,
  ImagePlus,
  Replace,
  Scissors,
} from 'lucide-react';
import { formatImageCredit } from '@/lib/articleUtils';
import { formatFileSize } from '@/lib/imageCompressor';

export type StudioOutputMode = 'replace' | 'add';
export type StudioAspectRatio = '4:3' | '1:1';
export type StudioPresetId = 'auto' | 'warm-gray' | 'cool-gray' | 'dark-editorial' | 'custom';

export interface SneakerBgStudioResult {
  url: string;
  mode: StudioOutputMode;
  credit?: string;
}

interface SneakerBgStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialImageUrl?: string | null;
  initialFile?: File | null;
  canReplace?: boolean;
  folder?: 'articles' | 'deals' | 'inline' | 'reviews' | 'deliveries';
  adminPassword: string;
  initialCredit?: string;
  onComplete: (result: SneakerBgStudioResult) => void;
}

interface StudioPalette {
  centerHex: string;
  midHex: string;
  edgeHex: string;
  swatchHex: string;
  isDark: boolean;
  label: string;
}

interface CutoutBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

const DEFAULT_AUTO_PALETTE: StudioPalette = {
  centerHex: '#EFECE6',
  midHex: '#E5E1D9',
  edgeHex: '#D1CCC2',
  swatchHex: '#D8D2C7',
  isDark: false,
  label: 'Auto (สีรองเท้า)',
};

const STATIC_PRESETS: Record<Exclude<StudioPresetId, 'auto' | 'custom'>, StudioPalette> = {
  'warm-gray': {
    centerHex: '#F3F1EC',
    midHex: '#E7E4DC',
    edgeHex: '#D4CFC5',
    swatchHex: '#DDD8CE',
    isDark: false,
    label: 'Soft Warm Gray',
  },
  'cool-gray': {
    centerHex: '#F1F4F7',
    midHex: '#E2E7EE',
    edgeHex: '#CCD4DE',
    swatchHex: '#D3DCE6',
    isDark: false,
    label: 'Cool Studio Gray',
  },
  'dark-editorial': {
    centerHex: '#2F3238',
    midHex: '#1E2025',
    edgeHex: '#0F1013',
    swatchHex: '#1D1F24',
    isDark: true,
    label: 'Dark Editorial',
  },
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;

  if (d === 0) return [0, 0, l * 100];

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  } else if (max === gn) {
    h = ((bn - rn) / d + 2) * 60;
  } else {
    h = ((rn - gn) / d + 4) * 60;
  }

  return [h, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return [225, 222, 215];
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return [225, 222, 215];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Derives a cohesive studio Radial Gradient palette from any user-picked custom hex color.
 */
function buildPaletteFromCustomHex(hex: string): StudioPalette {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const isDark = l < 36;

  if (isDark) {
    return {
      centerHex: hslToHex(h, clamp(s * 0.85, 4, 55), clamp(l + 10, 14, 42)),
      midHex: hslToHex(h, clamp(s * 0.9, 4, 55), clamp(l, 10, 34)),
      edgeHex: hslToHex(h, clamp(s * 0.95, 4, 60), clamp(l - 10, 5, 24)),
      swatchHex: hex,
      isDark: true,
      label: 'สีที่เลือกเอง',
    };
  }

  return {
    centerHex: hslToHex(h, clamp(s * 0.72, 4, 62), clamp(l + 7, 50, 95)),
    midHex: hslToHex(h, clamp(s * 0.82, 4, 66), clamp(l, 42, 88)),
    edgeHex: hslToHex(h, clamp(s * 0.9, 6, 72), clamp(l - 10, 30, 78)),
    swatchHex: hex,
    isDark: false,
    label: 'สีที่เลือกเอง',
  };
}

/**
 * Computes tight non-transparent bounding box of the cutout sneaker and extracts
 * a tasteful desaturated editorial accent backdrop palette from the sneaker's pixels.
 */
function analyzeCutoutSneaker(img: HTMLImageElement): {
  bounds: CutoutBounds;
  palette: StudioPalette;
} {
  const natW = img.naturalWidth || img.width || 1;
  const natH = img.naturalHeight || img.height || 1;

  // Analyze on a fast downscaled canvas (max 240px) for instant bounding-box + color extraction
  const maxDim = 240;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const sw = Math.max(1, Math.round(natW * scale));
  const sh = Math.max(1, Math.round(natH * scale));

  const offscreen = document.createElement('canvas');
  offscreen.width = sw;
  offscreen.height = sh;
  const ctx = offscreen.getContext('2d', { willReadFrequently: true });

  if (!ctx) {
    return {
      bounds: { x: 0, y: 0, width: natW, height: natH },
      palette: DEFAULT_AUTO_PALETTE,
    };
  }

  ctx.drawImage(img, 0, 0, sw, sh);
  const { data } = ctx.getImageData(0, 0, sw, sh);

  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  let opaqueCount = 0;

  // 24 hue buckets (15 degrees each) for weighted sneaker accent extraction
  const BUCKET_COUNT = 24;
  const bucketWeight = new Float64Array(BUCKET_COUNT);
  const bucketHueSin = new Float64Array(BUCKET_COUNT);
  const bucketHueCos = new Float64Array(BUCKET_COUNT);
  const bucketSatSum = new Float64Array(BUCKET_COUNT);
  let chromaticPixels = 0;
  let warmLumSum = 0;

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const idx = (y * sw + x) * 4;
      const a = data[idx + 3];

      if (a > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }

      if (a < 180) continue;
      opaqueCount += 1;

      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const [h, s, l] = rgbToHsl(r, g, b);
      warmLumSum += l;

      // Skip near-black, near-white, and flat neutral gray pixels so accent colors win
      if (l < 14 || l > 88 || s < 12) continue;

      chromaticPixels += 1;
      const bucket = Math.floor(((h % 360) + 360) % 360 / (360 / BUCKET_COUNT)) % BUCKET_COUNT;
      const midToneFactor = 1 - Math.abs(l - 50) / 55;
      const weight = (s / 100) * Math.max(0.25, midToneFactor);
      const rad = (h * Math.PI) / 180;

      bucketWeight[bucket] += weight;
      bucketHueSin[bucket] += Math.sin(rad) * weight;
      bucketHueCos[bucket] += Math.cos(rad) * weight;
      bucketSatSum[bucket] += s * weight;
    }
  }

  // Map tight bounds back to full natural image coordinates with tiny 1px safety pad
  let bounds: CutoutBounds = { x: 0, y: 0, width: natW, height: natH };
  if (maxX > minX && maxY > minY) {
    const padX = Math.ceil(1 / scale);
    const padY = Math.ceil(1 / scale);
    const bx = clamp(Math.floor(minX / scale) - padX, 0, natW - 1);
    const by = clamp(Math.floor(minY / scale) - padY, 0, natH - 1);
    const bx2 = clamp(Math.ceil((maxX + 1) / scale) + padX, bx + 1, natW);
    const by2 = clamp(Math.ceil((maxY + 1) / scale) + padY, by + 1, natH);
    bounds = { x: bx, y: by, width: bx2 - bx, height: by2 - by };
  }

  // If the sneaker has enough chromatic pixels (>= 2.5% of opaque subject), build desaturated tonal editorial gradient
  const chromaticRatio = opaqueCount > 0 ? chromaticPixels / opaqueCount : 0;
  if (chromaticRatio >= 0.025) {
    let bestBucket = 0;
    let bestScore = -1;
    for (let i = 0; i < BUCKET_COUNT; i++) {
      // Smooth with immediate neighbors for hue continuity
      const prev = (i - 1 + BUCKET_COUNT) % BUCKET_COUNT;
      const next = (i + 1) % BUCKET_COUNT;
      const score = bucketWeight[i] + bucketWeight[prev] * 0.35 + bucketWeight[next] * 0.35;
      if (score > bestScore) {
        bestScore = score;
        bestBucket = i;
      }
    }

    if (bucketWeight[bestBucket] > 0) {
      const avgRad = Math.atan2(bucketHueSin[bestBucket], bucketHueCos[bestBucket]);
      const dominantHue = ((avgRad * 180) / Math.PI + 360) % 360;
      const avgSat = bucketSatSum[bestBucket] / bucketWeight[bestBucket];

      // Desaturate thoughtfully so the magazine backdrop complements without competing with the sneaker
      const centerSat = clamp(avgSat * 0.24, 9, 22);
      const midSat = clamp(avgSat * 0.29, 11, 26);
      const edgeSat = clamp(avgSat * 0.35, 14, 32);

      return {
        bounds,
        palette: {
          centerHex: hslToHex(dominantHue, centerSat, 92),
          midHex: hslToHex(dominantHue, midSat, 86),
          edgeHex: hslToHex(dominantHue, edgeSat, 77),
          swatchHex: hslToHex(dominantHue, clamp(avgSat * 0.55, 22, 52), 70),
          isDark: false,
          label: 'Auto (สีรองเท้า)',
        },
      };
    }
  }

  // Fallback for monochrome / triple-white / triple-black sneakers: crisp editorial stone/graphite balance
  const avgLum = opaqueCount > 0 ? warmLumSum / opaqueCount : 50;
  if (avgLum > 72) {
    // Very bright/white sneaker looks sharp on a slightly deeper cool-warm studio stone
    return {
      bounds,
      palette: {
        centerHex: '#E8E6E1',
        midHex: '#DCD9D2',
        edgeHex: '#C4C0B7',
        swatchHex: '#CFCBC2',
        isDark: false,
        label: 'Auto (สีรองเท้า)',
      },
    };
  }

  return { bounds, palette: DEFAULT_AUTO_PALETTE };
}

/**
 * Renders the studio composite onto a target HTML5 Canvas:
 * 1. Radial studio gradient with gentle vignette
 * 2. Realistic dual-layer horizontal contact shadow directly beneath the outsole
 * 3. Tightly centered cutout sneaker sized to ~75-80% of canvas width
 */
function renderStudioCanvas(
  canvas: HTMLCanvasElement,
  cutoutImg: HTMLImageElement,
  bounds: CutoutBounds,
  palette: StudioPalette,
  aspectRatio: StudioAspectRatio,
  scalePct: number
) {
  const width = 1200;
  const height = aspectRatio === '1:1' ? 1200 : 900;

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);

  // 1. Studio Radial Gradient Background (brighter center spotlight, deeper vignette edge)
  const bgGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.44,
    width * 0.05,
    width * 0.5,
    height * 0.52,
    Math.max(width, height) * 0.76
  );
  bgGrad.addColorStop(0, palette.centerHex);
  bgGrad.addColorStop(0.56, palette.midHex);
  bgGrad.addColorStop(1, palette.edgeHex);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle floor horizon depth gradient for studio sweep feel
  const floorGrad = ctx.createLinearGradient(0, height * 0.62, 0, height);
  floorGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  floorGrad.addColorStop(1, palette.isDark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(17, 17, 17, 0.06)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, height * 0.62, width, height * 0.38);

  // 2. Compute sneaker placement (75-80% width, safely clamped to vertical margin)
  const targetW = width * (scalePct / 100);
  const targetH = height * Math.min(scalePct / 100, aspectRatio === '1:1' ? 0.76 : 0.78);
  const fitScale = Math.min(targetW / bounds.width, targetH / bounds.height);

  const drawW = bounds.width * fitScale;
  const drawH = bounds.height * fitScale;
  const drawX = (width - drawW) / 2;
  const drawY = (height - drawH) / 2 - height * 0.025;

  // 3. Soft Horizontal Contact Shadow right beneath the outsole
  const shadowCenterX = width * 0.5;
  const shadowCenterY = drawY + drawH - Math.min(drawH * 0.02, 14);
  const outerRadiusX = drawW * 0.44;
  const innerRadiusX = drawW * 0.31;

  // Outer ambient soft floor shadow
  ctx.save();
  ctx.translate(shadowCenterX, shadowCenterY + 6);
  ctx.scale(1, 0.13);
  const outerShadow = ctx.createRadialGradient(0, 0, outerRadiusX * 0.08, 0, 0, outerRadiusX);
  outerShadow.addColorStop(
    0,
    palette.isDark ? 'rgba(0, 0, 0, 0.58)' : 'rgba(15, 15, 18, 0.24)'
  );
  outerShadow.addColorStop(
    0.55,
    palette.isDark ? 'rgba(0, 0, 0, 0.24)' : 'rgba(15, 15, 18, 0.09)'
  );
  outerShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = outerShadow;
  ctx.beginPath();
  ctx.arc(0, 0, outerRadiusX, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tight core contact shadow directly beneath the sole
  ctx.save();
  ctx.translate(shadowCenterX, shadowCenterY + 1);
  ctx.scale(1, 0.068);
  const coreShadow = ctx.createRadialGradient(0, 0, innerRadiusX * 0.05, 0, 0, innerRadiusX);
  coreShadow.addColorStop(
    0,
    palette.isDark ? 'rgba(0, 0, 0, 0.72)' : 'rgba(10, 10, 12, 0.34)'
  );
  coreShadow.addColorStop(
    0.6,
    palette.isDark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(10, 10, 12, 0.12)'
  );
  coreShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = coreShadow;
  ctx.beginPath();
  ctx.arc(0, 0, innerRadiusX, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. Draw the crisp centered cutout sneaker
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    cutoutImg,
    bounds.x,
    bounds.y,
    bounds.width,
    bounds.height,
    drawX,
    drawY,
    drawW,
    drawH
  );
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ภาพที่ไดคัทได้'));
    img.src = src;
  });
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob && blob.size > 0) {
          resolve(blob);
          return;
        }
        // Fallback to PNG if a browser environment cannot encode WebP
        canvas.toBlob((pngBlob) => {
          if (pngBlob && pngBlob.size > 0) resolve(pngBlob);
          else reject(new Error('ไม่สามารถสร้างไฟล์ภาพจาก Canvas ได้'));
        }, 'image/png');
      },
      'image/webp',
      quality
    );
  });
}

export default function SneakerBgStudioModal({
  isOpen,
  onClose,
  initialImageUrl = null,
  initialFile = null,
  canReplace = false,
  folder = 'articles',
  adminPassword,
  initialCredit = '',
  onComplete,
}: SneakerBgStudioModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Source image state (supports either local File or remote URL)
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string>('');
  const [sourceIsRemoteUrl, setSourceIsRemoteUrl] = useState(false);

  // Cutout result state
  const [cutoutImg, setCutoutImg] = useState<HTMLImageElement | null>(null);
  const [cutoutBounds, setCutoutBounds] = useState<CutoutBounds | null>(null);
  const [autoPalette, setAutoPalette] = useState<StudioPalette>(DEFAULT_AUTO_PALETTE);

  // Studio customization state
  const [presetId, setPresetId] = useState<StudioPresetId>('auto');
  const [customHex, setCustomHex] = useState('#D8CFC4');
  const [aspectRatio, setAspectRatio] = useState<StudioAspectRatio>('4:3');
  const [scalePct, setScalePct] = useState(78);
  const [viewMode, setViewMode] = useState<'compare' | 'after'>('compare');
  const [creditInput, setCreditInput] = useState('');

  // Async processing states
  const [isCuttingOut, setIsCuttingOut] = useState(false);
  const [cutoutProgress, setCutoutProgress] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const objectUrlsRef = useRef<string[]>([]);

  const trackObjectUrl = useCallback((url: string) => {
    objectUrlsRef.current.push(url);
    return url;
  }, []);

  const revokeAllObjectUrls = useCallback(() => {
    for (const url of objectUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    objectUrlsRef.current = [];
  }, []);

  // Open / close native <dialog> via showModal() + reset session state cleanly on open
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
      const timer = window.setTimeout(() => {
        revokeAllObjectUrls();
        setCutoutImg(null);
        setCutoutBounds(null);
        setAutoPalette(DEFAULT_AUTO_PALETTE);
        setPresetId('auto');
        setAspectRatio('4:3');
        setScalePct(78);
        setViewMode('compare');
        setErrorMsg('');
        setCutoutProgress('');
        setCreditInput(initialCredit || '');

        if (initialFile) {
          const objUrl = trackObjectUrl(URL.createObjectURL(initialFile));
          setSourceFile(initialFile);
          setSourcePreviewUrl(objUrl);
          setSourceIsRemoteUrl(false);
        } else if (initialImageUrl?.trim()) {
          setSourceFile(null);
          setSourcePreviewUrl(initialImageUrl.trim());
          setSourceIsRemoteUrl(true);
        } else {
          setSourceFile(null);
          setSourcePreviewUrl('');
          setSourceIsRemoteUrl(false);
        }
      }, 0);

      return () => window.clearTimeout(timer);
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, initialFile, initialImageUrl, initialCredit, revokeAllObjectUrls, trackObjectUrl]);

  // Sync native <dialog> close event (Esc or close button)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      revokeAllObjectUrls();
      onClose();
    };

    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('close', handleClose);
    };
  }, [onClose, revokeAllObjectUrls]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => revokeAllObjectUrls();
  }, [revokeAllObjectUrls]);

  const activePalette = useMemo<StudioPalette>(() => {
    if (presetId === 'auto') return autoPalette;
    if (presetId === 'custom') return buildPaletteFromCustomHex(customHex);
    return STATIC_PRESETS[presetId];
  }, [presetId, autoPalette, customHex]);

  // Re-render HTML5 Canvas live whenever cutout or studio settings change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !cutoutImg || !cutoutBounds) return;
    renderStudioCanvas(canvas, cutoutImg, cutoutBounds, activePalette, aspectRatio, scalePct);
  }, [cutoutImg, cutoutBounds, activePalette, aspectRatio, scalePct, viewMode]);

  const handleSelectLocalFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP หรือ AVIF)');
      return;
    }
    setErrorMsg('');
    setCutoutImg(null);
    setCutoutBounds(null);
    setAutoPalette(DEFAULT_AUTO_PALETTE);
    setPresetId('auto');
    const objUrl = trackObjectUrl(URL.createObjectURL(file));
    setSourceFile(file);
    setSourcePreviewUrl(objUrl);
    setSourceIsRemoteUrl(false);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleSelectLocalFile(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDropSource = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleSelectLocalFile(file);
    }
  };

  /**
   * Runs client-side AI background removal via dynamic import of @imgly/background-removal
   * so /cms stays fast and SSR build stays completely untouched.
   */
  const handleRunCutout = async () => {
    if (!sourceFile && !sourcePreviewUrl) {
      setErrorMsg('กรุณาเลือกรูปภาพรองเท้าต้นทางก่อนกดไดคัท');
      return;
    }

    setErrorMsg('');
    setIsCuttingOut(true);
    setCutoutProgress('กำลังเตรียมเครื่องมือไดคัท AI บนเบราว์เซอร์...');

    try {
      let inputBlob: Blob;

      if (sourceFile) {
        inputBlob = sourceFile;
      } else {
        setCutoutProgress('กำลังโหลดภาพต้นทาง...');
        try {
          const response = await fetch(sourcePreviewUrl, { mode: 'cors' });
          if (!response.ok) {
            throw new Error(`โหลดรูปไม่สำเร็จ (HTTP ${response.status})`);
          }
          inputBlob = await response.blob();
        } catch {
          throw new Error(
            'ไม่สามารถดึงรูปจากลิงก์ภายนอกโดยตรงได้ (ติดสิทธิ์ CORS ของเซิร์ฟเวอร์ต้นทาง) — กรุณากด "เลือกไฟล์จากเครื่อง" เพื่อนำเข้ารูปเข้าสตูดิโอโดยตรงครับ'
          );
        }
      }

      // Dynamic import ONLY when triggered in browser
      const { removeBackground } = await import('@imgly/background-removal');

      const resultBlob = await removeBackground(inputBlob, {
        model: 'isnet_fp16',
        output: {
          format: 'image/png',
          quality: 1,
        },
        progress: (key: string, current: number, total: number) => {
          if (total > 0) {
            const pct = clamp(Math.round((current / total) * 100), 0, 100);
            if (key.includes('fetch') || key.includes('model')) {
              setCutoutProgress(`กำลังดาวน์โหลดโมเดล AI ครั้งแรก (${pct}%)...`);
            } else {
              setCutoutProgress(`กำลังไดคัทพื้นหลัง (${pct}%)...`);
            }
          } else {
            setCutoutProgress('กำลังไดคัทพื้นหลังรองเท้า...');
          }
        },
      });

      const cutoutUrl = trackObjectUrl(URL.createObjectURL(resultBlob));
      const loadedImg = await loadImageElement(cutoutUrl);
      const { bounds, palette } = analyzeCutoutSneaker(loadedImg);

      setCutoutImg(loadedImg);
      setCutoutBounds(bounds);
      setAutoPalette(palette);
      setPresetId('auto');
      setCutoutProgress('');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'ไม่สามารถไดคัทพื้นหลังได้ กรุณาลองใหม่อีกครั้ง';
      setErrorMsg(msg);
      setCutoutProgress('');
    } finally {
      setIsCuttingOut(false);
    }
  };

  /**
   * Exports the rendered 1200x900 / 1200x1200 Canvas to .webp (quality 0.92)
   * and uploads directly to Cloudflare R2 via the existing /api/upload route.
   */
  const handleUploadToR2 = async (mode: StudioOutputMode) => {
    const canvas = canvasRef.current;
    if (!canvas || !cutoutImg) {
      setErrorMsg('กรุณากด "ไดคัทพื้นหลัง" เพื่อสร้างภาพก่อนอัปโหลดขึ้น R2');
      return;
    }

    if (!adminPassword) {
      setErrorMsg('กรุณาเข้าสู่ระบบแอดมินใหม่เพื่อยืนยันสิทธิ์ก่อนอัปโหลดขึ้น R2');
      return;
    }

    setErrorMsg('');
    setIsUploading(true);

    try {
      const blob = await canvasToWebpBlob(canvas, 0.92);
      const isWebp = blob.type === 'image/webp';
      const fileName = `sneaker-studio-${Date.now()}.${isWebp ? 'webp' : 'png'}`;
      const uploadFile = new File([blob], fileName, {
        type: isWebp ? 'image/webp' : 'image/png',
      });

      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('folder', folder);

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'x-admin-password': adminPassword,
        },
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.url) {
        throw new Error(data.error || `อัปโหลดขึ้น R2 ไม่สำเร็จ (HTTP ${res.status})`);
      }

      const normalizedCredit = formatImageCredit(creditInput);

      onComplete({
        url: String(data.url),
        mode,
        credit: normalizedCredit || undefined,
      });

      dialogRef.current?.close();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดระหว่างอัปโหลดภาพขึ้น Cloudflare R2';
      setErrorMsg(msg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleCloseButton = () => {
    if (isCuttingOut || isUploading) return;
    dialogRef.current?.close();
  };

  const canvasDimensionsLabel = aspectRatio === '1:1' ? '1200 × 1200 px' : '1200 × 900 px';
  const hasSource = Boolean(sourcePreviewUrl);
  const hasCutout = Boolean(cutoutImg && cutoutBounds);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'closerequest' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
      className="open:flex m-auto p-0 bg-transparent border-0 max-w-none max-h-none w-[min(96vw,1160px)] max-h-[94dvh] flex-col overflow-visible backdrop:bg-black/75 backdrop:backdrop-blur-xs"
    >
      <div className="bg-white border border-neutral-200 rounded-sm shadow-2xl flex flex-col max-h-[94dvh] overflow-hidden text-left font-sans text-[#111111]">
        {/* Header Bar */}
        <div className="px-4 sm:px-6 py-4 bg-zinc-950 text-white border-b border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-emerald-400">
              <Sparkles className="w-3 h-3" />
              US2TH EDITORIAL PHOTO STUDIO • 100% CLIENT-SIDE AI
            </span>
            <h1
              id={titleId}
              className="text-base sm:text-lg font-bold !text-white font-heading leading-tight mt-0.5 truncate"
            >
              แต่งพื้นหลัง / ไดคัทภาพรองเท้าสไตล์นิตยสาร
            </h1>
          </div>

          <button
            type="button"
            onClick={handleCloseButton}
            disabled={isCuttingOut || isUploading}
            aria-label="ปิดหน้าต่างสตูดิโอแต่งภาพ"
            className="w-10 h-10 rounded-sm bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 border border-zinc-700 text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Workspace */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#FBFBFA]">
          {errorMsg && (
            <div className="p-3.5 rounded-sm bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span className="break-words">{errorMsg}</span>
            </div>
          )}

          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={handleFileInputChange}
            className="hidden"
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT (7 cols): Live Preview Stage (Before / After) */}
            <div className="lg:col-span-7 space-y-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-700">
                    LIVE STUDIO PREVIEW
                  </span>
                  <span className="px-2 py-0.5 bg-neutral-200/70 text-neutral-700 text-[10px] font-mono font-semibold rounded-none">
                    {canvasDimensionsLabel} • WebP 92%
                  </span>
                </div>

                {hasCutout && (
                  <div className="inline-flex bg-white border border-neutral-200 p-0.5 rounded-sm">
                    <button
                      type="button"
                      onClick={() => setViewMode('compare')}
                      className={`px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 rounded-xs transition-colors cursor-pointer font-heading ${
                        viewMode === 'compare'
                          ? 'bg-[#111111] text-white'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      <Columns2 className="w-3.5 h-3.5" />
                      <span>เทียบ Before / After</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('after')}
                      className={`px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 rounded-xs transition-colors cursor-pointer font-heading ${
                        viewMode === 'after'
                          ? 'bg-[#111111] text-white'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>ดูภาพหลังแต่งเต็มๆ</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Empty Dropzone if no image loaded yet */}
              {!hasSource ? (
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
                  onDrop={handleDropSource}
                  className={`aspect-[4/3] w-full border-2 border-dashed rounded-sm flex flex-col items-center justify-center p-6 text-center transition-colors ${
                    dragActive
                      ? 'border-emerald-500 bg-emerald-50/70'
                      : 'border-neutral-300 bg-white hover:border-neutral-400'
                  }`}
                >
                  <div className="w-12 h-12 rounded-sm bg-[#111111] text-white flex items-center justify-center mb-3">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-neutral-900 font-heading">
                    ลากวางภาพรองเท้า Packshot ที่นี่ หรือกดเลือกไฟล์จากเครื่อง
                  </p>
                  <p className="text-xs text-neutral-500 mt-1 max-w-md">
                    รองรับไฟล์ JPG, PNG, WebP หรือ AVIF — ระบบจะไดคัทและสร้างฉากหลังนิตยสารบนเบราว์เซอร์ของคุณโดยตรง ไม่มีค่า API
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 min-h-[42px] px-5 bg-[#111111] hover:bg-neutral-800 text-white text-xs font-bold rounded-sm inline-flex items-center gap-2 transition-colors cursor-pointer font-heading"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>เลือกไฟล์รูปภาพ</span>
                  </button>
                </div>
              ) : (
                <div
                  className={`grid gap-3 ${
                    hasCutout && viewMode === 'compare'
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-1'
                  }`}
                >
                  {/* BEFORE Card (shown when not yet cut out, or in compare mode) */}
                  {(!hasCutout || viewMode === 'compare') && (
                    <div className="bg-white border border-neutral-200 rounded-none overflow-hidden flex flex-col">
                      <div className="px-3 py-1.5 bg-neutral-100 border-b border-neutral-200 flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-600">
                        <span>BEFORE • ต้นฉบับ</span>
                        {sourceFile && (
                          <span>{formatFileSize(sourceFile.size)}</span>
                        )}
                      </div>
                      <div
                        className={`relative w-full bg-neutral-50 flex items-center justify-center overflow-hidden ${
                          aspectRatio === '1:1' ? 'aspect-square' : 'aspect-[4/3]'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={sourcePreviewUrl}
                          alt="ภาพรองเท้าต้นฉบับก่อนไดคัท"
                          className="block w-full h-full object-contain p-2"
                        />

                        {isCuttingOut && (
                          <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px] flex flex-col items-center justify-center p-4 text-center text-white gap-2.5">
                            <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
                            <p className="text-xs sm:text-sm font-bold font-heading">
                              {cutoutProgress || 'กำลังไดคัทพื้นหลัง...'}
                            </p>
                            <p className="text-[11px] text-white/75 max-w-xs">
                              ประมวลผลด้วย AI บนเบราว์เซอร์โดยตรง (ครั้งแรกอาจใช้เวลา 5–15 วินาทีในการโหลดโมเดล)
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* AFTER Studio Canvas (kept mounted once cutout exists so export ref is always live) */}
                  {hasCutout && (
                    <div className="bg-white border border-neutral-900/25 rounded-none overflow-hidden flex flex-col">
                      <div className="px-3 py-1.5 bg-[#111111] text-white flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/40 inline-block"
                            style={{ backgroundColor: activePalette.swatchHex }}
                          />
                          AFTER • {activePalette.label}
                        </span>
                        <span className="text-emerald-400">STUDIO READY</span>
                      </div>
                      <div
                        className={`relative w-full bg-neutral-50 overflow-hidden ${
                          aspectRatio === '1:1' ? 'aspect-square' : 'aspect-[4/3]'
                        }`}
                      >
                        <canvas
                          ref={canvasRef}
                          aria-label="ตัวอย่างภาพรองเท้าหลังไดคัทและเปลี่ยนพื้นหลังสตูดิโอ"
                          className="block w-full h-full object-contain"
                        />
                      </div>
                      {formatImageCredit(creditInput) && (
                        <div className="px-3 py-1.5 bg-white border-t border-neutral-100">
                          <p className="text-[11px] text-neutral-400 tracking-wide font-sans">
                            {formatImageCredit(creditInput)}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Quick source actions */}
              {hasSource && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isCuttingOut || isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[38px] px-3 bg-white hover:bg-neutral-100 disabled:opacity-40 border border-neutral-300 text-neutral-700 text-xs font-bold rounded-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>เปลี่ยนไฟล์ภาพต้นทาง</span>
                  </button>

                  {sourceIsRemoteUrl && !hasCutout && (
                    <span className="text-[11px] text-neutral-500">
                      ใช้ภาพจากแกลเลอรีที่เลือกไว้
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* RIGHT (5 cols): Step-by-Step Studio Controls */}
            <div className="lg:col-span-5 space-y-4 min-w-0">
              {/* Step 1: Run AI Cutout */}
              <div className="bg-white border border-neutral-200 rounded-sm p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-neutral-900 font-heading flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-none bg-[#111111] text-white text-[10px] font-mono font-bold inline-flex items-center justify-center">
                      1
                    </span>
                    <span>ไดคัทฉากหลังอัตโนมัติ (ฟรีบนเบราว์เซอร์)</span>
                  </span>
                  {hasCutout && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <CheckCircle className="w-3.5 h-3.5" />
                      ไดคัทแล้ว
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!hasSource || isCuttingOut || isUploading}
                  onClick={() => void handleRunCutout()}
                  autoFocus
                  className="w-full min-h-[46px] px-4 rounded-sm bg-[#111111] hover:bg-emerald-700 disabled:bg-neutral-300 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading"
                >
                  {isCuttingOut ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{cutoutProgress || 'กำลังไดคัท...'}</span>
                    </>
                  ) : hasCutout ? (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      <span>ไดคัทใหม่อีกครั้ง</span>
                    </>
                  ) : (
                    <>
                      <Scissors className="w-4 h-4" />
                      <span>ไดคัทพื้นหลัง + ดูดสีรองเท้าอัตโนมัติ</span>
                    </>
                  )}
                </button>
              </div>

              {/* Step 2: Background Tone & Framing Controls */}
              <div
                className={`bg-white border border-neutral-200 rounded-sm p-4 space-y-4 transition-opacity ${
                  hasCutout ? 'opacity-100' : 'opacity-55'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-neutral-900 font-heading flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-none bg-[#111111] text-white text-[10px] font-mono font-bold inline-flex items-center justify-center">
                      2
                    </span>
                    <span>เลือกโทนพื้นหลังสตูดิโอและสัดส่วน</span>
                  </span>
                  <Palette className="w-4 h-4 text-neutral-400" />
                </div>

                {/* Preset Tone Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      {
                        id: 'auto' as const,
                        label: 'Auto (สีรองเท้า)',
                        swatch: autoPalette.swatchHex,
                        grad: `radial-gradient(circle, ${autoPalette.centerHex}, ${autoPalette.edgeHex})`,
                      },
                      {
                        id: 'warm-gray' as const,
                        label: 'Soft Warm Gray',
                        swatch: STATIC_PRESETS['warm-gray'].swatchHex,
                        grad: `radial-gradient(circle, ${STATIC_PRESETS['warm-gray'].centerHex}, ${STATIC_PRESETS['warm-gray'].edgeHex})`,
                      },
                      {
                        id: 'cool-gray' as const,
                        label: 'Cool Studio Gray',
                        swatch: STATIC_PRESETS['cool-gray'].swatchHex,
                        grad: `radial-gradient(circle, ${STATIC_PRESETS['cool-gray'].centerHex}, ${STATIC_PRESETS['cool-gray'].edgeHex})`,
                      },
                      {
                        id: 'dark-editorial' as const,
                        label: 'Dark Editorial',
                        swatch: STATIC_PRESETS['dark-editorial'].swatchHex,
                        grad: `radial-gradient(circle, ${STATIC_PRESETS['dark-editorial'].centerHex}, ${STATIC_PRESETS['dark-editorial'].edgeHex})`,
                      },
                    ]
                  ).map((preset) => {
                    const isActive = presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={!hasCutout}
                        onClick={() => setPresetId(preset.id)}
                        className={`min-h-[42px] px-2.5 py-2 rounded-sm border text-left flex items-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                          isActive
                            ? 'border-[#111111] bg-neutral-900 text-white'
                            : 'border-neutral-200 bg-neutral-50 hover:border-neutral-400 text-neutral-800'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-none border border-black/15 shrink-0"
                          style={{ background: preset.grad }}
                        />
                        <span className="text-[11px] font-bold font-heading leading-tight truncate">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Color Picker */}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-neutral-100">
                  <label className="text-xs font-bold text-neutral-700 font-heading flex items-center gap-2 cursor-pointer">
                    <input
                      type="color"
                      disabled={!hasCutout}
                      value={customHex}
                      onChange={(e) => {
                        setCustomHex(e.target.value);
                        setPresetId('custom');
                      }}
                      className="w-8 h-8 rounded-none border border-neutral-300 cursor-pointer bg-white p-0.5 disabled:cursor-not-allowed"
                    />
                    <span>เลือกสีพื้นหลังเอง (Color Picker)</span>
                  </label>
                  <span className="text-[11px] font-mono uppercase text-neutral-500">
                    {presetId === 'custom' ? customHex : activePalette.midHex}
                  </span>
                </div>

                {/* Canvas Aspect Ratio + Sneaker Scale */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-neutral-100">
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold text-neutral-600 uppercase tracking-wider font-heading">
                      ขนาดเฟรม Canvas
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={!hasCutout}
                        onClick={() => setAspectRatio('4:3')}
                        className={`min-h-[36px] px-2 rounded-sm border text-[11px] font-mono font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                          aspectRatio === '4:3'
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                        }`}
                      >
                        <RectangleHorizontal className="w-3.5 h-3.5" />
                        <span>4:3</span>
                      </button>
                      <button
                        type="button"
                        disabled={!hasCutout}
                        onClick={() => setAspectRatio('1:1')}
                        className={`min-h-[36px] px-2 rounded-sm border text-[11px] font-mono font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                          aspectRatio === '1:1'
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                        }`}
                      >
                        <Square className="w-3.5 h-3.5" />
                        <span>1:1</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-neutral-600 uppercase tracking-wider font-heading">
                        ขนาดรองเท้าในเฟรม
                      </span>
                      <span className="font-mono font-bold text-neutral-800">{scalePct}%</span>
                    </div>
                    <input
                      type="range"
                      min={68}
                      max={86}
                      step={1}
                      disabled={!hasCutout}
                      value={scalePct}
                      onChange={(e) => setScalePct(Number(e.target.value))}
                      className="w-full accent-[#059669] cursor-pointer disabled:cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>

              {/* Step 3: Magazine Credit (Plain text, NO watermark) + Upload to R2 */}
              <div className="bg-white border border-neutral-200 rounded-sm p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-neutral-900 font-heading flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-none bg-[#111111] text-white text-[10px] font-mono font-bold inline-flex items-center justify-center">
                      3
                    </span>
                    <span>เครดิตภาพ (ไม่บังคับ) &amp; อัปโหลดขึ้น R2</span>
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <label className="text-[11px] font-semibold text-neutral-600">
                      เครดิตภาพมาตรฐานใหม่ (ไม่มีลายน้ำบนภาพ)
                    </label>
                    <div className="flex items-center gap-1">
                      {(['Image: Brand', 'Photo: @', 'Image: Via Social Media'] as const).map(
                        (preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setCreditInput(preset)}
                            className="px-1.5 py-0.5 rounded-xs bg-neutral-100 hover:bg-[#111111] text-neutral-600 hover:text-white text-[10px] font-mono font-semibold transition-colors cursor-pointer"
                          >
                            {preset}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    placeholder="เช่น Image: Nike, Photo: @username (เว้นว่างได้)"
                    value={creditInput}
                    onChange={(e) => setCreditInput(e.target.value)}
                    className="w-full min-h-[40px] bg-neutral-50 border border-neutral-200 focus:bg-white focus:border-[#111111] rounded-sm px-3 text-xs text-neutral-800 outline-none placeholder:text-neutral-400 font-medium"
                  />
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  {canReplace ? (
                    <>
                      <button
                        type="button"
                        disabled={!hasCutout || isUploading || isCuttingOut}
                        onClick={() => void handleUploadToR2('replace')}
                        className="w-full min-h-[46px] px-4 rounded-sm bg-[#059669] hover:bg-[#047857] disabled:bg-neutral-300 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shadow-xs"
                      >
                        {isUploading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>กำลังสร้าง WebP และอัปโหลดขึ้น R2...</span>
                          </>
                        ) : (
                          <>
                            <Replace className="w-4 h-4" />
                            <span>ใช้ภาพนี้และอัปโหลดขึ้น R2 (แทนที่รูปเดิม)</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={!hasCutout || isUploading || isCuttingOut}
                        onClick={() => void handleUploadToR2('add')}
                        className="w-full min-h-[42px] px-4 rounded-sm bg-white hover:bg-neutral-900 disabled:opacity-40 text-neutral-800 hover:text-white border border-neutral-300 hover:border-neutral-900 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading"
                      >
                        <ImagePlus className="w-4 h-4" />
                        <span>อัปโหลดขึ้น R2 เป็นรูปใหม่เพิ่มในโพสต์</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={!hasCutout || isUploading || isCuttingOut}
                      onClick={() => void handleUploadToR2('add')}
                      className="w-full min-h-[46px] px-4 rounded-sm bg-[#059669] hover:bg-[#047857] disabled:bg-neutral-300 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shadow-xs"
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>กำลังสร้าง WebP และอัปโหลดขึ้น R2...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-4 h-4" />
                          <span>ใช้ภาพนี้และอัปโหลดขึ้น R2</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
