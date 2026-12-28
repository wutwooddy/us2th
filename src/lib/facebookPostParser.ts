export interface ParsedFacebookPost {
  title: string;
  slug: string;
  tags: string[];
  content: string;
  excerpt: string;
}

const THAI_TERM_MAP: Array<[RegExp, string]> = [
  [/รองเท้าผ้าใบ|สนีกเกอร์/g, ' sneakers '],
  [/รองเท้า/g, ' shoes '],
  [/ไซส์ใหญ่/g, ' big size '],
  [/เสื้อผ้า|เสื้อยืด|เสื้อ/g, ' streetwear '],
  [/หมวก/g, ' cap '],
  [/กระเป๋า/g, ' bag '],
  [/พรีออเดอร์|พรีออร์เดอร์/g, ' preorder '],
  [/ของแท้/g, ' authentic '],
  [/รีวิว/g, ' review '],
  [/ข่าว|อัปเดต|อัพเดท/g, ' news '],
  [/ลดราคา|โปรโมชั่น|โปรเด็ด|ดีล/g, ' deal '],
  [/รุ่นใหม่|เปิดตัว/g, ' new release '],
  [/ลิมิเต็ด|หายาก/g, ' limited '],
  [/อเมริกา/g, ' usa '],
  [/ญี่ปุ่น/g, ' japan '],
  [/ของสะสม/g, ' collectibles '],
  [/ตารางไซส์|เช็คไซส์/g, ' size guide '],
  [/สีใหม่/g, ' new colorway '],
];

const THAI_CHAR_MAP: Record<string, string> = {
  'ก': 'k',
  'ข': 'kh',
  'ฃ': 'kh',
  'ค': 'kh',
  'ฅ': 'kh',
  'ฆ': 'kh',
  'ง': 'ng',
  'จ': 'j',
  'ฉ': 'ch',
  'ช': 'ch',
  'ซ': 's',
  'ฌ': 'ch',
  'ญ': 'y',
  'ฎ': 'd',
  'ฏ': 't',
  'ฐ': 'th',
  'ฑ': 'th',
  'ฒ': 'th',
  'ณ': 'n',
  'ด': 'd',
  'ต': 't',
  'ถ': 'th',
  'ท': 'th',
  'ธ': 'th',
  'น': 'n',
  'บ': 'b',
  'ป': 'p',
  'ผ': 'ph',
  'ฝ': 'f',
  'พ': 'ph',
  'ฟ': 'f',
  'ภ': 'ph',
  'ม': 'm',
  'ย': 'y',
  'ร': 'r',
  'ล': 'l',
  'ว': 'w',
  'ศ': 's',
  'ษ': 's',
  'ส': 's',
  'ห': 'h',
  'ฬ': 'l',
  'อ': 'o',
  'ฮ': 'h',
  'ะ': 'a',
  'า': 'a',
  'ิ': 'i',
  'ี': 'i',
  'ึ': 'ue',
  'ื': 'ue',
  'ุ': 'u',
  'ู': 'u',
  'เ': 'e',
  'แ': 'ae',
  'โ': 'o',
  'ใ': 'ai',
  'ไ': 'ai',
  'ั': 'a',
  'ำ': 'am',
  'ฤ': 'rue',
  '๐': '0',
  '๑': '1',
  '๒': '2',
  '๓': '3',
  '๔': '4',
  '๕': '5',
  '๖': '6',
  '๗': '7',
  '๘': '8',
  '๙': '9',
};

