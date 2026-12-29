export type StoryBlendMode = 'normal' | 'multiply' | 'screen' | 'overlay' | 'soft-light';
export type BackTextStyle = 'solid' | 'outline';

export interface StoryOverlaySettings {
  imageUrl: string;
  imageLabel: string;
  imageElement: HTMLImageElement | null;
  isLoading: boolean;
  error: string;
  zoom: number; // 1.0 - 2.5
  panX: number; // 0 - 100
  panY: number; // 0 - 100
  opacity: number; // 0 - 100 (default 35)
  blur: number; // 0 - 16 px
  grayscale: number; // 0 - 100 %
  blendMode: StoryBlendMode;
  colorTint: boolean;
}

export interface BackTextSettings {
  text: string;
  style: BackTextStyle;
  opacity: number; // 5 - 100
  fontSize: number; // 40 - 360 (at 1200px reference width)
  color: string; // 'auto' or hex string
  posY: number; // 15 - 85 (%)
}

export interface MagazineFinishSettings {
  filmGrainEnabled: boolean;
  filmGrainAmount: number; // 0 - 40
  vignetteEnabled: boolean;
  contactShadowEnabled: boolean;
}

export interface EditorialLayerState {
  story: StoryOverlaySettings;
  backText: BackTextSettings;
  finish: MagazineFinishSettings;
}

export interface EditorialPaletteLike {
  centerHex: string;
  midHex: string;
  edgeHex: string;
  borderHex: string;
  swatchHex: string;
  isDark: boolean;
  isPureWhite?: boolean;
}

export interface EditorialRectLike {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function createDefaultEditorialLayers(): EditorialLayerState {
  return {
    story: {
      imageUrl: '',
      imageLabel: '',
      imageElement: null,
      isLoading: false,
      error: '',
      zoom: 1.15,
      panX: 50,
      panY: 50,
      opacity: 35,
      blur: 2,
      grayscale: 65,
      blendMode: 'normal',
      colorTint: true,
    },
    backText: {
      text: '',
      style: 'solid',
      opacity: 28,
      fontSize: 190,
      color: 'auto',
      posY: 42,
    },
    finish: {
      filmGrainEnabled: false,
      filmGrainAmount: 14,
      vignetteEnabled: true,
      contactShadowEnabled: true,
    },
  };
}

function mapBlendModeToCanvasOp(mode: StoryBlendMode): GlobalCompositeOperation {
  switch (mode) {
    case 'multiply':
      return 'multiply';
    case 'screen':
      return 'screen';
    case 'overlay':
      return 'overlay';
    case 'soft-light':
      return 'soft-light';
    case 'normal':
    default:
      return 'source-over';
  }
}

/**
 * Renders the Story Background Overlay layer into an isolated offscreen canvas
 * (Zoom, Pan X/Y, Blur, Grayscale, optional Color Tint matching palette)
 * and composites it onto the destination rect with Opacity & Blend Mode.
 */
export function drawStoryBackgroundLayer(
  ctx: CanvasRenderingContext2D,
  rect: EditorialRectLike,
  story: StoryOverlaySettings,
  palette: EditorialPaletteLike
) {
  const img = story.imageElement;
  if (!img || story.opacity <= 0) return;

  const rw = Math.max(1, Math.round(rect.w));
  const rh = Math.max(1, Math.round(rect.h));
  const natW = img.naturalWidth || img.width || 1;
  const natH = img.naturalHeight || img.height || 1;

  // Render onto an isolated offscreen canvas so blur, grayscale & color tint never bleed outside the slot
  const off = document.createElement('canvas');
  off.width = rw;
  off.height = rh;
  const octx = off.getContext('2d');
  if (!octx) return;

  // Pad scale slightly when blurring so edges never shrink inward into soft halos
  const blurPadScale = story.blur > 0 ? 1 + (story.blur * 2.4) / Math.min(rw, rh) : 1;
  const baseCoverScale = Math.max(rw / natW, rh / natH);
  const effectiveScale = baseCoverScale * story.zoom * blurPadScale;

  const drawW = natW * effectiveScale;
  const drawH = natH * effectiveScale;
  const drawX = (rw - drawW) * (story.panX / 100);
  const drawY = (rh - drawH) * (story.panY / 100);

  const filterParts: string[] = [];
  if (story.blur > 0) filterParts.push(`blur(${story.blur}px)`);
  if (story.grayscale > 0) filterParts.push(`grayscale(${story.grayscale}%)`);

  octx.save();
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  if (filterParts.length > 0) {
    octx.filter = filterParts.join(' ');
  }
  octx.drawImage(img, drawX, drawY, drawW, drawH);
  octx.restore();

  // Optional Color Tint harmonizes the background story photo with the sneaker/studio palette
  if (story.colorTint && !palette.isPureWhite) {
    octx.save();
    octx.globalCompositeOperation = 'color';
    octx.globalAlpha = palette.isDark ? 0.55 : 0.65;
    octx.fillStyle = palette.swatchHex || palette.midHex;
    octx.fillRect(0, 0, rw, rh);

    octx.globalCompositeOperation = palette.isDark ? 'multiply' : 'soft-light';
    octx.globalAlpha = palette.isDark ? 0.35 : 0.28;
    octx.fillStyle = palette.midHex;
    octx.fillRect(0, 0, rw, rh);
    octx.restore();
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, story.opacity / 100));
  ctx.globalCompositeOperation = mapBlendModeToCanvasOp(story.blendMode);
  ctx.drawImage(off, rect.x, rect.y, rect.w, rect.h);
  ctx.restore();
}

