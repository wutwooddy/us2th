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
  Download,
  LayoutGrid,
  LayoutPanelLeft,
  Image as ImageIcon,
  Trash2,
  Wand2,
} from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import SeamlessSplitPanel from '@/components/cms/SeamlessSplitPanel';
import EditorialLayerControls from '@/components/cms/EditorialLayerControls';
import {
  createDefaultEditorialLayers,
  drawBackTextLayer,
  drawFilmGrainFinish,
  drawSlotVignetteFinish,
  drawStoryBackgroundLayer,
  type EditorialLayerState,
} from '@/lib/editorialStudioLayers';
import { formatImageCredit } from '@/lib/articleUtils';
import { formatFileSize } from '@/lib/imageCompressor';

export type StudioOutputMode = 'replace' | 'add';
export type StudioAspectRatio = '4:3' | '1:1';
export type StudioLayoutId = 'single' | 'split-2' | 'editorial-3' | 'grid-4';
export type StudioGapPx = 0 | 8 | 16 | 24;
export type StudioPresetId =
  | 'auto'
  | 'warm-gray'
  | 'cool-gray'
  | 'dark-editorial'
  | 'pure-white'
  | 'custom';
export type SlotRenderMode = 'original' | 'cutout';
export type SlotFitMode = 'cover' | 'contain';
export type StudioWorkspaceTab = 'studio' | 'split';

export interface SneakerBgStudioResult {
  url: string;
  /** Multiple uploaded URLs when exporting Seamless Split pieces to R2 gallery */
  urls?: string[];
  mode: StudioOutputMode;
  credit?: string;
}

interface SneakerBgStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialImageUrl?: string | null;
  initialFile?: File | null;
  /** All images already uploaded in this post so any slot can pick them in 1 click */
  galleryImages?: string[];
  canReplace?: boolean;
  folder?: 'articles' | 'deals' | 'inline' | 'reviews' | 'deliveries' | 'popups';
  adminPassword: string;
  initialCredit?: string;
  onComplete: (result: SneakerBgStudioResult) => void;
}

interface StudioPalette {
  centerHex: string;
  midHex: string;
  edgeHex: string;
  borderHex: string;
  swatchHex: string;
  isDark: boolean;
  isPureWhite?: boolean;
  label: string;
}

interface CutoutBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface SlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

interface StudioSlotState {
  sourceFile: File | null;
  sourceBlob: Blob | null;
  sourceUrl: string;
  sourceImg: HTMLImageElement | null;
  isLoadingSource: boolean;
  sourceError: string;
  mode: SlotRenderMode;
  fitMode: SlotFitMode;
  scalePct: number;
  cutoutImg: HTMLImageElement | null;
  cutoutBounds: CutoutBounds | null;
  extractedPalette: StudioPalette | null;
  isCuttingOut: boolean;
  cutoutProgress: string;
}

const DEFAULT_AUTO_PALETTE: StudioPalette = {
  centerHex: '#EFECE6',
  midHex: '#E5E1D9',
  edgeHex: '#D1CCC2',
  borderHex: '#E6E2DA',
  swatchHex: '#D8D2C7',
  isDark: false,
  label: 'Auto (สีรองเท้า)',
};

const STATIC_PRESETS: Record<Exclude<StudioPresetId, 'auto' | 'custom'>, StudioPalette> = {
  'warm-gray': {
    centerHex: '#F3F1EC',
    midHex: '#E7E4DC',
    edgeHex: '#D4CFC5',
    borderHex: '#EAE7E0',
    swatchHex: '#DDD8CE',
    isDark: false,
    label: 'Soft Warm Gray',
  },
  'cool-gray': {
    centerHex: '#F1F4F7',
    midHex: '#E2E7EE',
    edgeHex: '#CCD4DE',
    borderHex: '#E4E9EF',
    swatchHex: '#D3DCE6',
    isDark: false,
    label: 'Cool Studio Gray',
  },
  'dark-editorial': {
    centerHex: '#2F3238',
    midHex: '#1E2025',
    edgeHex: '#0F1013',
    borderHex: '#141519',
    swatchHex: '#1D1F24',
    isDark: true,
    label: 'Dark Editorial',
  },
  'pure-white': {
    centerHex: '#FFFFFF',
    midHex: '#FAFAFA',
    edgeHex: '#F1F1EE',
    borderHex: '#FFFFFF',
    swatchHex: '#FFFFFF',
    isDark: false,
    isPureWhite: true,
    label: 'Pure White',
  },
};

const LAYOUT_OPTIONS: Array<{
  id: StudioLayoutId;
  label: string;
  shortLabel: string;
  slots: number;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'single', label: 'Single (รูปเดี่ยว)', shortLabel: 'Single', slots: 1, icon: Square },
  { id: 'split-2', label: 'Split 2 (ซ้าย-ขวา)', shortLabel: 'Split 2', slots: 2, icon: Columns2 },
  {
    id: 'editorial-3',
    label: 'Editorial 3 (ซ้าย 1 + ขวา 2)',
    shortLabel: 'Editorial 3',
    slots: 3,
    icon: LayoutPanelLeft,
  },
  { id: 'grid-4', label: 'Grid 4 (2×2)', shortLabel: 'Grid 4', slots: 4, icon: LayoutGrid },
];

const GAP_OPTIONS: StudioGapPx[] = [0, 8, 16, 24];

function createEmptySlot(): StudioSlotState {
  return {
    sourceFile: null,
    sourceBlob: null,
    sourceUrl: '',
    sourceImg: null,
    isLoadingSource: false,
    sourceError: '',
    mode: 'original',
    fitMode: 'cover',
    scalePct: 78,
    cutoutImg: null,
    cutoutBounds: null,
    extractedPalette: null,
    isCuttingOut: false,
    cutoutProgress: '',
  };
}

function createInitialSlots(): StudioSlotState[] {
  return [createEmptySlot(), createEmptySlot(), createEmptySlot(), createEmptySlot()];
}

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

function buildPaletteFromCustomHex(hex: string): StudioPalette {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const isDark = l < 36;

  if (isDark) {
    return {
      centerHex: hslToHex(h, clamp(s * 0.85, 4, 55), clamp(l + 10, 14, 42)),
      midHex: hslToHex(h, clamp(s * 0.9, 4, 55), clamp(l, 10, 34)),
      edgeHex: hslToHex(h, clamp(s * 0.95, 4, 60), clamp(l - 10, 5, 24)),
      borderHex: hex,
      swatchHex: hex,
      isDark: true,
      label: 'สีที่เลือกเอง',
    };
  }

  return {
    centerHex: hslToHex(h, clamp(s * 0.72, 4, 62), clamp(l + 7, 50, 96)),
    midHex: hslToHex(h, clamp(s * 0.82, 4, 66), clamp(l, 42, 90)),
    edgeHex: hslToHex(h, clamp(s * 0.9, 6, 72), clamp(l - 10, 30, 80)),
    borderHex: hex,
    swatchHex: hex,
    isDark: false,
    label: 'สีที่เลือกเอง',
  };
}

/**
 * Computes exact pixel rectangles for every slot in the chosen layout & gap.
 */
function getLayoutRects(
  layout: StudioLayoutId,
  canvasW: number,
  canvasH: number,
  gap: StudioGapPx
): SlotRect[] {
  if (layout === 'single') {
    const pad = gap;
    return [
      {
        x: pad,
        y: pad,
        w: canvasW - pad * 2,
        h: canvasH - pad * 2,
        label: 'ช่องที่ 1',
      },
    ];
  }

  const pad = gap;

  if (layout === 'split-2') {
    const availW = canvasW - pad * 3;
    const availH = canvasH - pad * 2;
    const colW = availW / 2;
    return [
      { x: pad, y: pad, w: colW, h: availH, label: 'ซ้าย' },
      { x: pad * 2 + colW, y: pad, w: colW, h: availH, label: 'ขวา' },
    ];
  }

  if (layout === 'editorial-3') {
    const availW = canvasW - pad * 3;
    const availH = canvasH - pad * 2;
    const leftW = Math.round(availW * 0.58);
    const rightW = availW - leftW;
    const rightH = (availH - pad) / 2;
    return [
      { x: pad, y: pad, w: leftW, h: availH, label: 'ซ้าย (ใหญ่)' },
      { x: pad * 2 + leftW, y: pad, w: rightW, h: rightH, label: 'ขวาบน' },
      { x: pad * 2 + leftW, y: pad * 2 + rightH, w: rightW, h: rightH, label: 'ขวาล่าง' },
    ];
  }

  // grid-4 (2x2)
  const colW = (canvasW - pad * 3) / 2;
  const rowH = (canvasH - pad * 3) / 2;
  return [
    { x: pad, y: pad, w: colW, h: rowH, label: 'บนซ้าย' },
    { x: pad * 2 + colW, y: pad, w: colW, h: rowH, label: 'บนขวา' },
    { x: pad, y: pad * 2 + rowH, w: colW, h: rowH, label: 'ล่างซ้าย' },
    { x: pad * 2 + colW, y: pad * 2 + rowH, w: colW, h: rowH, label: 'ล่างขวา' },
  ];
}

