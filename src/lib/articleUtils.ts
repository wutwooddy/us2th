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