/**
 * Renders the giant magazine headline typography BEHIND the cutout sneaker for 3D editorial depth.
 */
export function drawBackTextLayer(
  ctx: CanvasRenderingContext2D,
  rect: EditorialRectLike,
  backText: BackTextSettings,
  palette: EditorialPaletteLike
) {
  const text = backText.text.trim();
  if (!text || backText.opacity <= 0) return;

  const { x, y, w, h } = rect;
  // Scale font size proportionally to slot width (relative to 1200px full width)
  const scaledFontPx = Math.max(18, Math.round(backText.fontSize * (w / 1200)));
  const fillOrStrokeColor =
    backText.color === 'auto'
      ? palette.isDark
        ? '#FFFFFF'
        : '#111111'
      : backText.color;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, backText.opacity / 100));
  ctx.font = `900 ${scaledFontPx}px "Arial Black", Impact, "Kanit", system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const centerX = x + w * 0.5;
  const centerY = y + h * (backText.posY / 100);
  const maxWidth = w * 0.94;

  if (backText.style === 'outline') {
    ctx.strokeStyle = fillOrStrokeColor;
    ctx.lineWidth = Math.max(2, Math.round(scaledFontPx * 0.026));
    ctx.lineJoin = 'round';
    ctx.strokeText(text, centerX, centerY, maxWidth);
  } else {
    ctx.fillStyle = fillOrStrokeColor;
    ctx.fillText(text, centerX, centerY, maxWidth);
  }

  ctx.restore();
}

/**
 * Optional subtle studio vignette edge frame over a slot (keeps focus on the sneaker even with Story BG).
 */
export function drawSlotVignetteFinish(
  ctx: CanvasRenderingContext2D,
  rect: EditorialRectLike,
  palette: EditorialPaletteLike
) {
  const { x, y, w, h } = rect;
  ctx.save();
  const vig = ctx.createRadialGradient(
    x + w * 0.5,
    y + h * 0.48,
    Math.min(w, h) * 0.28,
    x + w * 0.5,
    y + h * 0.5,
    Math.max(w, h) * 0.74
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(
    1,
    palette.isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(17, 17, 17, 0.14)'
  );
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

// Cached deterministic 256x256 monochrome film grain tile (generated once for 60fps preview)
let cachedGrainTile: HTMLCanvasElement | null = null;

function getFilmGrainTile(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedGrainTile) return cachedGrainTile;

  const size = 256;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const ctx = tile.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  // Deterministic LCG PRNG so grain looks natural and doesn't flicker wildly on slider updates
  let seed = 133742;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 255;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  cachedGrainTile = tile;
  return tile;
}

/**
 * Applies fine organic monochrome Film Grain across the full canvas so all layers feel unified.
 */
export function drawFilmGrainFinish(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  amount: number
) {
  if (amount <= 0) return;
  const tile = getFilmGrainTile();
  if (!tile) return;

  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;

  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = Math.max(0, Math.min(0.45, (amount / 100) * 0.72));
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}
