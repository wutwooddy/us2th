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

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

const THAI_MONTHS_SHORT = [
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
] as const;

export function formatThaiArticleDate(
  dateStr?: string | null,
  fallback?: string
): string {
  if (!dateStr) return fallback || '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return fallback || '';
  const bkk = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  const day = bkk.getUTCDate();
  const month = THAI_MONTHS_SHORT[bkk.getUTCMonth()];
  const year = bkk.getUTCFullYear() + 543;
  return `${day} ${month} ${year}`;
}

export function formatThaiDateTime(
  dateStr?: string | null,
  fallback = ''
): string {
  if (!dateStr) return fallback;
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return fallback;
  const bkk = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  const day = bkk.getUTCDate();
  const month = THAI_MONTHS_SHORT[bkk.getUTCMonth()];
  const year = bkk.getUTCFullYear() + 543;
  const hours = String(bkk.getUTCHours()).padStart(2, '0');
  const minutes = String(bkk.getUTCMinutes()).padStart(2, '0');
  return `${day} ${month} ${year} เวลา ${hours}:${minutes} น.`;
}

/**
 * Converts an ISO timestamp into a `datetime-local` input value (`YYYY-MM-DDTHH:mm`)
 * expressed in Asia/Bangkok time (UTC+7).
 */
export function toBangkokDateTimeLocalInput(dateStr?: string | null): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  const bkk = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  const yyyy = String(bkk.getUTCFullYear()).padStart(4, '0');
  const mm = String(bkk.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(bkk.getUTCDate()).padStart(2, '0');
  const hh = String(bkk.getUTCHours()).padStart(2, '0');
  const mi = String(bkk.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
}

/**
 * Parses a `datetime-local` string (interpreted as Asia/Bangkok UTC+7) or full ISO string
 * into a normalized UTC ISO string. Returns `value: null` when empty/cleared.
 */
export function parsePublishedAtInput(raw: unknown): {
  value: string | null;
  error?: string;
} {
  if (raw === null || raw === undefined) {
    return { value: null };
  }
  const trimmed = String(raw).trim();
  if (!trimmed) {
    return { value: null };
  }

  const localMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/
  );
  if (localMatch) {
    const [, y, m, d, hh, mi, ss] = localMatch;
    const parsed = new Date(`${y}-${m}-${d}T${hh}:${mi}:${ss || '00'}+07:00`);
    if (Number.isNaN(parsed.getTime())) {
      return { value: null, error: 'รูปแบบวัน-เวลาเผยแพร่ (published_at) ไม่ถูกต้อง' };
    }
    return { value: parsed.toISOString() };
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return { value: null, error: 'รูปแบบวัน-เวลาเผยแพร่ (published_at) ไม่ถูกต้อง' };
  }
  return { value: parsed.toISOString() };
}

export type ArticleStatus = 'draft' | 'published';
export type ArticleDisplayState = 'draft' | 'scheduled' | 'published';

export function normalizeArticleStatus(status?: string | null): ArticleStatus {
  if (!status) return 'published';
  return status.trim().toLowerCase() === 'draft' ? 'draft' : 'published';
}

export function isArticleScheduled(
  article?: { status?: string | null; published_at?: string | null } | null,
  nowMs: number = Date.now()
): boolean {
  if (!article) return false;
  if (normalizeArticleStatus(article.status) !== 'published') return false;
  if (!article.published_at) return false;
  const publishedMs = new Date(article.published_at).getTime();
  if (Number.isNaN(publishedMs)) return false;
  return publishedMs > nowMs;
}

export function isArticlePublished(
  article?: { status?: string | null; published_at?: string | null } | null,
  nowMs: number = Date.now()
): boolean {
  if (!article) return false;
  if (normalizeArticleStatus(article.status) !== 'published') return false;
  if (!article.published_at) return true;
  const publishedMs = new Date(article.published_at).getTime();
  if (Number.isNaN(publishedMs)) return true;
  return publishedMs <= nowMs;
}

export function getArticleDisplayState(
  article?: { status?: string | null; published_at?: string | null } | null,
  nowMs: number = Date.now()
): ArticleDisplayState {
  if (!article || normalizeArticleStatus(article.status) === 'draft') {
    return 'draft';
  }
  return isArticleScheduled(article, nowMs) ? 'scheduled' : 'published';
}

export function getArticleEffectiveDate(
  article?: { published_at?: string | null; created_at?: string | null } | null
): string | null {
  return article?.published_at || article?.created_at || null;
}

export function sortArticlesByEffectiveDate<
  T extends { published_at?: string | null; created_at?: string | null }
>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const rawA = getArticleEffectiveDate(a);
    const rawB = getArticleEffectiveDate(b);
    const timeA = rawA ? new Date(rawA).getTime() : 0;
    const timeB = rawB ? new Date(rawB).getTime() : 0;
    return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
  });
}

export function isMissingScheduleColumnError(
  error?: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /published_at|status|column|schema cache/i.test(error.message || '')
  );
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
 * followed by default/unranked items (0) ordered by newest effective publish date descending.
 */
export function sortArticlesByPlacementOrder<
  T extends {
    sort_order?: number | null;
    published_at?: string | null;
    created_at?: string | null;
  }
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

    const rawA = getArticleEffectiveDate(a);
    const rawB = getArticleEffectiveDate(b);
    const timeA = rawA ? new Date(rawA).getTime() : 0;
    const timeB = rawB ? new Date(rawB).getTime() : 0;
    return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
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
