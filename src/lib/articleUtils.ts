export const JOURNAL_CATEGORIES = [
  'FOOTWEAR',
  'DROP',
  'STREETWEAR',
  'SIZE GUIDE',
  'COLLECTIBLES',
] as const;

export type JournalCategory = (typeof JOURNAL_CATEGORIES)[number];

const CATEGORY_MAP: Record<string, JournalCategory> = {
  FOOTWEAR: 'FOOTWEAR',
  SNEAKERS: 'FOOTWEAR',
  'SNEAKER NEWS': 'FOOTWEAR',
  DROP: 'DROP',
  DROPS: 'DROP',
  'RELEASE REPORT': 'DROP',
  RELEASES: 'DROP',
  STREETWEAR: 'STREETWEAR',
  'STREET CULTURE': 'STREETWEAR',
  FASHION: 'STREETWEAR',
  'SIZE GUIDE': 'SIZE GUIDE',
  'SOURCING GUIDE': 'SIZE GUIDE',
  'AUTHENTIC TIPS': 'SIZE GUIDE',
  'SMART SHOPPING': 'SIZE GUIDE',
  COLLECTIBLES: 'COLLECTIBLES',
  'ART TOY': 'COLLECTIBLES',
};

export function normalizeCategoryTag(category?: string | null): string {
  if (!category) return 'FOOTWEAR';
  const cleaned = category.trim().toUpperCase();
  if (!cleaned) return 'FOOTWEAR';
  return CATEGORY_MAP[cleaned] || cleaned;
}

export function formatThaiArticleDate(
  dateStr?: string | null,
  fallback?: string
): string {
  if (!dateStr) return fallback || '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return fallback || '';
  const day = date.getDate();
  const thaiMonthsShort = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  const month = thaiMonthsShort[date.getMonth()];
  const year = date.getFullYear() + 543;
  return `${day} ${month} ${year}`;
}

export type ArticleStatus = 'draft' | 'published';

export function normalizeArticleStatus(status?: string | null): ArticleStatus {
  if (!status) return 'published';
  return status.trim().toLowerCase() === 'draft' ? 'draft' : 'published';
}

export function isArticlePublished(article?: { status?: string | null } | null): boolean {
  if (!article) return false;
  return normalizeArticleStatus(article.status) === 'published';
}

export function toBasicSlug(input: string, maxLength = 48): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, maxLength)
    .replace(/-$/g, '');
}

export const ARTICLE_PLACEMENTS = [
  'hero_slide',
  'dark_band',
  'latest',
  'standard',
] as const;

export type ArticlePlacement = (typeof ARTICLE_PLACEMENTS)[number];

export const ARTICLE_PLACEMENT_OPTIONS: Array<{
  value: ArticlePlacement;
  label: string;
  shortLabel: string;
}> = [
  {
    value: 'standard',
    label: 'standard — ฟีดข่าวทั่วไป (ค่าเริ่มต้น)',
    shortLabel: 'STANDARD',
  },
  {
    value: 'hero_slide',
    label: 'hero_slide — ไฮไลต์บนสุด (สไลด์สูงสุด 3 เรื่อง)',
    shortLabel: 'HERO SLIDE',
  },
  {
    value: 'latest',
    label: 'latest — รายการข่าวล่าสุดด้านขวา (Compact List)',
    shortLabel: 'LATEST',
  },
  {
    value: 'dark_band',
    label: 'dark_band — โซนพื้นสีดำเต็มความกว้าง (4 คอลัมน์)',
    shortLabel: 'DARK BAND',
  },
];

export function normalizeArticlePlacement(placement?: string | null): ArticlePlacement {
  const cleaned = (placement || '').trim().toLowerCase();
  if (cleaned === 'hero_slide' || cleaned === 'dark_band' || cleaned === 'latest') {
    return cleaned;
  }
  return 'standard';
}

export function normalizeSortOrder(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.floor(num);
}

/**
 * Sorts articles by explicit positive sort_order ascending (1, 2, 3...),
 * followed by default/unranked items (0) ordered by newest created_at descending.
 */
export function sortArticlesByPlacementOrder<
  T extends { sort_order?: number | null; created_at?: string | null }
>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const orderA = normalizeSortOrder(a.sort_order);
    const orderB = normalizeSortOrder(b.sort_order);
    const hasExplicitA = orderA > 0;
    const hasExplicitB = orderB > 0;

    if (hasExplicitA && hasExplicitB && orderA !== orderB) {
      return orderA - orderB;
    }
    if (hasExplicitA && !hasExplicitB) return -1;
    if (!hasExplicitA && hasExplicitB) return 1;

    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return timeB - timeA;
  });
}
