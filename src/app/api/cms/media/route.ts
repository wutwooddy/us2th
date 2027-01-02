import { NextRequest, NextResponse } from 'next/server';
import { DeleteObjectsCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { buildR2PublicUrl, getR2Client, getR2Config } from '@/lib/r2';
import { SIZE_CHART_R2_KEYS } from '@/lib/sizeCharts';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const FREE_TIER_QUOTA_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB
const MAX_LIST_PAGES = 25; // Up to 25,000 objects safely
const DELETE_BATCH_SIZE = 1000;

export type R2StorageStatus = 'green' | 'yellow' | 'red';

export interface R2MediaItem {
  key: string;
  publicUrl: string;
  size: number;
  lastModified: string | null;
  folder: string;
  inUse: boolean;
  usedIn: string[];
}

function isAuthorized(request: NextRequest): boolean {
  const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
  const providedPassword = request.headers.get('x-admin-password');
  return Boolean(providedPassword && providedPassword === adminPassword);
}

function computeStorageStatus(percentUsed: number): R2StorageStatus {
  if (percentUsed > 85) return 'red';
  if (percentUsed >= 60) return 'yellow';
  return 'green';
}

function extractR2KeyFromUrl(rawUrl: string | null | undefined, r2PublicUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const base = r2PublicUrl.replace(/\/+$/, '');
  if (base && trimmed.startsWith(`${base}/`)) {
    const rest = trimmed.slice(base.length + 1).split(/[?#]/)[0];
    try {
      return decodeURIComponent(rest).replace(/^\/+/, '');
    } catch {
      return rest.replace(/^\/+/, '');
    }
  }

  return null;
}

function addUsage(
  usageByKey: Map<string, Set<string>>,
  key: string | null,
  label: string
) {
  if (!key) return;
  const cleanKey = key.replace(/^\/+/, '');
  if (!cleanKey) return;
  let set = usageByKey.get(cleanKey);
  if (!set) {
    set = new Set<string>();
    usageByKey.set(cleanKey, set);
  }
  set.add(label);
}

/**
 * Collects all R2 object keys referenced across landing.articles, landing.promotions,
 * landing.reviews, and landing.deliveries (including inline Markdown image URLs).
 */
async function collectReferencedR2Keys(
  r2PublicUrl: string,
  allObjectKeys: string[]
): Promise<{ usageByKey: Map<string, Set<string>>; warnings: string[] }> {
  const usageByKey = new Map<string, Set<string>>();
  const warnings: string[] = [];

  const [articlesRes, promotionsRes, reviewsRes, deliveriesRes] = await Promise.all([
    supabaseAdmin
      .from('articles')
      .select('id, title, img_url, gallery_images, content'),
    supabaseAdmin
      .from('promotions')
      .select('id, title, img_url, size_chart_url, gallery_urls'),
    supabaseAdmin
      .from('reviews')
      .select('id, customer_name, image_url'),
    supabaseAdmin
      .from('deliveries')
      .select('id, title, image_url'),
  ]);

  // 1. landing.articles (cover, gallery_images, and inline Markdown content)
  if (articlesRes.error) {
    // Fallback if gallery_images column doesn't exist yet
    const fallbackArticles = await supabaseAdmin
      .from('articles')
      .select('id, title, img_url, content');
    if (fallbackArticles.error) {
      warnings.push(`articles: ${fallbackArticles.error.message}`);
    } else {
      for (const art of fallbackArticles.data || []) {
        const label = `บทความ: ${(art.title || `#${art.id}`).slice(0, 48)}`;
        addUsage(usageByKey, extractR2KeyFromUrl(art.img_url, r2PublicUrl), label);
        const contentStr = typeof art.content === 'string' ? art.content : '';
        if (contentStr) {
          for (const key of allObjectKeys) {
            if (contentStr.includes(key) || contentStr.includes(encodeURI(key))) {
              addUsage(usageByKey, key, label);
            }
          }
        }
      }
    }
  } else {
    for (const art of articlesRes.data || []) {
      const label = `บทความ: ${(art.title || `#${art.id}`).slice(0, 48)}`;
      addUsage(usageByKey, extractR2KeyFromUrl(art.img_url, r2PublicUrl), label);

      if (Array.isArray(art.gallery_images)) {
        for (const url of art.gallery_images) {
          if (typeof url === 'string') {
            addUsage(usageByKey, extractR2KeyFromUrl(url, r2PublicUrl), label);
          }
        }
      }

      const contentStr = typeof art.content === 'string' ? art.content : '';
      if (contentStr) {
        for (const key of allObjectKeys) {
          if (contentStr.includes(key) || contentStr.includes(encodeURI(key))) {
            addUsage(usageByKey, key, label);
          }
        }
      }
    }
  }

  // 2. landing.promotions (cover, size_chart_url, and optional gallery_urls)
  if (promotionsRes.error) {
    const fallbackPromos = await supabaseAdmin
      .from('promotions')
      .select('id, title, img_url, size_chart_url');
    if (fallbackPromos.error) {
      warnings.push(`promotions: ${fallbackPromos.error.message}`);
    } else {
      for (const deal of fallbackPromos.data || []) {
        const label = `ดีล: ${(deal.title || `#${deal.id}`).slice(0, 48)}`;
        addUsage(usageByKey, extractR2KeyFromUrl(deal.img_url, r2PublicUrl), label);
        addUsage(usageByKey, extractR2KeyFromUrl(deal.size_chart_url, r2PublicUrl), label);
      }
    }
  } else {
    for (const deal of promotionsRes.data || []) {
      const label = `ดีล: ${(deal.title || `#${deal.id}`).slice(0, 48)}`;
      addUsage(usageByKey, extractR2KeyFromUrl(deal.img_url, r2PublicUrl), label);
      addUsage(usageByKey, extractR2KeyFromUrl(deal.size_chart_url, r2PublicUrl), label);
      if (Array.isArray(deal.gallery_urls)) {
        for (const url of deal.gallery_urls) {
          if (typeof url === 'string') {
            addUsage(usageByKey, extractR2KeyFromUrl(url, r2PublicUrl), label);
          }
        }
      }
    }
  }

  // 3. landing.reviews (optional table)
  if (!reviewsRes.error) {
    for (const rev of reviewsRes.data || []) {
      const label = `รีวิว: ${(rev.customer_name || `#${rev.id}`).slice(0, 40)}`;
      addUsage(usageByKey, extractR2KeyFromUrl(rev.image_url, r2PublicUrl), label);
    }
  }

  // 4. landing.deliveries (optional table)
  if (!deliveriesRes.error) {
    for (const del of deliveriesRes.data || []) {
      const label = `ส่งมอบ: ${(del.title || `#${del.id}`).slice(0, 40)}`;
      addUsage(usageByKey, extractR2KeyFromUrl(del.image_url, r2PublicUrl), label);
    }
  }

  // 5. System brand size charts (top-level `size-charts/<brand-slug>.webp`) — protected from orphan cleanup
  // Note: custom per-deal charts under `size-charts/custom/` are tracked via `landing.promotions.size_chart_url` above.
  for (const key of allObjectKeys) {
    const isTopLevelBrandChart =
      /^size-charts\/[^/]+\.webp$/i.test(key) || SIZE_CHART_R2_KEYS.has(key);
    if (isTopLevelBrandChart) {
      addUsage(usageByKey, key, 'ตารางไซส์มาตรฐานตามแบรนด์ (System)');
    }
  }

  return { usageByKey, warnings };
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const cfg = getR2Config();
  if (!cfg.isConfigured) {
    return NextResponse.json(
      {
        success: false,
        error:
          'ยังไม่ได้ตั้งค่า Cloudflare R2 Environment Variables (R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, NEXT_PUBLIC_R2_PUBLIC_URL)',
      },
      { status: 500 }
    );
  }

  try {
    const client = getR2Client();
    const rawObjects: Array<{
      key: string;
      size: number;
      lastModified: string | null;
    }> = [];

    let continuationToken: string | undefined;
    for (let page = 0; page < MAX_LIST_PAGES; page++) {
      const listRes = await client.send(
        new ListObjectsV2Command({
          Bucket: cfg.bucketName,
          ContinuationToken: continuationToken,
          MaxKeys: 1000,
        })
      );

      for (const obj of listRes.Contents || []) {
        if (!obj.Key || obj.Key.endsWith('/')) continue;
        rawObjects.push({
          key: obj.Key,
          size: typeof obj.Size === 'number' ? obj.Size : 0,
          lastModified: obj.LastModified ? obj.LastModified.toISOString() : null,
        });
      }

      if (!listRes.IsTruncated || !listRes.NextContinuationToken) {
        break;
      }
      continuationToken = listRes.NextContinuationToken;
    }

    const allKeys = rawObjects.map((o) => o.key);
    const { usageByKey, warnings } = await collectReferencedR2Keys(cfg.publicUrl, allKeys);

    let totalBytes = 0;
    let inUseCount = 0;
    let unusedCount = 0;
    let unusedBytes = 0;

    const items: R2MediaItem[] = rawObjects.map((obj) => {
      totalBytes += obj.size;
      const usedSet = usageByKey.get(obj.key);
      const usedIn = usedSet ? Array.from(usedSet) : [];
      const inUse = usedIn.length > 0;
      if (inUse) {
        inUseCount += 1;
      } else {
        unusedCount += 1;
        unusedBytes += obj.size;
      }

      const folder = obj.key.includes('/') ? obj.key.split('/')[0] : 'root';

      return {
        key: obj.key,
        publicUrl: buildR2PublicUrl(obj.key),
        size: obj.size,
        lastModified: obj.lastModified,
        folder,
        inUse,
        usedIn,
      };
    });

    const percentUsed = Number(((totalBytes / FREE_TIER_QUOTA_BYTES) * 100).toFixed(2));
    const status = computeStorageStatus(percentUsed);

    return NextResponse.json({
      success: true,
      bucket: cfg.bucketName,
      totalBytes,
      quotaBytes: FREE_TIER_QUOTA_BYTES,
      percentUsed,
      status,
      totalFiles: items.length,
      inUseCount,
      unusedCount,
      unusedBytes,
      items,
      crossCheckWarnings: warnings,
    });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : 'ไม่สามารถดึงรายการไฟล์จาก Cloudflare R2 ได้';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const cfg = getR2Config();
  if (!cfg.isConfigured) {
    return NextResponse.json(
      { success: false, error: 'Cloudflare R2 is not configured' },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as { keys?: unknown };
    if (!Array.isArray(body.keys)) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรายการ keys ที่ต้องการลบเป็น array' },
        { status: 400 }
      );
    }

    const sanitizedKeys = Array.from(
      new Set(
        body.keys
          .filter((k): k is string => typeof k === 'string')
          .map((k) => k.trim().replace(/^\/+/, ''))
          .filter((k) => k.length > 0 && !k.includes('..'))
      )
    );

    if (sanitizedKeys.length === 0) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบไฟล์ที่ถูกต้องสำหรับลบ' },
        { status: 400 }
      );
    }

    const client = getR2Client();
    const deletedKeys: string[] = [];
    const errors: Array<{ key: string; message: string }> = [];

    for (let i = 0; i < sanitizedKeys.length; i += DELETE_BATCH_SIZE) {
      const batch = sanitizedKeys.slice(i, i + DELETE_BATCH_SIZE);
      const res = await client.send(
        new DeleteObjectsCommand({
          Bucket: cfg.bucketName,
          Delete: {
            Objects: batch.map((Key) => ({ Key })),
            Quiet: false,
          },
        })
      );

      for (const d of res.Deleted || []) {
        if (d.Key) deletedKeys.push(d.Key);
      }
      for (const e of res.Errors || []) {
        errors.push({
          key: e.Key || 'unknown',
          message: e.Message || e.Code || 'Delete failed',
        });
      }
    }

    return NextResponse.json({
      success: errors.length === 0,
      deletedCount: deletedKeys.length,
      deletedKeys,
      errors,
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างลบไฟล์ใน Cloudflare R2';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
