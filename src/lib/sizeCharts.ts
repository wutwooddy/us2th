const DEFAULT_R2_MEDIA_PUBLIC_URL =
  'https://pub-4434d97127c242948ac5f2a9c1374a69.r2.dev';

export type SizeChartBrandSlug =
  | 'nike'
  | 'adidas'
  | 'new-balance'
  | 'asics'
  | 'converse'
  | 'diadora'
  | 'hoka'
  | 'mizuno'
  | 'salomon'
  | 'vans'
  | 'puma'
  | 'reebok'
  | 'on'
  | 'timberland'
  | 'keen'
  | 'crocs'
  | 'birkenstock';

export interface BrandSizeChartEntry {
  slug: SizeChartBrandSlug;
  brandName: string;
  r2Key: string;
  url: string;
  /** Whether the WebP chart file is confirmed to exist in Cloudflare R2 `size-charts/` */
  available: boolean;
  pattern: RegExp;
}

export function getSizeChartsBaseUrl(): string {
  const publicBase = (
    process.env.NEXT_PUBLIC_R2_PUBLIC_URL || DEFAULT_R2_MEDIA_PUBLIC_URL
  )
    .trim()
    .replace(/\/+$/, '');
  return `${publicBase}/size-charts`;
}

export function buildBrandSizeChartUrl(slug: string): string {
  return `${getSizeChartsBaseUrl()}/${slug}.webp`;
}

/**
 * Canonical brand size chart definitions stored on Cloudflare R2 (us2th-media/size-charts/<slug>.webp).
 * Brands with `available: false` are recognized in the catalog & R2 Storage Panel,
 * but synchronous `detectBrandSizeChartUrl()` safely returns `null` until their R2 file is uploaded.
 */
export const SIZE_CHART_BRANDS: readonly BrandSizeChartEntry[] = [
  {
    slug: 'new-balance',
    brandName: 'New Balance',
    r2Key: 'size-charts/new-balance.webp',
    url: buildBrandSizeChartUrl('new-balance'),
    available: true,
    pattern: /\bnew\s*balance\b|\bnewbalance\b|\bnb\s*\d{3,4}[a-z0-9]*\b|นิว\s*บาลานซ์/i,
  },
  {
    slug: 'on',
    brandName: 'On Running',
    r2Key: 'size-charts/on.webp',
    url: buildBrandSizeChartUrl('on'),
    available: true,
    pattern:
      /\bon\s+running\b|\bon\s+cloud[a-z0-9]*\b|\bcloud(?:monster|tilt|surfer|vista|nova|stratus|runner|boom|swift|flow|ultra|horizon|eclipse|pulse|away|rock)\b|\bcloud\s+[56]\b|\broger\s+pro\b/i,
  },
  {
    slug: 'asics',
    brandName: 'ASICS',
    r2Key: 'size-charts/asics.webp',
    url: buildBrandSizeChartUrl('asics'),
    available: true,
    pattern:
      /\basics\b|\bgel[\s-]*(?:kayano|nyc|1130|nimbus|quantum|lyte|ds|sonoma|venture|cumulus|teremoa|kinetic)\b|เอสิค|เอสิกส์/i,
  },
  {
    slug: 'nike',
    brandName: 'Nike / Jordan',
    r2Key: 'size-charts/nike.webp',
    url: buildBrandSizeChartUrl('nike'),
    available: true,
    pattern:
      /\bnike\b|\bair\s*jordan\b|\bjordan\b|\bair\s*force\b|\bair\s*max\b|\bdunk\s*(?:low|high|sb)\b|\bsb\s*dunk\b|ไนกี้|จอร์แดน/i,
  },
  {
    slug: 'adidas',
    brandName: 'Adidas',
    r2Key: 'size-charts/adidas.webp',
    url: buildBrandSizeChartUrl('adidas'),
    available: true,
    pattern: /\badidas\b|\byeezy\b|\badizero\b|อาดิดาส/i,
  },
  {
    slug: 'converse',
    brandName: 'Converse',
    r2Key: 'size-charts/converse.webp',
    url: buildBrandSizeChartUrl('converse'),
    available: true,
    pattern: /\bconverse\b|\bchuck\s*(?:70|taylor)\b|คอนเวิร์ส/i,
  },
  {
    slug: 'diadora',
    brandName: 'Diadora',
    r2Key: 'size-charts/diadora.webp',
    url: buildBrandSizeChartUrl('diadora'),
    available: true,
    pattern: /\bdiadora\b|เดียโดร่า/i,
  },
  {
    slug: 'hoka',
    brandName: 'Hoka',
    r2Key: 'size-charts/hoka.webp',
    url: buildBrandSizeChartUrl('hoka'),
    available: true,
    pattern: /\bhoka\b|โฮก้า/i,
  },
  {
    slug: 'mizuno',
    brandName: 'Mizuno',
    r2Key: 'size-charts/mizuno.webp',
    url: buildBrandSizeChartUrl('mizuno'),
    available: true,
    pattern: /\bmizuno\b|มิซูโน่/i,
  },
  {
    slug: 'salomon',
    brandName: 'Salomon',
    r2Key: 'size-charts/salomon.webp',
    url: buildBrandSizeChartUrl('salomon'),
    available: true,
    pattern: /\bsalomon\b|ซาโลมอน/i,
  },
  {
    slug: 'vans',
    brandName: 'Vans',
    r2Key: 'size-charts/vans.webp',
    url: buildBrandSizeChartUrl('vans'),
    available: true,
    pattern: /\bvans\b|แวนส์/i,
  },
  {
    slug: 'puma',
    brandName: 'Puma',
    r2Key: 'size-charts/puma.webp',
    url: buildBrandSizeChartUrl('puma'),
    available: true,
    pattern: /\bpuma\b|พูม่า/i,
  },
  {
    slug: 'reebok',
    brandName: 'Reebok',
    r2Key: 'size-charts/reebok.webp',
    url: buildBrandSizeChartUrl('reebok'),
    available: true,
    pattern: /\breebok\b|รีบอค/i,
  },
  {
    slug: 'timberland',
    brandName: 'Timberland',
    r2Key: 'size-charts/timberland.webp',
    url: buildBrandSizeChartUrl('timberland'),
    available: false,
    pattern: /\btimberland\b|ทิมเบอร์แลนด์/i,
  },
  {
    slug: 'keen',
    brandName: 'KEEN',
    r2Key: 'size-charts/keen.webp',
    url: buildBrandSizeChartUrl('keen'),
    available: false,
    pattern: /\bkeen\b|คีน/i,
  },
  {
    slug: 'crocs',
    brandName: 'Crocs',
    r2Key: 'size-charts/crocs.webp',
    url: buildBrandSizeChartUrl('crocs'),
    available: false,
    pattern: /\bcrocs\b|คร็อกส์|คร็อคส์/i,
  },
  {
    slug: 'birkenstock',
    brandName: 'Birkenstock',
    r2Key: 'size-charts/birkenstock.webp',
    url: buildBrandSizeChartUrl('birkenstock'),
    available: false,
    pattern: /\bbirkenstock\b|เบอร์เคนสต็อก|เบอร์เคนสต๊อก/i,
  },
] as const;