/**
 * Extracts tight alpha bounding box and desaturated magazine accent palette from a cutout sneaker.
 */
function analyzeCutoutSneaker(img: HTMLImageElement): {
  bounds: CutoutBounds;
  palette: StudioPalette;
} {
  const natW = img.naturalWidth || img.width || 1;
  const natH = img.naturalHeight || img.height || 1;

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

  const BUCKET_COUNT = 24;
  const bucketWeight = new Float64Array(BUCKET_COUNT);
  const bucketHueSin = new Float64Array(BUCKET_COUNT);
  const bucketHueCos = new Float64Array(BUCKET_COUNT);
  const bucketSatSum = new Float64Array(BUCKET_COUNT);
  let chromaticPixels = 0;
  let lumSum = 0;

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
      lumSum += l;

      if (l < 14 || l > 88 || s < 12) continue;

      chromaticPixels += 1;
      const bucket =
        Math.floor((((h % 360) + 360) % 360) / (360 / BUCKET_COUNT)) % BUCKET_COUNT;
      const midToneFactor = 1 - Math.abs(l - 50) / 55;
      const weight = (s / 100) * Math.max(0.25, midToneFactor);
      const rad = (h * Math.PI) / 180;

      bucketWeight[bucket] += weight;
      bucketHueSin[bucket] += Math.sin(rad) * weight;
      bucketHueCos[bucket] += Math.cos(rad) * weight;
      bucketSatSum[bucket] += s * weight;
    }
  }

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

  const chromaticRatio = opaqueCount > 0 ? chromaticPixels / opaqueCount : 0;
  if (chromaticRatio >= 0.025) {
    let bestBucket = 0;
    let bestScore = -1;
    for (let i = 0; i < BUCKET_COUNT; i++) {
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

      const centerSat = clamp(avgSat * 0.24, 9, 22);
      const midSat = clamp(avgSat * 0.29, 11, 26);
      const edgeSat = clamp(avgSat * 0.35, 14, 32);

      const midHex = hslToHex(dominantHue, midSat, 86);
      return {
        bounds,
        palette: {
          centerHex: hslToHex(dominantHue, centerSat, 92),
          midHex,
          edgeHex: hslToHex(dominantHue, edgeSat, 77),
          borderHex: hslToHex(dominantHue, clamp(avgSat * 0.2, 7, 18), 89),
          swatchHex: hslToHex(dominantHue, clamp(avgSat * 0.55, 22, 52), 70),
          isDark: false,
          label: 'Auto (สีรองเท้า)',
        },
      };
    }
  }

  const avgLum = opaqueCount > 0 ? lumSum / opaqueCount : 50;
  if (avgLum > 72) {
    return {
      bounds,
      palette: {
        centerHex: '#E8E6E1',
        midHex: '#DCD9D2',
        edgeHex: '#C4C0B7',
        borderHex: '#DFDCD5',
        swatchHex: '#CFCBC2',
        isDark: false,
        label: 'Auto (สีรองเท้า)',
      },
    };
  }

  return { bounds, palette: DEFAULT_AUTO_PALETTE };
}

/**
 * Draws the Radial Studio Gradient (or flat studio tone when Vignette is turned off) inside any rect.
 */
function drawStudioBackdropRect(
  ctx: CanvasRenderingContext2D,
  rect: SlotRect,
  palette: StudioPalette,
  vignetteEnabled = true
) {
  const { x, y, w, h } = rect;
  if (!vignetteEnabled) {
    ctx.fillStyle = palette.isPureWhite ? '#FFFFFF' : palette.midHex;
    ctx.fillRect(x, y, w, h);
    return;
  }

  const bgGrad = ctx.createRadialGradient(
    x + w * 0.5,
    y + h * 0.44,
    w * 0.05,
    x + w * 0.5,
    y + h * 0.52,
    Math.max(w, h) * 0.78
  );
  bgGrad.addColorStop(0, palette.centerHex);
  bgGrad.addColorStop(0.58, palette.midHex);
  bgGrad.addColorStop(1, palette.edgeHex);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(x, y, w, h);

  if (!palette.isPureWhite) {
    const floorGrad = ctx.createLinearGradient(x, y + h * 0.62, x, y + h);
    floorGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    floorGrad.addColorStop(
      1,
      palette.isDark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(17, 17, 17, 0.06)'
    );
    ctx.fillStyle = floorGrad;
    ctx.fillRect(x, y + h * 0.62, w, h * 0.38);
  }
}

/**
 * Draws a cutout sneaker centered inside a slot rectangle with full Editorial Layer Stack:
 * 1. Radial Studio Backdrop
 * 2. Story Background Overlay (Zoom / Pan / Opacity / Blur / Grayscale / Blend / Color Tint)
 * 3. Giant Magazine Headline Text BEHIND the sneaker
 * 4. Dual-layer Contact Shadow beneath outsole
 * 5. Crisp Cutout Sneaker Foreground
 * 6. Subtle Slot Vignette when Story Background is active
 */
