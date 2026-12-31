import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import {
  isArticlePublished,
  isMissingScheduleColumnError,
  sortArticlesByEffectiveDate,
} from '@/lib/articleUtils';
import type { NewsletterArticleItem } from '@/lib/newsletterEmailTemplate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export interface NewsletterCampaignRecord {
  id: number;
  subject: string;
  intro_note?: string | null;
  article_ids: number[];
  recipient_count: number;
  status: string;
  scheduled_at: string | null;
  sent_at: string | null;
  created_at: string;
}

function isAuthorized(request: NextRequest): boolean {
  const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
  const providedPassword = request.headers.get('x-admin-password');
  return Boolean(providedPassword && providedPassword === adminPassword);
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /does not exist|could not find the table/i.test(error.message || '')
  );
}

interface RawArticleRow {
  id: number;
  title?: string | null;
  slug?: string | null;
  category?: string | null;
  excerpt?: string | null;
  img_url?: string | null;
  status?: string | null;
  published_at?: string | null;
  created_at?: string | null;
  read_time?: string | null;
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const now = new Date();
    const nowIso = now.toISOString();
    const nowMs = now.getTime();

    const [activeRes, unsubRes, primaryArticlesRes, campaignsRes] = await Promise.all([
      supabaseAdmin
        .from('newsletter_subscribers')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'active'),
      supabaseAdmin
        .from('newsletter_subscribers')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'unsubscribed'),
      supabaseAdmin
        .from('articles')
        .select('id, title, slug, category, excerpt, img_url, status, published_at, created_at, read_time')
        .eq('status', 'published')
        .or(`published_at.is.null,published_at.lte.${nowIso}`)
        .order('created_at', { ascending: false })
        .limit(60),
      supabaseAdmin
        .from('newsletter_campaigns')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

    let rawArticles: RawArticleRow[] = [];
    if (!primaryArticlesRes.error && Array.isArray(primaryArticlesRes.data)) {
      rawArticles = primaryArticlesRes.data as RawArticleRow[];
    } else if (isMissingScheduleColumnError(primaryArticlesRes.error)) {
      const fallbackRes = await supabaseAdmin
        .from('articles')
        .select('id, title, slug, category, excerpt, img_url, status, created_at, read_time')
        .order('created_at', { ascending: false })
        .limit(60);
      if (!fallbackRes.error && Array.isArray(fallbackRes.data)) {
        rawArticles = fallbackRes.data as RawArticleRow[];
      }
    }

    const subscribersTableMissing =
      isMissingTableError(activeRes.error) || isMissingTableError(unsubRes.error);
    const campaignsTableMissing = isMissingTableError(campaignsRes.error);

    const activeCount = subscribersTableMissing ? 0 : activeRes.count ?? 0;
    const unsubscribedCount = subscribersTableMissing ? 0 : unsubRes.count ?? 0;

    const articles: NewsletterArticleItem[] = sortArticlesByEffectiveDate(
      rawArticles.filter(
        (row) => isArticlePublished(row, nowMs) && Boolean(row.slug?.trim())
      )
    )
      .slice(0, 40)
      .map((row) => ({
        id: row.id,
        title: String(row.title || '').trim(),
        slug: String(row.slug || '').trim(),
        category: row.category || 'FOOTWEAR',
        excerpt: row.excerpt || null,
        img_url: row.img_url || null,
        published_at: row.published_at || null,
        created_at: row.created_at || null,
        read_time: row.read_time || null,
      }));

    const campaigns: NewsletterCampaignRecord[] =
      !campaignsTableMissing && !campaignsRes.error && Array.isArray(campaignsRes.data)
        ? (campaignsRes.data as NewsletterCampaignRecord[])
        : [];

    const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
    const newsletterFrom = (process.env.NEWSLETTER_FROM || '').trim();

    return NextResponse.json({
      success: true,
      stats: {
        active: activeCount,
        unsubscribed: unsubscribedCount,
        total: activeCount + unsubscribedCount,
      },
      articles,
      campaigns,
      subscribersTableMissing,
      campaignsTableMissing,
      envStatus: {
        resendConfigured: Boolean(resendApiKey),
        fromConfigured: Boolean(newsletterFrom),
        fromAddress: newsletterFrom || null,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูล Newsletter ได้';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
