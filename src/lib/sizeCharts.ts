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
  | 'on';

export interface BrandSizeChartEntry {
  slug: SizeChartBrandSlug;
  brandName: string;
  r2Key: string;
  url: string;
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

function buildBrandSizeChartUrl(slug: SizeChartBrandSlug): string {
  return `${getSizeChartsBaseUrl()}/${slug}.webp`;
}

/**
 * Canonical brand size chart definitions stored on Cloudflare R2 (us2th-media/size-charts/<slug>.webp).
 * Ordered cleanly with explicit multi-word & brand-name regex patterns to avoid false positives.
 */
export const SIZE_CHART_BRANDS: readonly BrandSizeChartEntry[] = [
  {
    slug: 'new-balance',
    brandName: 'New Balance',
    r2Key: 'size-charts/new-balance.webp',
    url: buildBrandSizeChartUrl('new-balance'),
    pattern: /\bnew\s*balance\b|\bnewbalance\b|\bnb\s*\d{3,4}[a-z0-9]*\b|นิว\s*บาลานซ์/i,
  },
  {
    slug: 'on',
    brandName: 'On Running',
    r2Key: 'size-charts/on.webp',
    url: buildBrandSizeChartUrl('on'),
    pattern:
      /\bon\s+running\b|\bon\s+cloud[a-z0-9]*\b|\bcloud(?:monster|tilt|surfer|vista|nova|stratus|runner|boom|swift|flow|ultra|horizon|eclipse|pulse|away|rock)\b|\bcloud\s+[56]\b|\broger\s+pro\b/i,
  },
  {
    slug: 'asics',
    brandName: 'ASICS',
    r2Key: 'size-charts/asics.webp',
    url: buildBrandSizeChartUrl('asics'),
    pattern:
      /\basics\b|\bgel[\s-]*(?:kayano|nyc|1130|nimbus|quantum|lyte|ds|sonoma|venture|cumulus|teremoa|kinetic)\b|เอสิค|เอสิกส์/i,
  },
  {
    slug: 'nike',
    brandName: 'Nike / Jordan',
    r2Key: 'size-charts/nike.webp',
    url: buildBrandSizeChartUrl('nike'),
    pattern:
      /\bnike\b|\bair\s*jordan\b|\bjordan\b|\bair\s*force\b|\bair\s*max\b|\bdunk\s*(?:low|high|sb)\b|\bsb\s*dunk\b|ไนกี้|จอร์แดน/i,
  },
  {
    slug: 'adidas',
    brandName: 'Adidas',
    r2Key: 'size-charts/adidas.webp',
    url: buildBrandSizeChartUrl('adidas'),
    pattern: /\badidas\b|\byeezy\b|\badizero\b|อาดิดาส/i,
  },
  {
    slug: 'converse',
    brandName: 'Converse',
    r2Key: 'size-charts/converse.webp',
    url: buildBrandSizeChartUrl('converse'),
    pattern: /\bconverse\b|\bchuck\s*(?:70|taylor)\b|คอนเวิร์ส/i,
  },
  {
    slug: 'diadora',
    brandName: 'Diadora',
    r2Key: 'size-charts/diadora.webp',
    url: buildBrandSizeChartUrl('diadora'),
    pattern: /\bdiadora\b|เดียโดร่า/i,
  },
  {
    slug: 'hoka',
    brandName: 'Hoka',
    r2Key: 'size-charts/hoka.webp',
    url: buildBrandSizeChartUrl('hoka'),
    pattern: /\bhoka\b|โฮก้า/i,
  },
  {
    slug: 'mizuno',
    brandName: 'Mizuno',
    r2Key: 'size-charts/mizuno.webp',
    url: buildBrandSizeChartUrl('mizuno'),
    pattern: /\bmizuno\b|มิซูโน่/i,
  },
  {
    slug: 'salomon',
    brandName: 'Salomon',
    r2Key: 'size-charts/salomon.webp',
    url: buildBrandSizeChartUrl('salomon'),
    pattern: /\bsalomon\b|ซาโลมอน/i,
  },
  {
    slug: 'vans',
    brandName: 'Vans',
    r2Key: 'size-charts/vans.webp',
    url: buildBrandSizeChartUrl('vans'),
    pattern: /\bvans\b|แวนส์/i,
  },
  {
    slug: 'puma',
    brandName: 'Puma',
    r2Key: 'size-charts/puma.webp',
    url: buildBrandSizeChartUrl('puma'),
    pattern: /\bpuma\b|พูม่า/i,
  },
  {
    slug: 'reebok',
    brandName: 'Reebok',
    r2Key: 'size-charts/reebok.webp',
    url: buildBrandSizeChartUrl('reebok'),
    pattern: /\breebok\b|รีบอค/i,
  },
] as const;

export const BRAND_SIZE_CHART_URLS: Record<SizeChartBrandSlug, string> = {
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
};

export const SIZE_CHART_R2_KEYS: ReadonlySet<string> = new Set(
  SIZE_CHART_BRANDS.map((entry) => entry.r2Key)
);

export function getBrandSizeChartUrl(slug: SizeChartBrandSlug): string {
  return BRAND_SIZE_CHART_URLS[slug];
}

/**
 * Detects a known footwear brand from a product/deal title and returns its R2 size chart entry.
 */
export function detectBrandSizeChart(
  title: string | null | undefined
): Pick<BrandSizeChartEntry, 'slug' | 'brandName' | 'url'> | null {
  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  if (!cleanTitle) return null;

  for (const entry of SIZE_CHART_BRANDS) {
    if (entry.pattern.test(cleanTitle)) {
      return {
        slug: entry.slug,
        brandName: entry.brandName,
        url: entry.url,
      };
    }
  }

  return null;
}

/**
 * Detects a known footwear brand from a product/deal title and returns its Cloudflare R2 size chart URL.
 * Example: "Kiko Kostadinov x ASICS GEL-DS Trainer 14" -> ".../size-charts/asics.webp"
 */
export function detectBrandSizeChartUrl(
  title: string | null | undefined
): string | null {
  return detectBrandSizeChart(title)?.url ?? null;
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