function drawCutoutInRect(
  ctx: CanvasRenderingContext2D,
  rect: SlotRect,
  cutoutImg: HTMLImageElement,
  bounds: CutoutBounds,
  palette: StudioPalette,
  scalePct: number,
  layers: EditorialLayerState
) {
  // Layer 1: Base Studio Radial Gradient
  drawStudioBackdropRect(ctx, rect, palette, layers.finish.vignetteEnabled);

  // Layer 2: Story Background Overlay (behind Back Text & Sneaker)
  drawStoryBackgroundLayer(ctx, rect, layers.story, palette);

  // Layer 3: Giant Magazine Headline Text (between Story BG and Cutout Sneaker)
  drawBackTextLayer(ctx, rect, layers.backText, palette);

  const { x, y, w, h } = rect;
  const targetW = w * (scalePct / 100);
  const targetH = h * Math.min(scalePct / 100, 0.78);
  const fitScale = Math.min(targetW / bounds.width, targetH / bounds.height);

  const drawW = bounds.width * fitScale;
  const drawH = bounds.height * fitScale;
  const drawX = x + (w - drawW) / 2;
  const drawY = y + (h - drawH) / 2 - h * 0.025;

  // Layer 4: Realistic dual-layer horizontal Contact Shadow directly beneath outsole
  if (layers.finish.contactShadowEnabled) {
    const shadowCenterX = x + w * 0.5;
    const shadowCenterY = drawY + drawH - Math.min(drawH * 0.02, 12);
    const outerRadiusX = drawW * 0.44;
    const innerRadiusX = drawW * 0.31;

    // Outer ambient floor bounce shadow
    ctx.save();
    ctx.translate(shadowCenterX, shadowCenterY + 5);
    ctx.scale(1, 0.13);
    const outerShadow = ctx.createRadialGradient(
      0,
      0,
      outerRadiusX * 0.08,
      0,
      0,
      Math.max(1, outerRadiusX)
    );
    outerShadow.addColorStop(
      0,
      palette.isDark ? 'rgba(0, 0, 0, 0.58)' : 'rgba(15, 15, 18, 0.22)'
    );
    outerShadow.addColorStop(
      0.55,
      palette.isDark ? 'rgba(0, 0, 0, 0.24)' : 'rgba(15, 15, 18, 0.08)'
    );
    outerShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = outerShadow;
    ctx.beginPath();
    ctx.arc(0, 0, outerRadiusX, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Tight core contact shadow directly beneath sole
    ctx.save();
    ctx.translate(shadowCenterX, shadowCenterY + 1);
    ctx.scale(1, 0.068);
    const coreShadow = ctx.createRadialGradient(
      0,
      0,
      innerRadiusX * 0.05,
      0,
      0,
      Math.max(1, innerRadiusX)
    );
    coreShadow.addColorStop(
      0,
      palette.isDark ? 'rgba(0, 0, 0, 0.72)' : 'rgba(10, 10, 12, 0.32)'
    );
    coreShadow.addColorStop(
      0.6,
      palette.isDark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(10, 10, 12, 0.11)'
    );
    coreShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coreShadow;
    ctx.beginPath();
    ctx.arc(0, 0, innerRadiusX, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Layer 5: Crisp Cutout Sneaker Foreground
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

  // Layer 6: Subtle finishing Vignette when Story Background Overlay is present
  if (layers.finish.vignetteEnabled && layers.story.imageElement && layers.story.opacity > 0) {
    drawSlotVignetteFinish(ctx, rect, palette);
  }
}

/**
 * Draws an un-cutout original image into a slot rectangle using crisp center-crop cover or contain.
 */
function drawOriginalInRect(
  ctx: CanvasRenderingContext2D,
  rect: SlotRect,
  img: HTMLImageElement,
  fitMode: SlotFitMode,
  palette: StudioPalette
) {
  const natW = img.naturalWidth || img.width || 1;
  const natH = img.naturalHeight || img.height || 1;
  const { x, y, w, h } = rect;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (fitMode === 'contain') {
    drawStudioBackdropRect(ctx, rect, palette);
    const scale = Math.min((w * 0.94) / natW, (h * 0.94) / natH);
    const drawW = natW * scale;
    const drawH = natH * scale;
    const drawX = x + (w - drawW) / 2;
    const drawY = y + (h - drawH) / 2;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    return;
  }

  // Cover (editorial edge-to-edge center crop)
  const scale = Math.max(w / natW, h / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;
  const drawX = x + (w - drawW) / 2;
  const drawY = y + (h - drawH) / 2;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
}

/**
 * Renders the complete multi-slot studio canvas (1200x900 or 1200x1200).
 * Empty slots render cleanly as studio paper tones (with optional preview guide text).
 */
function renderCompositeCanvas(
  canvas: HTMLCanvasElement,
  layout: StudioLayoutId,
  aspectRatio: StudioAspectRatio,
  gap: StudioGapPx,
  slots: StudioSlotState[],
  palette: StudioPalette,
  layers: EditorialLayerState,
  showEmptyGuides: boolean
) {
  const width = 1200;
  const height = aspectRatio === '1:1' ? 1200 : 900;

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Fill entire canvas with cohesive border / mat tone
  ctx.fillStyle = palette.borderHex;
  ctx.fillRect(0, 0, width, height);

  const rects = getLayoutRects(layout, width, height, gap);

  rects.forEach((rect, idx) => {
    const slot = slots[idx];
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();

    if (slot && slot.mode === 'cutout' && slot.cutoutImg && slot.cutoutBounds) {
      drawCutoutInRect(
        ctx,
        rect,
        slot.cutoutImg,
        slot.cutoutBounds,
        palette,
        slot.scalePct,
        layers
      );
    } else if (slot && slot.sourceImg) {
      drawOriginalInRect(ctx, rect, slot.sourceImg, slot.fitMode, palette);
    } else {
      // Empty slot studio backdrop
      drawStudioBackdropRect(ctx, rect, palette, layers.finish.vignetteEnabled);
      if (showEmptyGuides) {
        ctx.strokeStyle = palette.isDark
          ? 'rgba(255, 255, 255, 0.16)'
          : 'rgba(17, 17, 17, 0.14)';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 10]);
        ctx.strokeRect(rect.x + 18, rect.y + 18, rect.w - 36, rect.h - 36);
        ctx.setLineDash([]);

        ctx.fillStyle = palette.isDark
          ? 'rgba(255, 255, 255, 0.65)'
          : 'rgba(17, 17, 17, 0.45)';
        ctx.font = '700 26px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`ช่องที่ ${idx + 1} (${rect.label})`, rect.x + rect.w / 2, rect.y + rect.h / 2 - 14);
        ctx.font = '500 18px system-ui, -apple-system, sans-serif';
        ctx.fillText('คลิกเพื่อเลือกรูปหรืออัปโหลด', rect.x + rect.w / 2, rect.y + rect.h / 2 + 20);
      }
    }

    ctx.restore();
  });

  // Final Magazine Finish: Organic monochrome Film Grain unifying all layers
  if (layers.finish.filmGrainEnabled && layers.finish.filmGrainAmount > 0) {
    drawFilmGrainFinish(ctx, width, height, layers.finish.filmGrainAmount);
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // Always request anonymous CORS for network/proxy URLs; local blob:/data: URLs load directly
    if (!src.startsWith('blob:') && !src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ภาพนี้ได้'));
    img.src = src;
  });
}

function buildStudioFetchUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  // Local uploaded files (blob:/data:) or already same-origin paths skip the proxy
  if (
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return `/api/cms/image-proxy?url=${encodeURIComponent(trimmed)}`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: 'image/webp' | 'image/png',
  quality = 0.92
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob && blob.size > 0) {
          resolve(blob);
          return;
        }
        if (mime === 'image/webp') {
          canvas.toBlob((pngBlob) => {
            if (pngBlob && pngBlob.size > 0) resolve(pngBlob);
            else reject(new Error('ไม่สามารถสร้างไฟล์ภาพจาก Canvas ได้'));
          }, 'image/png');
        } else {
          reject(new Error('ไม่สามารถสร้างไฟล์ภาพ PNG จาก Canvas ได้'));
        }
      },
      mime,
      mime === 'image/webp' ? quality : undefined
    );
  });
}

