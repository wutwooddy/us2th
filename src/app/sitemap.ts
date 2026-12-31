import type { MetadataRoute } from 'next';
import { supabase } from '@/lib/supabaseClient';
import {
  isArticlePublished,
  isMissingScheduleColumnError,
} from '@/lib/articleUtils';
import { isPromotionExpired } from '@/lib/promotionUtils';

export const revalidate = 300;

const BASE_URL = 'https://www.us2th.com';
const PAGE_SIZE = 1000;

interface SitemapArticleRow {
  slug?: string | null;
  status?: string | null;
  published_at?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
}

interface SitemapPromotionRow {
  is_active?: boolean | null;
  end_time?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
}

function parseValidDate(value?: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getLatestDate(dates: Array<Date | null | undefined>, fallback: Date): Date {
  let latestMs = -Infinity;
  for (const date of dates) {
    if (date && !Number.isNaN(date.getTime()) && date.getTime() > latestMs) {
      latestMs = date.getTime();
    }
  }
  return latestMs === -Infinity ? fallback : new Date(latestMs);
}

async function fetchAllPublishedArticles(
  nowIso: string,
  nowMs: number
): Promise<SitemapArticleRow[]> {
  const published: SitemapArticleRow[] = [];
  const seenSlugs = new Set<string>();
  let useSchemaFallback = false;

  for (let offset = 0; ; offset += PAGE_SIZE) {
    let queryRes = useSchemaFallback
      ? await supabase
          .from('articles')
          .select('*')
          .order('created_at', { ascending: false })
          .range(offset, offset + PAGE_SIZE - 1)
      : await supabase
          .from('articles')
          .select('*')
          .eq('status', 'published')
          .or(`published_at.is.null,published_at.lte.${nowIso}`)
          .order('created_at', { ascending: false })
          .range(offset, offset + PAGE_SIZE - 1);

    if (queryRes.error && !useSchemaFallback && isMissingScheduleColumnError(queryRes.error)) {
      useSchemaFallback = true;
      queryRes = await supabase
        .from('articles')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
    }

    const { data, error } = queryRes;

    if (error) {
      console.error('Error fetching articles for sitemap:', error.message);
      break;
    }

    if (!data || data.length === 0) {
      break;
    }

    for (const row of data as SitemapArticleRow[]) {
      if (!isArticlePublished(row, nowMs)) continue;
      const slug = typeof row.slug === 'string' ? row.slug.trim() : '';
      if (!slug || seenSlugs.has(slug)) continue;
      seenSlugs.add(slug);
      published.push({ ...row, slug });
    }

    if (data.length < PAGE_SIZE) {
      break;
    }
  }

  return published;
}

async function fetchLatestActivePromotionDate(nowMs: number): Promise<Date | null> {
  try {
    const { data, error } = await supabase
      .from('promotions')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error || !data) {
      if (error) {
        console.error('Error fetching promotions for sitemap:', error.message);
      }
      return null;
    }

    const activePromotions = (data as SitemapPromotionRow[]).filter(
      (promo) => !isPromotionExpired(promo.end_time, nowMs)
    );

    if (activePromotions.length === 0) return null;

    const promoDates = activePromotions.map(
      (promo) => parseValidDate(promo.updated_at) ?? parseValidDate(promo.created_at)
    );
    const latest = promoDates.reduce<Date | null>((acc, cur) => {
      if (!cur) return acc;
      if (!acc || cur.getTime() > acc.getTime()) return cur;
      return acc;
    }, null);

    return latest;
  } catch (error) {
    console.error('Unexpected error fetching promotions for sitemap:', error);
    return null;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const nowIso = now.toISOString();
  const nowMs = now.getTime();

  let publishedArticles: SitemapArticleRow[] = [];
  let latestPromoDate: Date | null = null;

  try {
    [publishedArticles, latestPromoDate] = await Promise.all([
      fetchAllPublishedArticles(nowIso, nowMs),
      fetchLatestActivePromotionDate(nowMs),
    ]);
  } catch (error) {
    console.error('Error generating dynamic sitemap:', error);
  }

  const articleEntries: MetadataRoute.Sitemap = publishedArticles.map((article) => {
    const lastModified =
      parseValidDate(article.updated_at) ??
      parseValidDate(article.published_at) ??
      parseValidDate(article.created_at) ??
      now;

    return {
      url: `${BASE_URL}/journal/${encodeURIComponent(article.slug as string)}`,
      lastModified,
      changeFrequency: 'weekly',
      priority: 0.8,
    };
  });

  const articleDates = articleEntries.map((entry) =>
    entry.lastModified instanceof Date ? entry.lastModified : parseValidDate(entry.lastModified)
  );
  const latestJournalDate = getLatestDate(articleDates, now);
  const latestHomeDate = getLatestDate([latestJournalDate, latestPromoDate], now);

  // Public, indexable static routes only (no /cms, /us2th-admin, /login, or /api routes).
  // Note: Promotions are rendered inline on "/" and do not have a standalone route.
  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: latestHomeDate,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${BASE_URL}/journal`,
      lastModified: latestJournalDate,
      changeFrequency: 'daily',
      priority: 0.9,
    },
  ];

  return [...staticEntries, ...articleEntries];
}