export const BRAND_SIZE_CHART_URLS: Record<SizeChartBrandSlug, string | null> = {
  nike: buildBrandSizeChartUrl('nike'),
  adidas: buildBrandSizeChartUrl('adidas'),
  'new-balance': buildBrandSizeChartUrl('new-balance'),
  asics: buildBrandSizeChartUrl('asics'),
  converse: buildBrandSizeChartUrl('converse'),
  diadora: buildBrandSizeChartUrl('diadora'),
  hoka: buildBrandSizeChartUrl('hoka'),
  mizuno: buildBrandSizeChartUrl('mizuno'),
  salomon: buildBrandSizeChartUrl('salomon'),
  vans: buildBrandSizeChartUrl('vans'),
  puma: buildBrandSizeChartUrl('puma'),
  reebok: buildBrandSizeChartUrl('reebok'),
  on: buildBrandSizeChartUrl('on'),
  timberland: null,
  keen: null,
  crocs: null,
  birkenstock: null,
};

export const SIZE_CHART_R2_KEYS: ReadonlySet<string> = new Set(
  SIZE_CHART_BRANDS.map((entry) => entry.r2Key)
);

export function getBrandSizeChartUrl(slug: SizeChartBrandSlug): string | null {
  return BRAND_SIZE_CHART_URLS[slug];
}

/**
 * Detects a known footwear brand from a product/deal title.
 * By default (`includeUnavailable = false`), returns `null` if the brand does not yet have a chart file on R2.
 */
export function detectBrandSizeChart(
  title: string | null | undefined,
  options: { includeUnavailable?: boolean } = {}
): Pick<BrandSizeChartEntry, 'slug' | 'brandName' | 'url' | 'available'> | null {
  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  if (!cleanTitle) return null;

  for (const entry of SIZE_CHART_BRANDS) {
    if (entry.pattern.test(cleanTitle)) {
      if (!entry.available && !options.includeUnavailable) {
        return null;
      }
      return {
        slug: entry.slug,
        brandName: entry.brandName,
        url: entry.url,
        available: entry.available,
      };
    }
  }

  return null;
}

/**
 * Detects a known footwear brand from a product/deal title and returns its Cloudflare R2 size chart URL.
 * Returns `null` if the brand is unknown or does not yet have a chart uploaded to R2 (prevents broken links).
 */
export function detectBrandSizeChartUrl(
  title: string | null | undefined
): string | null {
  return detectBrandSizeChart(title)?.url ?? null;
}

/**
 * Server-side async variant: if a recognized brand is marked `available: false` in the static catalog
 * (e.g. Timberland, KEEN, Crocs, Birkenstock), verifies via a fast HEAD request whether
 * `size-charts/<slug>.webp` has already been uploaded to R2. Returns `null` on 404 or timeout.
 */
export async function detectBrandSizeChartUrlWithLiveCheck(
  title: string | null | undefined
): Promise<string | null> {
  const match = detectBrandSizeChart(title, { includeUnavailable: true });
  if (!match) return null;
  if (match.available) return match.url;

  try {
    const res = await fetch(match.url, {
      method: 'HEAD',
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    });
    return res.ok ? match.url : null;
  } catch {
    return null;
  }
}

/**
 * Resolves the size chart URL for a deal:
 * 1. Uses explicit `deal.size_chart_url` when specified
 * 2. Otherwise falls back to automatic brand detection from `deal.title`
 */
export function resolveDealSizeChartUrl(deal: {
  title: string;
  size_chart_url?: string | null;
}): string | null {
  const explicitUrl =
    typeof deal.size_chart_url === 'string' ? deal.size_chart_url.trim() : '';
  if (explicitUrl) return explicitUrl;
  return detectBrandSizeChartUrl(deal.title);
}