export default function SneakerBgStudioModal({
  isOpen,
  onClose,
  initialImageUrl = null,
  initialFile = null,
  galleryImages = [],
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

  // Global canvas studio settings
  const [workspaceTab, setWorkspaceTab] = useState<StudioWorkspaceTab>('studio');
  const [splitBusy, setSplitBusy] = useState(false);
  const [layout, setLayout] = useState<StudioLayoutId>('single');
  const [aspectRatio, setAspectRatio] = useState<StudioAspectRatio>('4:3');
  const [gap, setGap] = useState<StudioGapPx>(8);
  const [presetId, setPresetId] = useState<StudioPresetId>('auto');
  const [customHex, setCustomHex] = useState('#D8CFC4');
  const [activeSlotIdx, setActiveSlotIdx] = useState(0);
  const [singleCompareMode, setSingleCompareMode] = useState(false);
  const [creditInput, setCreditInput] = useState('');

  // Per-slot independent state (4 slots preserved across layout switches)
  const [slots, setSlots] = useState<StudioSlotState[]>(createInitialSlots);

  // Editorial Layer Studio (Story Background Overlay, Back Text, Magazine Finish)
  const [editorialLayers, setEditorialLayers] = useState<EditorialLayerState>(
    createDefaultEditorialLayers
  );
  const storyLoadSeqRef = useRef(0);

  // Async export & drag state
  const [isUploading, setIsUploading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const objectUrlsRef = useRef<string[]>([]);
  const loadTokenRef = useRef<number[]>([0, 0, 0, 0]);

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

  const availableGallery = useMemo(() => {
    const merged: string[] = [];
    for (const u of galleryImages || []) {
      const trimmed = (u || '').trim();
      if (trimmed && !merged.includes(trimmed)) merged.push(trimmed);
    }
    if (initialImageUrl?.trim() && !merged.includes(initialImageUrl.trim())) {
      merged.unshift(initialImageUrl.trim());
    }
    return merged;
  }, [galleryImages, initialImageUrl]);

  const activeLayoutMeta = useMemo(
    () => LAYOUT_OPTIONS.find((opt) => opt.id === layout) || LAYOUT_OPTIONS[0],
    [layout]
  );
  const visibleSlotCount = activeLayoutMeta.slots;
  const clampedActiveSlotIdx = Math.min(activeSlotIdx, visibleSlotCount - 1);
  const currentSlot = slots[clampedActiveSlotIdx] || slots[0];

  const updateSlot = useCallback(
    (idx: number, updater: (prev: StudioSlotState) => StudioSlotState) => {
      setSlots((prev) => prev.map((item, i) => (i === idx ? updater(item) : item)));
    },
    []
  );

  /**
   * Loads a local File into a specific slot cleanly as an untainted HTMLImageElement.
   */
  const loadLocalFileIntoSlot = useCallback(
    async (slotIdx: number, file: File) => {
      if (!file.type.startsWith('image/')) {
        updateSlot(slotIdx, (prev) => ({
          ...prev,
          sourceError: 'กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP หรือ AVIF)',
        }));
        return;
      }

      const token = (loadTokenRef.current[slotIdx] || 0) + 1;
      loadTokenRef.current[slotIdx] = token;

      const objUrl = trackObjectUrl(URL.createObjectURL(file));
      updateSlot(slotIdx, () => ({
        ...createEmptySlot(),
        sourceFile: file,
        sourceBlob: file,
        sourceUrl: objUrl,
        isLoadingSource: true,
      }));

      try {
        const img = await loadImageElement(objUrl);
        if (loadTokenRef.current[slotIdx] !== token) return;
        updateSlot(slotIdx, (prev) => ({
          ...prev,
          sourceImg: img,
          isLoadingSource: false,
          sourceError: '',
        }));
      } catch (err) {
        if (loadTokenRef.current[slotIdx] !== token) return;
        updateSlot(slotIdx, (prev) => ({
          ...prev,
          isLoadingSource: false,
          sourceError: err instanceof Error ? err.message : 'ไม่สามารถโหลดรูปภาพได้',
        }));
      }
    },
    [trackObjectUrl, updateSlot]
  );

  /**
   * Loads a gallery or local URL into a slot via our same-origin /api/cms/image-proxy
   * (for R2 / Supabase URLs) or directly for local blob:/data: URLs so Canvas & AI cutout
   * work seamlessly without cross-origin CORS tainting.
   */
  const loadRemoteUrlIntoSlot = useCallback(
    async (slotIdx: number, url: string) => {
      const trimmed = url.trim();
      if (!trimmed) return;

      const token = (loadTokenRef.current[slotIdx] || 0) + 1;
      loadTokenRef.current[slotIdx] = token;

      updateSlot(slotIdx, () => ({
        ...createEmptySlot(),
        sourceUrl: trimmed,
        isLoadingSource: true,
      }));

      try {
        const isLocalUrl = trimmed.startsWith('blob:') || trimmed.startsWith('data:');
        const fetchTarget = buildStudioFetchUrl(trimmed);
        const res = await fetch(fetchTarget);

        if (!res.ok) {
          let serverError = `โหลดรูปไม่สำเร็จ (HTTP ${res.status})`;
          try {
            const errJson = (await res.json()) as { error?: string };
            if (errJson?.error) serverError = errJson.error;
          } catch {
            // Keep HTTP status fallback
          }
          throw new Error(serverError);
        }

        const blob = await res.blob();
        const safeUrl = isLocalUrl
          ? trimmed
          : trackObjectUrl(URL.createObjectURL(blob));
        const img = await loadImageElement(safeUrl);
        if (loadTokenRef.current[slotIdx] !== token) return;

        updateSlot(slotIdx, (prev) => ({
          ...prev,
          sourceBlob: blob,
          sourceUrl: safeUrl,
          sourceImg: img,
          isLoadingSource: false,
          sourceError: '',
        }));
      } catch (err) {
        if (loadTokenRef.current[slotIdx] !== token) return;
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'ไม่สามารถโหลดรูปภาพเข้าสตูดิโอได้ — กด "อัปโหลดไฟล์ใหม่" จากเครื่องเพื่อใช้งานแทนครับ';
        updateSlot(slotIdx, (prev) => ({
          ...prev,
          isLoadingSource: false,
          sourceError: msg,
        }));
      }
    },
    [trackObjectUrl, updateSlot]
  );

  // Open / close native <dialog> via showModal() and initialize Slot 0
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
      const timer = window.setTimeout(() => {
        revokeAllObjectUrls();
        loadTokenRef.current = [0, 0, 0, 0];
        setWorkspaceTab('studio');
        setSplitBusy(false);
        setLayout('single');
        setAspectRatio('4:3');
        setGap(0);
        setPresetId('auto');
        setActiveSlotIdx(0);
        setSingleCompareMode(false);
        setGlobalError('');
        setCreditInput(initialCredit || '');
        setSlots(createInitialSlots());
        setEditorialLayers(createDefaultEditorialLayers());
        storyLoadSeqRef.current = 0;

        if (initialFile) {
          void loadLocalFileIntoSlot(0, initialFile);
        } else if (initialImageUrl?.trim()) {
          void loadRemoteUrlIntoSlot(0, initialImageUrl.trim());
        }
      }, 0);

      return () => window.clearTimeout(timer);
    } else if (dialog.open) {
      dialog.close();
    }
  }, [
    isOpen,
    initialFile,
    initialImageUrl,
    initialCredit,
    revokeAllObjectUrls,
    loadLocalFileIntoSlot,
    loadRemoteUrlIntoSlot,
  ]);

  // Sync native <dialog> close event
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      revokeAllObjectUrls();
      onClose();
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose, revokeAllObjectUrls]);

  useEffect(() => {
    return () => revokeAllObjectUrls();
  }, [revokeAllObjectUrls]);

  // Derive Smart Auto Palette from the active slot's cutout (or first visible cutout slot)
  const autoPalette = useMemo<StudioPalette>(() => {
    const activeVisible = slots[clampedActiveSlotIdx];
    if (activeVisible?.mode === 'cutout' && activeVisible.extractedPalette) {
      return activeVisible.extractedPalette;
    }
    for (let i = 0; i < visibleSlotCount; i++) {
      if (slots[i]?.mode === 'cutout' && slots[i].extractedPalette) {
        return slots[i].extractedPalette!;
      }
    }
    for (let i = 0; i < visibleSlotCount; i++) {
      if (slots[i]?.extractedPalette) {
        return slots[i].extractedPalette!;
      }
    }
    return DEFAULT_AUTO_PALETTE;
  }, [slots, clampedActiveSlotIdx, visibleSlotCount]);

  const activePalette = useMemo<StudioPalette>(() => {
    if (presetId === 'auto') return autoPalette;
    if (presetId === 'custom') return buildPaletteFromCustomHex(customHex);
    return STATIC_PRESETS[presetId];
  }, [presetId, autoPalette, customHex]);

  const anySlotCuttingOut = useMemo(
    () => slots.slice(0, visibleSlotCount).some((s) => s.isCuttingOut),
    [slots, visibleSlotCount]
  );

  const filledVisibleSlotsCount = useMemo(
    () =>
      slots
        .slice(0, visibleSlotCount)
        .filter((s) => Boolean(s.sourceImg || (s.mode === 'cutout' && s.cutoutImg))).length,
    [slots, visibleSlotCount]
  );

  const handleUploadStoryFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        setEditorialLayers((prev) => ({
          ...prev,
          story: { ...prev.story, error: 'กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP หรือ AVIF)' },
        }));
        return;
      }

      const seq = ++storyLoadSeqRef.current;
      setEditorialLayers((prev) => ({
        ...prev,
        story: { ...prev.story, isLoading: true, error: '' },
      }));

      try {
        const objUrl = trackObjectUrl(URL.createObjectURL(file));
        const img = await loadImageElement(objUrl);
        if (storyLoadSeqRef.current !== seq) return;
        setEditorialLayers((prev) => ({
          ...prev,
          story: {
            ...prev.story,
            imageUrl: objUrl,
            imageLabel: file.name,
            imageElement: img,
            isLoading: false,
            error: '',
          },
        }));
      } catch (err) {
        if (storyLoadSeqRef.current !== seq) return;
        setEditorialLayers((prev) => ({
          ...prev,
          story: {
            ...prev.story,
            isLoading: false,
            error: err instanceof Error ? err.message : 'ไม่สามารถโหลดภาพฉากหลังซ้อนได้',
          },
        }));
      }
    },
    [trackObjectUrl]
  );

  const handlePickStoryGalleryUrl = useCallback(
    async (url: string, index: number) => {
      const seq = ++storyLoadSeqRef.current;
      setEditorialLayers((prev) => ({
        ...prev,
        story: { ...prev.story, isLoading: true, error: '' },
      }));

      try {
        const res = await fetch(buildStudioFetchUrl(url));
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
        const safeUrl = trackObjectUrl(URL.createObjectURL(blob));
        const img = await loadImageElement(safeUrl);
        if (storyLoadSeqRef.current !== seq) return;

        setEditorialLayers((prev) => ({
          ...prev,
          story: {
            ...prev.story,
            imageUrl: safeUrl,
            imageLabel: `แกลเลอรี #${index + 1}`,
            imageElement: img,
            isLoading: false,
            error: '',
          },
        }));
      } catch (err) {
        if (storyLoadSeqRef.current !== seq) return;
        setEditorialLayers((prev) => ({
          ...prev,
          story: {
            ...prev.story,
            isLoading: false,
            error: err instanceof Error ? err.message : 'ไม่สามารถโหลดภาพฉากหลังซ้อนได้',
          },
        }));
      }
    },
    [trackObjectUrl]
  );

  // Re-render live preview Canvas whenever layout, gap, palette, aspect ratio, layers, tab, or any slot updates
  useEffect(() => {
    if (workspaceTab !== 'studio') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderCompositeCanvas(
      canvas,
      layout,
      aspectRatio,
      gap,
      slots,
      activePalette,
      editorialLayers,
      true
    );
  }, [
    workspaceTab,
    layout,
    aspectRatio,
    gap,
    slots,
    activePalette,
    editorialLayers,
    singleCompareMode,
  ]);

  /**
   * Runs client-side AI background removal ONLY for the specified slot via dynamic import.
   */
  const handleRunCutoutForSlot = useCallback(
    async (slotIdx: number, forceRerun = false) => {
      const target = slots[slotIdx];
      if (!target || (!target.sourceBlob && !target.sourceFile)) {
        updateSlot(slotIdx, (prev) => ({
          ...prev,
          sourceError: 'กรุณาเลือกรูปภาพให้ช่องนี้ก่อนกดไดคัท',
        }));
        return;
      }

      if (!forceRerun && target.cutoutImg && target.cutoutBounds) {
        updateSlot(slotIdx, (prev) => ({ ...prev, mode: 'cutout', sourceError: '' }));
        return;
      }

      const inputBlob = target.sourceBlob || target.sourceFile!;

      setGlobalError('');
      updateSlot(slotIdx, (prev) => ({
        ...prev,
        isCuttingOut: true,
        sourceError: '',
        cutoutProgress: 'กำลังเตรียม AI ไดคัทบนเบราว์เซอร์...',
      }));

      try {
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
              const label =
                key.includes('fetch') || key.includes('model')
                  ? `กำลังโหลดโมเดล AI (${pct}%)...`
                  : `กำลังไดคัทพื้นหลัง (${pct}%)...`;
              updateSlot(slotIdx, (prev) => ({ ...prev, cutoutProgress: label }));
            } else {
              updateSlot(slotIdx, (prev) => ({
                ...prev,
                cutoutProgress: 'กำลังไดคัทพื้นหลังรองเท้า...',
              }));
            }
          },
        });

        const cutoutUrl = trackObjectUrl(URL.createObjectURL(resultBlob));
        const loadedImg = await loadImageElement(cutoutUrl);
        const { bounds, palette } = analyzeCutoutSneaker(loadedImg);

        updateSlot(slotIdx, (prev) => ({
          ...prev,
          mode: 'cutout',
          cutoutImg: loadedImg,
          cutoutBounds: bounds,
          extractedPalette: palette,
          isCuttingOut: false,
          cutoutProgress: '',
          sourceError: '',
        }));
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'ไม่สามารถไดคัทพื้นหลังช่องนี้ได้ กรุณาลองใหม่อีกครั้ง';
        updateSlot(slotIdx, (prev) => ({
          ...prev,
          isCuttingOut: false,
          cutoutProgress: '',
          sourceError: msg,
        }));
      }
    },
    [slots, trackObjectUrl, updateSlot]
  );

  const handleSwitchLayout = (nextLayout: StudioLayoutId) => {
    setLayout(nextLayout);
    if (nextLayout !== 'single' && gap === 0) {
      setGap(8);
    }
    if (nextLayout === 'single') {
      setGap(0);
    }
    const nextMax = LAYOUT_OPTIONS.find((o) => o.id === nextLayout)?.slots ?? 1;
    if (activeSlotIdx >= nextMax) {
      setActiveSlotIdx(0);
    }
    if (nextLayout !== 'single') {
      setSingleCompareMode(false);
    }
  };

  /**
   * Convenience 1-click fill for multi-slot layouts using the post's existing gallery images.
   */
  const handleAutoFillFromGallery = () => {
    if (availableGallery.length === 0) return;
    let galleryIdx = 0;
    for (let sIdx = 0; sIdx < visibleSlotCount; sIdx++) {
      if (!slots[sIdx]?.sourceImg && !slots[sIdx]?.isLoadingSource) {
        // Pick a gallery image not already assigned if possible, else cycle
        const candidateUrl = availableGallery[galleryIdx % availableGallery.length];
        galleryIdx += 1;
        void loadRemoteUrlIntoSlot(sIdx, candidateUrl);
      }
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rectEl = e.currentTarget.getBoundingClientRect();
    if (rectEl.width <= 0 || rectEl.height <= 0) return;
    const canvasW = 1200;
    const canvasH = aspectRatio === '1:1' ? 1200 : 900;
    const cx = ((e.clientX - rectEl.left) / rectEl.width) * canvasW;
    const cy = ((e.clientY - rectEl.top) / rectEl.height) * canvasH;

    const rects = getLayoutRects(layout, canvasW, canvasH, gap);
    const hitIdx = rects.findIndex(
      (r) => cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h
    );
    if (hitIdx !== -1) {
      setActiveSlotIdx(hitIdx);
    }
  };

  /**
   * Builds a clean offscreen export canvas (without empty-slot dashed guides).
   */
  const buildCleanExportCanvas = useCallback((): HTMLCanvasElement => {
    const exportCanvas = document.createElement('canvas');
    renderCompositeCanvas(
      exportCanvas,
      layout,
      aspectRatio,
      gap,
      slots,
      activePalette,
      editorialLayers,
      false
    );
    return exportCanvas;
  }, [layout, aspectRatio, gap, slots, activePalette, editorialLayers]);

  const studioVersion = useMemo(() => {
    let sig = 0;
    for (let i = 0; i < visibleSlotCount; i++) {
      const s = slots[i];
      if (s?.sourceImg) sig += (i + 1) * 10;
      if (s?.mode === 'cutout' && s?.cutoutImg) sig += (i + 1) * 100;
      sig += s?.scalePct || 0;
    }
    const layerSig =
      (editorialLayers.story.imageElement ? 1000 : 0) +
      Math.round(editorialLayers.story.zoom * 100) +
      editorialLayers.story.panX +
      editorialLayers.story.panY +
      editorialLayers.story.opacity +
      editorialLayers.story.blur +
      editorialLayers.story.grayscale +
      (editorialLayers.story.colorTint ? 3 : 0) +
      editorialLayers.story.blendMode.length +
      editorialLayers.backText.text.length * 17 +
      editorialLayers.backText.fontSize +
      editorialLayers.backText.opacity +
      editorialLayers.backText.posY +
      (editorialLayers.finish.filmGrainEnabled ? editorialLayers.finish.filmGrainAmount : 0) +
      (editorialLayers.finish.vignetteEnabled ? 7 : 0) +
      (editorialLayers.finish.contactShadowEnabled ? 11 : 0);

    return (
      sig +
      layerSig +
      gap +
      (aspectRatio === '1:1' ? 1 : 0) +
      activePalette.midHex.charCodeAt(1)
    );
  }, [slots, visibleSlotCount, editorialLayers, gap, aspectRatio, activePalette]);

  const handleUploadToR2 = async (mode: StudioOutputMode) => {
    if (filledVisibleSlotsCount === 0) {
      setGlobalError('กรุณาใส่รูปภาพอย่างน้อย 1 ช่องก่อนอัปโหลดขึ้น R2');
      return;
    }
    if (!adminPassword) {
      setGlobalError('กรุณาเข้าสู่ระบบแอดมินใหม่เพื่อยืนยันสิทธิ์ก่อนอัปโหลดขึ้น R2');
      return;
    }

    setGlobalError('');
    setIsUploading(true);

    try {
      const exportCanvas = buildCleanExportCanvas();
      const blob = await canvasToBlob(exportCanvas, 'image/webp', 0.92);
      const isWebp = blob.type === 'image/webp';
      const fileName = `us2th-studio-${layout}-${Date.now()}.${isWebp ? 'webp' : 'png'}`;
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
      setGlobalError(
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดระหว่างอัปโหลดภาพขึ้น Cloudflare R2'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownloadLocal = async (format: 'webp' | 'png') => {
    if (filledVisibleSlotsCount === 0) {
      setGlobalError('กรุณาใส่รูปภาพอย่างน้อย 1 ช่องก่อนดาวน์โหลด');
      return;
    }

    setGlobalError('');
    setIsDownloading(true);
    try {
      const exportCanvas = buildCleanExportCanvas();
      const mime = format === 'webp' ? 'image/webp' : 'image/png';
      const blob = await canvasToBlob(exportCanvas, mime, 0.92);
      const ext = blob.type === 'image/webp' ? 'webp' : 'png';
      const downloadUrl = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `us2th-${layout}-${aspectRatio === '1:1' ? '1200x1200' : '1200x900'}-${Date.now()}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1500);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'ไม่สามารถดาวน์โหลดไฟล์ภาพได้'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCloseButton = () => {
    if (anySlotCuttingOut || isUploading || isDownloading || splitBusy) return;
    dialogRef.current?.close();
  };

  const canvasW = 1200;
  const canvasH = aspectRatio === '1:1' ? 1200 : 900;
  const slotRects = useMemo(
    () => getLayoutRects(layout, canvasW, canvasH, gap),
    [layout, canvasW, canvasH, gap]
  );

  const canShowSingleBeforeAfter =
    layout === 'single' &&
    Boolean(slots[0]?.sourceUrl) &&
    slots[0]?.mode === 'cutout' &&
    Boolean(slots[0]?.cutoutImg);

  const creditPresets =
    visibleSlotCount > 1
      ? (['Images: Brand', 'Photos: @', 'Images: Via Social Media'] as const)
      : (['Image: Brand', 'Photo: @', 'Image: Via Social Media'] as const);

  const busy = anySlotCuttingOut || isUploading || isDownloading || splitBusy;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'closerequest' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
      className="open:flex m-auto p-0 bg-transparent border-0 max-w-none max-h-none w-[min(97vw,1260px)] max-h-[95dvh] flex-col overflow-visible backdrop:bg-black/75 backdrop:backdrop-blur-xs"
    >
      <div className="bg-white border border-neutral-200 rounded-sm shadow-2xl flex flex-col max-h-[95dvh] overflow-hidden text-left font-sans text-[#111111]">
        {/* Header Bar */}
        <div className="px-4 sm:px-6 py-3.5 bg-zinc-950 text-white border-b border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-emerald-400">
              <Sparkles className="w-3 h-3" />
              US2TH EDITORIAL PHOTO &amp; COLLAGE STUDIO • 100% CLIENT-SIDE FREE
            </span>
            <h1
              id={titleId}
              className="text-base sm:text-lg font-bold !text-white font-heading leading-tight mt-0.5 truncate"
            >
              แต่งพื้นหลัง / ไดคัท &amp; จัดกริดภาพนิตยสาร / โซเชียล
            </h1>
          </div>

          <button
            type="button"
            onClick={handleCloseButton}
            disabled={busy}
            aria-label="ปิดหน้าต่างสตูดิโอแต่งภาพ"
            className="w-10 h-10 rounded-sm bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 border border-zinc-700 text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Workspace Mode Tabs: Studio & Collage vs Seamless Split */}
        <div className="px-4 sm:px-6 py-2.5 bg-zinc-900 border-b border-zinc-800 flex flex-wrap items-center gap-2 shrink-0">
          <div role="tablist" aria-label="โหมดการทำงานของสตูดิโอ" className="flex flex-wrap gap-1.5">
            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === 'studio'}
              disabled={busy}
              onClick={() => setWorkspaceTab('studio')}
              className={`min-h-[38px] px-3.5 rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading ${
                workspaceTab === 'studio'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>แต่งพื้นหลัง / จัดกริด (Studio)</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === 'split'}
              disabled={busy}
              onClick={() => setWorkspaceTab('split')}
              className={`min-h-[38px] px-3.5 rounded-sm text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading ${
                workspaceTab === 'split'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white'
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>หั่นภาพต่อเนื่อง (Seamless Split)</span>
            </button>
          </div>

          <span className="hidden md:inline text-[11px] text-zinc-400 ml-auto font-sans">
            {workspaceTab === 'studio'
              ? 'ไดคัท / แต่งพื้นหลัง / จัดกริด Single · Split 2 · Editorial 3 · Grid 4'
              : 'หั่นภาพใหญ่เป็น 2–4 ไฟล์เรียงลำดับสำหรับ Facebook Multi-Photo & Carousel'}
          </span>
        </div>

        {/* Scrollable Workspace */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#FBFBFA]">
          {workspaceTab === 'split' ? (
            <SeamlessSplitPanel
              getStudioMasterCanvas={() =>
                filledVisibleSlotsCount > 0 ? buildCleanExportCanvas() : null
              }
              hasStudioArtwork={filledVisibleSlotsCount > 0}
              studioVersion={studioVersion}
              galleryImages={availableGallery}
              backdropHex={activePalette.borderHex}
              folder={folder}
              adminPassword={adminPassword}
              creditInput={creditInput}
              onCreditChange={setCreditInput}
              onBusyChange={setSplitBusy}
              onUploadBatchComplete={(uploadedUrls, credit) => {
                onComplete({
                  url: uploadedUrls[0],
                  urls: uploadedUrls,
                  mode: 'add',
                  credit,
                });
                dialogRef.current?.close();
              }}
            />
          ) : (
          <>
          {globalError && (
            <div className="p-3 rounded-sm bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span className="break-words">{globalError}</span>
            </div>
          )}

          {/* Hidden File Input for Active Slot */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void loadLocalFileIntoSlot(clampedActiveSlotIdx, file);
              if (fileInputRef.current) fileInputRef.current.value = '';
            }}
            className="hidden"
          />

          {/* Top Bar: Layout Selector + Aspect Ratio + Gap */}
          <div className="bg-white border border-neutral-200 rounded-sm p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
            {/* Layout Selector (6 cols) */}
            <div className="lg:col-span-6 space-y-1.5">
              <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500">
                1. โหมดเลย์เอาต์ (LAYOUT)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {LAYOUT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const isActive = layout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={busy}
                      onClick={() => handleSwitchLayout(opt.id)}
                      className={`min-h-[40px] px-2.5 py-1.5 rounded-sm border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading ${
                        isActive
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{opt.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Canvas Aspect Ratio (3 cols) */}
            <div className="lg:col-span-3 space-y-1.5">
              <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500">
                สัดส่วน CANVAS
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setAspectRatio('4:3')}
                  className={`min-h-[40px] px-2 rounded-sm border text-[11px] font-mono font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                    aspectRatio === '4:3'
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  <RectangleHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>4:3 บทความ</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setAspectRatio('1:1')}
                  className={`min-h-[40px] px-2 rounded-sm border text-[11px] font-mono font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                    aspectRatio === '1:1'
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  <Square className="w-3.5 h-3.5 shrink-0" />
                  <span>1:1 IG/FB</span>
                </button>
              </div>
            </div>

            {/* Gap Selector (3 cols) */}
            <div className="lg:col-span-3 space-y-1.5">
              <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500">
                ระยะห่าง / ขอบ (GAP)
              </span>
              <div className="grid grid-cols-4 gap-1">
                {GAP_OPTIONS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    disabled={busy}
                    onClick={() => setGap(g)}
                    className={`min-h-[40px] px-1 rounded-sm border text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                      gap === g
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    {g}px
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT (7 cols): Interactive Live Canvas Stage */}
            <div className="lg:col-span-7 space-y-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-700">
                    LIVE CANVAS PREVIEW
                  </span>
                  <span className="px-2 py-0.5 bg-neutral-200/80 text-neutral-700 text-[10px] font-mono font-semibold">
                    {canvasW}×{canvasH}px
                  </span>
                  {visibleSlotCount > 1 && (
                    <span className="text-[11px] text-neutral-500">
                      คลิกบนช่องในภาพเพื่อเลือกแก้ไข
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {visibleSlotCount > 1 && availableGallery.length > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleAutoFillFromGallery}
                      className="min-h-[32px] px-2.5 rounded-sm bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 hover:border-emerald-600 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer font-heading"
                    >
                      <Wand2 className="w-3 h-3" />
                      <span>เติมจากแกลเลอรี</span>
                    </button>
                  )}

                  {canShowSingleBeforeAfter && (
                    <button
                      type="button"
                      onClick={() => setSingleCompareMode((v) => !v)}
                      className={`min-h-[32px] px-2.5 rounded-sm border text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer font-heading ${
                        singleCompareMode
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-900'
                      }`}
                    >
                      <Columns2 className="w-3.5 h-3.5" />
                      <span>{singleCompareMode ? 'ดูภาพเต็ม' : 'เทียบ Before / After'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Interactive Canvas Container (or Before/After comparison in Single mode) */}
              <div
                className={`grid gap-3 ${
                  canShowSingleBeforeAfter && singleCompareMode
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-1'
                }`}
              >
                {canShowSingleBeforeAfter && singleCompareMode && (
                  <div className="bg-white border border-neutral-200 overflow-hidden flex flex-col">
                    <div className="px-3 py-1.5 bg-neutral-100 border-b border-neutral-200 text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-600">
                      BEFORE • ต้นฉบับ
                    </div>
                    <div
                      className={`w-full bg-neutral-50 flex items-center justify-center overflow-hidden ${
                        aspectRatio === '1:1' ? 'aspect-square' : 'aspect-[4/3]'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={slots[0].sourceUrl}
                        alt="ภาพต้นฉบับก่อนไดคัท"
                        className="block w-full h-full object-contain p-2"
                      />
                    </div>
                  </div>
                )}

                <div className="bg-white border border-neutral-300 overflow-hidden flex flex-col">
                  <div className="px-3 py-1.5 bg-[#111111] text-white flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/40 inline-block shrink-0"
                        style={{ backgroundColor: activePalette.swatchHex }}
                      />
                      <span className="truncate">
                        {activeLayoutMeta.shortLabel.toUpperCase()} • {activePalette.label}
                      </span>
                    </span>
                    <span className="text-emerald-400 shrink-0">
                      {filledVisibleSlotsCount}/{visibleSlotCount} SLOTS
                    </span>
                  </div>

                  {/* Canvas + Clickable UI Slot Overlays (overlays never bake into exported image) */}
                  <div
                    onClick={handleCanvasClick}
                    className={`relative w-full bg-neutral-100 overflow-hidden select-none ${
                      visibleSlotCount > 1 ? 'cursor-pointer' : ''
                    } ${aspectRatio === '1:1' ? 'aspect-square' : 'aspect-[4/3]'}`}
                  >
                    <canvas
                      ref={canvasRef}
                      aria-label="ตัวอย่างภาพสตูดิโอ US2TH"
                      className="block w-full h-full"
                    />

                    {/* Slot Selection & Loading Overlays (HTML only, outside canvas export) */}
                    {slotRects.map((r, idx) => {
                      const slot = slots[idx];
                      const isSelected = idx === clampedActiveSlotIdx;
                      const leftPct = (r.x / canvasW) * 100;
                      const topPct = (r.y / canvasH) * 100;
                      const widthPct = (r.w / canvasW) * 100;
                      const heightPct = (r.h / canvasH) * 100;

                      return (
                        <div
                          key={`overlay-${idx}`}
                          style={{
                            left: `${leftPct}%`,
                            top: `${topPct}%`,
                            width: `${widthPct}%`,
                            height: `${heightPct}%`,
                          }}
                          className={`absolute pointer-events-none transition-all ${
                            visibleSlotCount > 1 && isSelected
                              ? 'ring-2 ring-inset ring-emerald-500 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.6)]'
                              : visibleSlotCount > 1
                              ? 'ring-1 ring-inset ring-black/10'
                              : ''
                          }`}
                        >
                          {visibleSlotCount > 1 && (
                            <span
                              className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[10px] font-mono font-bold shadow-xs ${
                                isSelected
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-black/60 text-white/90'
                              }`}
                            >
                              #{idx + 1} {slot.mode === 'cutout' && slot.cutoutImg ? '• ไดคัท' : ''}
                            </span>
                          )}

                          {(slot.isCuttingOut || slot.isLoadingSource) && (
                            <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px] flex flex-col items-center justify-center p-3 text-center text-white gap-2">
                              <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
                              <span className="text-[11px] sm:text-xs font-bold font-heading">
                                {slot.isLoadingSource
                                  ? 'กำลังโหลดรูปภาพ...'
                                  : slot.cutoutProgress || 'กำลังไดคัทพื้นหลัง...'}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {formatImageCredit(creditInput) && (
                    <div className="px-3 py-1.5 bg-white border-t border-neutral-100">
                      <p className="text-[11px] text-neutral-400 tracking-wide font-sans">
                        {formatImageCredit(creditInput)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT (5 cols): Active Slot Editor + Background Palette + Dual Export */}
            <div className="lg:col-span-5 space-y-4 min-w-0">
              {/* Active Slot Inspector & Per-Slot Toggle */}
              <div className="bg-white border border-neutral-200 rounded-sm p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-2.5">
                  <span className="text-xs font-bold text-neutral-900 font-heading">
                    จัดการรูปในแต่ละช่อง ({visibleSlotCount} ช่อง)
                  </span>

                  {/* Slot Tabs */}
                  {visibleSlotCount > 1 && (
                    <div className="flex items-center gap-1">
                      {slotRects.map((r, idx) => {
                        const isSelected = idx === clampedActiveSlotIdx;
                        const hasImg = Boolean(slots[idx]?.sourceImg);
                        return (
                          <button
                            key={`slot-tab-${idx}`}
                            type="button"
                            onClick={() => setActiveSlotIdx(idx)}
                            className={`min-h-[32px] px-2.5 rounded-sm text-[11px] font-mono font-bold border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                              isSelected
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : hasImg
                                ? 'bg-neutral-100 text-neutral-800 border-neutral-300 hover:border-neutral-900'
                                : 'bg-white text-neutral-500 border-dashed border-neutral-300 hover:border-neutral-600'
                            }`}
                          >
                            <span>#{idx + 1}</span>
                            {hasImg && !isSelected && (
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {currentSlot.sourceError && (
                  <div className="p-2.5 rounded-sm bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span className="break-words">{currentSlot.sourceError}</span>
                  </div>
                )}

                {/* Per-Slot Mode Toggle: Original vs Cutout + Studio BG */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold text-neutral-600 font-heading">
                    โหมดของช่องที่ {clampedActiveSlotIdx + 1} ({slotRects[clampedActiveSlotIdx]?.label}):
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={!currentSlot.sourceImg || currentSlot.isCuttingOut}
                      onClick={() =>
                        updateSlot(clampedActiveSlotIdx, (prev) => ({
                          ...prev,
                          mode: 'original',
                        }))
                      }
                      className={`min-h-[40px] px-2.5 rounded-sm border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 font-heading ${
                        currentSlot.mode === 'original'
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>ใช้รูปเดิม (ไม่ไดคัท)</span>
                    </button>

                    <button
                      type="button"
                      disabled={!currentSlot.sourceImg || currentSlot.isCuttingOut}
                      onClick={() => void handleRunCutoutForSlot(clampedActiveSlotIdx, false)}
                      className={`min-h-[40px] px-2.5 rounded-sm border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 font-heading ${
                        currentSlot.mode === 'cutout' && currentSlot.cutoutImg
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-emerald-50 hover:bg-emerald-600 text-emerald-900 hover:text-white border-emerald-200 hover:border-emerald-600'
                      }`}
                    >
                      {currentSlot.isCuttingOut ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          <span>กำลังไดคัท...</span>
                        </>
                      ) : (
                        <>
                          <Scissors className="w-3.5 h-3.5 shrink-0" />
                          <span>ไดคัท + พื้นหลังสตูดิโอ</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Slot Fine-Tuning (Scale for Cutout, Cover/Contain for Original) */}
                {currentSlot.sourceImg && (
                  <div className="bg-neutral-50 border border-neutral-200/80 rounded-sm p-2.5 space-y-2">
                    {currentSlot.mode === 'cutout' && currentSlot.cutoutImg ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-neutral-700 font-heading">
                            ขนาดรองเท้าในช่อง #{clampedActiveSlotIdx + 1}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-neutral-900">
                              {currentSlot.scalePct}%
                            </span>
                            <button
                              type="button"
                              disabled={currentSlot.isCuttingOut}
                              onClick={() =>
                                void handleRunCutoutForSlot(clampedActiveSlotIdx, true)
                              }
                              title="รันไดคัทช่องนี้ใหม่"
                              className="text-[10px] font-bold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>ไดคัทใหม่</span>
                            </button>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={64}
                          max={90}
                          step={1}
                          value={currentSlot.scalePct}
                          onChange={(e) =>
                            updateSlot(clampedActiveSlotIdx, (prev) => ({
                              ...prev,
                              scalePct: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-[#059669] cursor-pointer"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-neutral-700 font-heading">
                          การจัดวางภาพเดิม:
                        </span>
                        <div className="inline-flex border border-neutral-200 bg-white rounded-sm p-0.5">
                          {(
                            [
                              { id: 'cover' as const, label: 'เต็มช่อง (Cover)' },
                              { id: 'contain' as const, label: 'พอดีกรอบ (Contain)' },
                            ]
                          ).map((fit) => (
                            <button
                              key={fit.id}
                              type="button"
                              onClick={() =>
                                updateSlot(clampedActiveSlotIdx, (prev) => ({
                                  ...prev,
                                  fitMode: fit.id,
                                }))
                              }
                              className={`px-2 py-1 text-[10px] font-bold rounded-xs transition-colors cursor-pointer font-heading ${
                                currentSlot.fitMode === fit.id
                                  ? 'bg-[#111111] text-white'
                                  : 'text-neutral-600 hover:text-neutral-900'
                              }`}
                            >
                              {fit.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Upload New File Dropzone + Clear Slot */}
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
                    const file = e.dataTransfer.files?.[0];
                    if (file) void loadLocalFileIntoSlot(clampedActiveSlotIdx, file);
                  }}
                  className={`p-2.5 rounded-sm border border-dashed flex flex-wrap items-center justify-between gap-2 transition-colors ${
                    dragActive
                      ? 'border-emerald-500 bg-emerald-50/70'
                      : 'border-neutral-300 bg-neutral-50/70'
                  }`}
                >
                  <div className="min-w-0 text-[11px] text-neutral-600">
                    {currentSlot.sourceFile ? (
                      <span className="font-semibold text-neutral-800 truncate block">
                        ไฟล์: {currentSlot.sourceFile.name} ({formatFileSize(currentSlot.sourceFile.size)})
                      </span>
                    ) : (
                      <span>ลากไฟล์มาวาง หรืออัปโหลดรูปเข้าช่อง #{clampedActiveSlotIdx + 1}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[34px] px-3 rounded-sm bg-[#111111] hover:bg-neutral-800 disabled:opacity-40 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>อัปโหลดไฟล์ใหม่</span>
                    </button>

                    {currentSlot.sourceImg && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          updateSlot(clampedActiveSlotIdx, () => createEmptySlot())
                        }
                        title="ล้างรูปในช่องนี้"
                        className="min-h-[34px] px-2 rounded-sm bg-white hover:bg-red-50 text-neutral-500 hover:text-red-600 border border-neutral-200 hover:border-red-200 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Pick From Post Gallery (1-Click) */}
                {availableGallery.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500">
                      หรือเลือกรูปจากแกลเลอรีของโพสต์นี้ ({availableGallery.length} รูป)
                    </span>
                    <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 max-h-[124px] overflow-y-auto pr-0.5">
                      {availableGallery.map((url, gIdx) => (
                        <button
                          key={`studio-gal-${url}-${gIdx}`}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void loadRemoteUrlIntoSlot(clampedActiveSlotIdx, url)
                          }
                          title={`ใส่รูป #${gIdx + 1} ลงช่องที่ ${clampedActiveSlotIdx + 1}`}
                          className="group relative aspect-square rounded-none overflow-hidden border border-neutral-200 hover:border-emerald-600 bg-neutral-100 cursor-pointer disabled:opacity-40"
                        >
                          <SafeImage
                            src={url}
                            alt={`แกลเลอรี #${gIdx + 1}`}
                            loading="lazy"
                            className="block w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <span className="absolute bottom-0.5 right-0.5 px-1 bg-black/65 text-white text-[9px] font-mono font-bold">
                            #{gIdx + 1}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Background & Border Color Palette */}
              <div className="bg-white border border-neutral-200 rounded-sm p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-neutral-900 font-heading">
                    โทนสีพื้นหลังสตูดิโอ / สีขอบกริด
                  </span>
                  <Palette className="w-4 h-4 text-neutral-400" />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {(
                    [
                      {
                        id: 'auto' as const,
                        label: 'Auto (สีรองเท้า)',
                        grad: `radial-gradient(circle, ${autoPalette.centerHex}, ${autoPalette.edgeHex})`,
                      },
                      {
                        id: 'warm-gray' as const,
                        label: 'Soft Warm Gray',
                        grad: `radial-gradient(circle, ${STATIC_PRESETS['warm-gray'].centerHex}, ${STATIC_PRESETS['warm-gray'].edgeHex})`,
                      },
                      {
                        id: 'cool-gray' as const,
                        label: 'Cool Studio Gray',
                        grad: `radial-gradient(circle, ${STATIC_PRESETS['cool-gray'].centerHex}, ${STATIC_PRESETS['cool-gray'].edgeHex})`,
                      },
                      {
                        id: 'dark-editorial' as const,
                        label: 'Dark Editorial',
                        grad: `radial-gradient(circle, ${STATIC_PRESETS['dark-editorial'].centerHex}, ${STATIC_PRESETS['dark-editorial'].edgeHex})`,
                      },
                      {
                        id: 'pure-white' as const,
                        label: 'Pure White',
                        grad: '#FFFFFF',
                      },
                    ]
                  ).map((preset) => {
                    const isActive = presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setPresetId(preset.id)}
                        className={`min-h-[38px] px-2 py-1.5 rounded-sm border text-left flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isActive
                            ? 'border-[#111111] bg-neutral-900 text-white'
                            : 'border-neutral-200 bg-neutral-50 hover:border-neutral-400 text-neutral-800'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-none border border-black/20 shrink-0"
                          style={{ background: preset.grad }}
                        />
                        <span className="text-[11px] font-bold font-heading leading-tight truncate">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}

                  {/* Color Picker Tile */}
                  <label
                    className={`min-h-[38px] px-2 py-1.5 rounded-sm border flex items-center gap-1.5 cursor-pointer transition-colors ${
                      presetId === 'custom'
                        ? 'border-[#111111] bg-neutral-900 text-white'
                        : 'border-neutral-200 bg-neutral-50 hover:border-neutral-400 text-neutral-800'
                    }`}
                  >
                    <input
                      type="color"
                      value={customHex}
                      onChange={(e) => {
                        setCustomHex(e.target.value);
                        setPresetId('custom');
                      }}
                      className="w-4 h-4 rounded-none border-0 p-0 bg-transparent cursor-pointer shrink-0"
                    />
                    <span className="text-[11px] font-bold font-heading truncate">
                      เลือกสีเอง
                    </span>
                  </label>
                </div>
              </div>

              {/* Editorial Layer Studio (Story Background Overlay, Back Text, Magazine Finish) */}
              <EditorialLayerControls
                layers={editorialLayers}
                onChange={setEditorialLayers}
                galleryImages={availableGallery}
                onPickStoryGalleryUrl={(url, idx) => void handlePickStoryGalleryUrl(url, idx)}
                onUploadStoryFile={(file) => void handleUploadStoryFile(file)}
                disabled={busy}
              />

              {/* Credit + Dual Export (Upload to R2 + Local Download) */}
              <div className="bg-white border border-neutral-200 rounded-sm p-4 space-y-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <label className="text-[11px] font-bold text-neutral-700 font-heading">
                      เครดิตภาพ (มาตรฐาน Image/Images หรือ Photo/Photos • ไม่มีลายน้ำ)
                    </label>
                    <div className="flex flex-wrap items-center gap-1">
                      {creditPresets.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCreditInput(preset)}
                          className="px-1.5 py-0.5 rounded-xs bg-neutral-100 hover:bg-[#111111] text-neutral-600 hover:text-white text-[10px] font-mono font-semibold transition-colors cursor-pointer"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="text"
                    placeholder="เช่น Images: Nike, Photos: @username, Image: Via Social Media (เว้นว่างได้)"
                    value={creditInput}
                    onChange={(e) => setCreditInput(e.target.value)}
                    className="w-full min-h-[38px] bg-neutral-50 border border-neutral-200 focus:bg-white focus:border-[#111111] rounded-sm px-3 text-xs text-neutral-800 outline-none placeholder:text-neutral-400 font-medium"
                  />
                </div>

                {/* Export Path 1: Upload to Cloudflare R2 */}
                <div className="flex flex-col gap-2 pt-1">
                  {canReplace ? (
                    <>
                      <button
                        type="button"
                        disabled={filledVisibleSlotsCount === 0 || busy}
                        onClick={() => void handleUploadToR2('replace')}
                        className="w-full min-h-[44px] px-4 rounded-sm bg-[#059669] hover:bg-[#047857] disabled:bg-neutral-300 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shadow-xs"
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
                        disabled={filledVisibleSlotsCount === 0 || busy}
                        onClick={() => void handleUploadToR2('add')}
                        className="w-full min-h-[40px] px-4 rounded-sm bg-neutral-900 hover:bg-neutral-800 disabled:bg-neutral-300 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading"
                      >
                        <ImagePlus className="w-4 h-4" />
                        <span>อัปโหลดขึ้น R2 เป็นรูปใหม่เพิ่มในโพสต์</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={filledVisibleSlotsCount === 0 || busy}
                      onClick={() => void handleUploadToR2('add')}
                      className="w-full min-h-[44px] px-4 rounded-sm bg-[#059669] hover:bg-[#047857] disabled:bg-neutral-300 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shadow-xs"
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

                  {/* Export Path 2: Download Locally (.webp / .png) for Facebook / IG */}
                  <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-neutral-100">
                    <button
                      type="button"
                      disabled={filledVisibleSlotsCount === 0 || busy}
                      onClick={() => void handleDownloadLocal('webp')}
                      className="min-h-[40px] px-3 rounded-sm bg-white hover:bg-neutral-100 disabled:opacity-40 text-neutral-800 border border-neutral-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>ดาวน์โหลด (.webp)</span>
                    </button>
                    <button
                      type="button"
                      disabled={filledVisibleSlotsCount === 0 || busy}
                      onClick={() => void handleDownloadLocal('png')}
                      className="min-h-[40px] px-3 rounded-sm bg-white hover:bg-neutral-100 disabled:opacity-40 text-neutral-800 border border-neutral-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>ดาวน์โหลด (.png)</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
          </>
          )}
        </div>
      </div>
    </dialog>
  );
}
