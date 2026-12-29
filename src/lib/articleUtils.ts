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

const EXPLICIT_CREDIT_PREFIX_REGEX =
  /^(?:photos?\s*[:：]|images?\s*[:：]|cr(?:\.|\s*[:：]|\s+)|credit\s*[:：]?)\s*(.+)$/i;

/**
 * Strips Markdown links and HTML tags so image credits always render as plain text without links.
 */
function stripLinksToPlainText(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks whether a single line/segment starts with a recognized image credit prefix
 * (Photo:, Photos:, Image:, Images:, legacy Cr. / Cr:, or Credit:).
 */
export function hasImageCreditPrefix(raw?: string | null): boolean {
  if (!raw) return false;
  return EXPLICIT_CREDIT_PREFIX_REGEX.test(raw.trim());
}

/**
 * Normalizes any image credit string (including legacy `Cr.` or bare source names from DB)
 * into clean magazine-standard plain text (`Photo:` / `Photos:` / `Image:` / `Images:`), with no links.
 *
 * Examples:
 * - "Photo: @username"        -> "Photo: @username"
 * - "Photos: @username"       -> "Photos: @username"
 * - "Image: Brand"            -> "Image: Brand"
 * - "Images: Brand"           -> "Images: Brand"
 * - "Image: Via Social Media" -> "Image: Via Social Media"
 * - "Cr. Hypebeast"           -> "Image: Hypebeast"
 * - "Cr. @sneakernews"        -> "Photo: @sneakernews"
 * - "Nike"                    -> "Image: Nike"
 * - "@username"               -> "Photo: @username"
 */
export function formatImageCredit(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const plain = stripLinksToPlainText(raw);
  if (!plain) return '';

  const photoMatch = plain.match(/^(photos?)\s*[:：]\s*(.+)$/i);
  if (photoMatch) {
    const label = photoMatch[1].toLowerCase() === 'photos' ? 'Photos' : 'Photo';
    const body = photoMatch[2].trim();
    return body ? `${label}: ${body}` : '';
  }

  const imageMatch = plain.match(/^(images?)\s*[:：]\s*(.+)$/i);
  if (imageMatch) {
    const label = imageMatch[1].toLowerCase() === 'images' ? 'Images' : 'Image';
    const body = imageMatch[2].trim();
    return body ? `${label}: ${body}` : '';
  }

  const legacyMatch = plain.match(/^(?:cr(?:\.|\s*[:：]|\s+)|credit\s*[:：]?)\s*(.+)$/i);
  if (legacyMatch) {
    const body = legacyMatch[1].trim();
    if (!body) return '';
    // Handle nested prefix like "Cr. Photo: @user" or "Cr. Images: Brand"
    if (/^(?:photos?|images?)\s*[:：]/i.test(body)) {
      return formatImageCredit(body);
    }
    return body.startsWith('@') ? `Photo: ${body}` : `Image: ${body}`;
  }

  return plain.startsWith('@') ? `Photo: ${plain}` : `Image: ${plain}`;
}

/**
 * Splits a Markdown image alt string (after layout tokens have been removed)
 * into distinct `caption` and magazine-formatted `credit` strings.
 */
export function splitCaptionAndCredit(rawAlt: string): {
  caption: string;
  credit: string;
} {
  const trimmed = rawAlt.trim();
  if (!trimmed || trimmed.toLowerCase() === 'image') {
    return { caption: '', credit: '' };
  }

  // 1. Pipe-separated caption + credit: "Caption text | Photo: @user" or "Caption | Cr. Brand"
  const pipeParts = trimmed
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);
  if (pipeParts.length >= 2) {
    const lastPart = pipeParts[pipeParts.length - 1];
    if (hasImageCreditPrefix(lastPart)) {
      const captionRaw = pipeParts.slice(0, -1).join(' | ').trim();
      return {
        caption: captionRaw.toLowerCase() === 'image' ? '' : captionRaw,
        credit: formatImageCredit(lastPart),
      };
    }
  }

  // 2. Credit-only alt text: "Photo: @user", "Images: Brand", "Cr. Hypebeast"
  if (hasImageCreditPrefix(trimmed)) {
    return {
      caption: '',
      credit: formatImageCredit(trimmed),
    };
  }

  // 3. Parenthesized trailing credit: "Caption (Cr. Hypebeast)" or "Caption (Photos: @user)"
  const parenMatch = trimmed.match(
    /^(.*?)\s*\(((?:photos?\s*[:：]|images?\s*[:：]|cr(?:\.|\s*[:：]|\s+)|credit\s*[:：]?)\s*[^)]+)\)\s*$/i
  );
  if (parenMatch) {
    const captionRaw = parenMatch[1].trim();
    return {
      caption: captionRaw.toLowerCase() === 'image' ? '' : captionRaw,
      credit: formatImageCredit(parenMatch[2]),
    };
  }

  // 4. Delimited trailing credit: "Caption — Photo: @user", "Caption - Cr. Brand", "Caption / Images: Brand"
  const sepMatch = trimmed.match(
    /^(.*?)\s*(?:—|–|\/|\s-\s)\s*((?:photos?\s*[:：]|images?\s*[:：]|cr(?:\.|\s*[:：]|\s+)|credit\s*[:：]?)\s*.+)$/i
  );
  if (sepMatch) {
    const captionRaw = sepMatch[1].trim();
    return {
      caption: captionRaw.toLowerCase() === 'image' ? '' : captionRaw,
      credit: formatImageCredit(sepMatch[2]),
    };
  }

  return { caption: trimmed, credit: '' };
}