function slugifyAscii(text: string, maxLength = 56): string {
  return text
    .normalize('NFKD')
    .replace(/&/g, ' and ')
    .replace(/\+/g, ' plus ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/, '');
}

function romanizeThaiFallback(text: string): string {
  let replaced = text;
  for (const [pattern, replacement] of THAI_TERM_MAP) {
    replaced = replaced.replace(pattern, replacement);
  }

  let out = '';
  for (const ch of replaced) {
    if (/[a-zA-Z0-9\s-]/.test(ch)) {
      out += ch;
    } else if (THAI_CHAR_MAP[ch]) {
      out += THAI_CHAR_MAP[ch];
    } else {
      out += ' ';
    }
  }
  return out;
}

/**
 * Generates an English/ASCII lowercase hyphen-separated URL slug from a title
 * (and optional fallback tags/content when title has no English words).
 */
export function generateEnglishSlug(
  title: string,
  options?: { tags?: string[]; fallbackText?: string; maxLength?: number }
): string {
  const maxLength = options?.maxLength ?? 56;

  // 1. Prefer direct English/alphanumeric words from the title (most sneaker/streetwear posts contain brand & model)
  const directTitleSlug = slugifyAscii(title, maxLength);
  if (directTitleSlug.length >= 3 && /[a-z]/.test(directTitleSlug)) {
    return directTitleSlug;
  }

  // 2. Try mapping known Thai sneaker/streetwear terms + English words in title
  let keywordEnriched = title;
  for (const [pattern, replacement] of THAI_TERM_MAP) {
    keywordEnriched = keywordEnriched.replace(pattern, replacement);
  }
  const keywordSlug = slugifyAscii(keywordEnriched, maxLength);
  if (keywordSlug.length >= 3 && /[a-z]/.test(keywordSlug)) {
    return keywordSlug;
  }

  // 3. Check English hashtags or fallback content
  if (options?.tags && options.tags.length > 0) {
    const tagSlug = slugifyAscii(options.tags.join(' '), maxLength);
    if (tagSlug.length >= 3 && /[a-z]/.test(tagSlug)) {
      return tagSlug;
    }
  }

  if (options?.fallbackText) {
    const bodySlug = slugifyAscii(options.fallbackText.slice(0, 200), maxLength);
    if (bodySlug.length >= 3 && /[a-z]/.test(bodySlug)) {
      return bodySlug;
    }
  }

  // 4. Transliterate Thai characters into clean lowercase ASCII
  const romanizedSlug = slugifyAscii(romanizeThaiFallback(title), maxLength);
  if (romanizedSlug.length >= 3) {
    return romanizedSlug;
  }

  // 5. Guaranteed non-empty fallback
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `us2th-post-${today}`;
}

export function normalizeTagToken(tag: string): string {
  return tag.trim().replace(/^#+/, '').replace(/\s+/g, '');
}

const HASHTAG_REGEX = /#([\p{L}\p{M}\p{N}_-]+)/gu;

function extractTagsFromText(text: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const match of text.matchAll(HASHTAG_REGEX)) {
    const raw = normalizeTagToken(match[1] || '');
    if (!raw) continue;
    const key = raw.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      tags.push(raw);
    }
  }
  return tags;
}

function stripHashtagsFromLine(line: string): string {
  return line
    .replace(HASHTAG_REGEX, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trimEnd();
}

function buildAutoExcerpt(content: string, title: string): string {
  const plainLines = content
    .split('\n')
    .map((l) =>
      l
        .replace(/^#{1,6}\s+/, '')
        .replace(/\*\*/g, '')
        .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .trim()
    )
    .filter(Boolean);

  const joined = plainLines.join(' ').replace(/\s+/g, ' ').trim();
  const source = joined || title.trim();
  if (source.length <= 165) return source;
  return `${source.slice(0, 162).trimEnd()}...`;
}

/**
 * Parses a pasted Facebook post into structured article fields:
 * - title: first non-empty line
 * - slug: automatic lowercase hyphen-separated English URL slug
 * - tags: all #hashtags extracted (without leading '#') and removed from main content
 * - content: remaining text preserving original line breaks and paragraph spacing
 * - excerpt: short 1-2 sentence summary for SEO / cards
 */
export function parseFacebookPost(rawText: string): ParsedFacebookPost {
  const normalized = (rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');
  const firstNonEmptyIdx = rawLines.findIndex((line) => line.trim().length > 0);

  if (firstNonEmptyIdx === -1) {
    return {
      title: '',
      slug: '',
      tags: [],
      content: '',
      excerpt: '',
    };
  }

  const tags = extractTagsFromText(normalized);
  const rawTitleLine = rawLines[firstNonEmptyIdx].trim();
  const titleWithoutTags = stripHashtagsFromLine(rawTitleLine).trim();
  const title = titleWithoutTags || rawTitleLine;

  const bodyRawLines = rawLines.slice(firstNonEmptyIdx + 1);
  const processedLines: string[] = [];

  for (const line of bodyRawLines) {
    const originallyEmpty = line.trim().length === 0;
    if (originallyEmpty) {
      processedLines.push('');
      continue;
    }

    const stripped = stripHashtagsFromLine(line).trim();
    // Skip lines that consisted solely of hashtags so we don't inject stray blank lines
    if (stripped.length === 0) {
      continue;
    }
    processedLines.push(stripped);
  }

  // Trim leading & trailing empty lines while keeping internal line breaks intact
  while (processedLines.length > 0 && processedLines[0] === '') {
    processedLines.shift();
  }
  while (processedLines.length > 0 && processedLines[processedLines.length - 1] === '') {
    processedLines.pop();
  }

  // Collapse runs of 3+ empty lines down to 2 (one blank paragraph separator)
  const cleanLines: string[] = [];
  let consecutiveEmpty = 0;
  for (const line of processedLines) {
    if (line === '') {
      consecutiveEmpty += 1;
      if (consecutiveEmpty <= 1) {
        cleanLines.push('');
      }
    } else {
      consecutiveEmpty = 0;
      cleanLines.push(line);
    }
  }

  const content = cleanLines.join('\n');
  const slug = generateEnglishSlug(title, { tags, fallbackText: content });
  const excerpt = buildAutoExcerpt(content, title);

  return {
    title,
    slug,
    tags,
    content,
    excerpt,
  };
}
