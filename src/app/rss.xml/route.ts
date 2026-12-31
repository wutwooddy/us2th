import { supabase } from '@/lib/supabaseClient';
import {
  getArticleEffectiveDate,
  isArticlePublished,
  isMissingScheduleColumnError,
  normalizeCategoryTag,
  sortArticlesByEffectiveDate,
} from '@/lib/articleUtils';
import { mockArticles, type Article } from '@/lib/mockArticles';

export const runtime = 'nodejs';
export const revalidate = 3600;

const SITE_URL = 'https://www.us2th.com';
const FEED_URL = `${SITE_URL}/rss.xml`;
const JOURNAL_URL = `${SITE_URL}/journal`;
const MAX_ITEMS = 30;

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toRfc2822Date(dateInput?: string | null, fallbackDate = new Date()): string {
  if (!dateInput) return fallbackDate.toUTCString();
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return fallbackDate.toUTCString();
  return parsed.toUTCString();
}

function buildDescription(article: Article): string {
  const rawExcerpt = typeof article.excerpt === 'string' ? article.excerpt.trim() : '';
  if (rawExcerpt) return rawExcerpt;

  const rawContent = typeof article.content === 'string' ? article.content : '';
  const plain = rawContent
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^:::.*$/gm, '')
    .replace(/[#>*_`~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!plain) {
    return 'อ่านข่าวสนีกเกอร์ สตรีทแวร์ และคู่มือนำเข้าของแท้จากต่างประเทศกับ US2TH Journal';
  }
  return plain.length > 220 ? `${plain.slice(0, 217).trimEnd()}...` : plain;
}

export async function GET() {
  const now = new Date();
  const nowIso = now.toISOString();
  const nowMs = now.getTime();
  let publishedArticles: Article[] = [];

  try {
    let queryRes = await supabase
      .from('articles')
      .select('*')
      .eq('status', 'published')
      .or(`published_at.is.null,published_at.lte.${nowIso}`)
      .order('created_at', { ascending: false })
      .limit(60);

    if (queryRes.error && isMissingScheduleColumnError(queryRes.error)) {
      queryRes = await supabase
        .from('articles')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(60);
    }

    const { data, error } = queryRes;

    if (!error && Array.isArray(data) && data.length > 0) {
      const seenSlugs = new Set<string>();
      const sorted = sortArticlesByEffectiveDate(data as Article[]);
      for (const row of sorted) {
        if (!isArticlePublished(row, nowMs)) continue;
        const slug = typeof row.slug === 'string' ? row.slug.trim() : '';
        if (!slug || seenSlugs.has(slug)) continue;
        seenSlugs.add(slug);
        publishedArticles.push({ ...row, slug });
        if (publishedArticles.length >= MAX_ITEMS) break;
      }
    }
  } catch (err) {
    console.error('Error generating RSS feed from Supabase:', err);
  }

  if (publishedArticles.length === 0) {
    publishedArticles = mockArticles.slice(0, MAX_ITEMS);
  }

  const lastBuildDate =
    publishedArticles.length > 0
      ? toRfc2822Date(getArticleEffectiveDate(publishedArticles[0]), now)
      : now.toUTCString();

  const itemsXml = publishedArticles
    .map((article) => {
      const itemUrl = `${JOURNAL_URL}/${encodeURIComponent(article.slug)}`;
      const title = escapeXml((article.title || 'US2TH Journal').trim());
      const description = escapeXml(buildDescription(article));
      const category = escapeXml(normalizeCategoryTag(article.category));
      const pubDate = toRfc2822Date(getArticleEffectiveDate(article), now);

      return [
        '    <item>',
        `      <title>${title}</title>`,
        `      <link>${escapeXml(itemUrl)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(itemUrl)}</guid>`,
        `      <pubDate>${pubDate}</pubDate>`,
        `      <description>${description}</description>`,
        `      <category>${category}</category>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const rssXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>US2TH Journal</title>',
    `    <link>${JOURNAL_URL}</link>`,
    `    <atom:link href="${FEED_URL}" rel="self" type="application/rss+xml" />`,
    '    <description>ข่าวสนีกเกอร์ รุ่นลิมิเต็ดเปิดตัวใหม่ เทรนด์สตรีทแวร์ และคู่มือนำเข้าของแท้จากทั่วโลกโดยทีมงาน US2TH</description>',
    '    <language>th</language>',
    `    <lastBuildDate>${lastBuildDate}</lastBuildDate>`,
    itemsXml,
    '  </channel>',
    '</rss>',
  ].join('\n');

  return new Response(rssXml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 's-maxage=3600, stale-while-revalidate',
    },
  });
}
