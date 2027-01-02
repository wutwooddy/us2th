import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
}

export interface PromotionRecord {
  id: number;
  title: string;
  deal_price: string;
  original_price: string | null;
  img_url: string | null;
  gallery_urls?: string[] | null;
  affiliate_url: string | null;
  end_time: string | null;
  is_active: boolean;
  shipping_time: string | null;
  description: string | null;
  sizes: string | null;
  size_chart_url: string | null;
  created_at?: string;
}

function isAuthorized(request: NextRequest): boolean {
  const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
  const providedPassword = request.headers.get('x-admin-password');
  return Boolean(providedPassword && providedPassword === adminPassword);
}

function formatSupabaseError(error: PostgrestLikeError | null, fallback: string): string {
  if (!error) return fallback;

  const code = error.code || '';
  const message = error.message || '';
  const details = error.details || '';
  const hint = error.hint || '';

  if (code === '42501' || /row-level security|permission denied/i.test(message)) {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return `ติดสิทธิ์ RLS/Permission ของ Supabase (${message}) — กรุณาตั้งค่า SUPABASE_SERVICE_ROLE_KEY ใน Environment Variables ของเซิร์ฟเวอร์`;
    }
    return `ติดสิทธิ์ RLS/Permission ของ Supabase (${message}${details ? ` | ${details}` : ''})`;
  }

  const parts = [
    message || fallback,
    code ? `[${code}]` : '',
    details ? `details: ${details}` : '',
    hint ? `hint: ${hint}` : '',
  ].filter(Boolean);

  return parts.join(' ');
}

function normalizeNullableString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeGalleryUrls(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= 6) break;
  }
  return out;
}

function isMissingGalleryUrlsColumnError(error: PostgrestLikeError | null): boolean {
  if (!error) return false;
  const combined = `${error.code || ''} ${error.message || ''} ${error.details || ''}`;
  return (
    (error.code === '42703' || error.code === 'PGRST204' || /column|schema cache/i.test(combined)) &&
    /gallery_urls/i.test(combined)
  );
}

function normalizePrice(value: unknown): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed) return '';
  return trimmed.startsWith('฿') ? trimmed : `฿${trimmed}`;
}

function revalidatePromotionRoutes() {
  revalidatePath('/');
  revalidatePath('/sitemap.xml');
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('promotions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { success: false, error: formatSupabaseError(error, 'ไม่สามารถโหลดรายการดีลได้') },
        { status: 500 }
      );
    }

    const normalizedPromotions = ((data || []) as PromotionRecord[]).map((row) => ({
      ...row,
      gallery_urls: normalizeGalleryUrls(row.gallery_urls),
    }));

    return NextResponse.json({
      success: true,
      promotions: normalizedPromotions,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการดีลได้';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<PromotionRecord>;
    const title = String(body.title || '').trim();
    const dealPrice = normalizePrice(body.deal_price);

    if (!title || !dealPrice) {
      return NextResponse.json(
        { success: false, error: 'กรุณากรอกชื่อสินค้าและราคาดีลพิเศษ' },
        { status: 400 }
      );
    }

    const rawOrigPrice = normalizeNullableString(body.original_price);
    const originalPrice = rawOrigPrice ? normalizePrice(rawOrigPrice) : null;

    const galleryUrls = normalizeGalleryUrls(body.gallery_urls);

    const payload = {
      title,
      deal_price: dealPrice,
      original_price: originalPrice,
      img_url: normalizeNullableString(body.img_url),
      gallery_urls: galleryUrls,
      affiliate_url: normalizeNullableString(body.affiliate_url),
      end_time: normalizeNullableString(body.end_time),
      is_active: body.is_active !== false,
      shipping_time: normalizeNullableString(body.shipping_time),
      description: normalizeNullableString(body.description),
      sizes: normalizeNullableString(body.sizes),
      size_chart_url: normalizeNullableString(body.size_chart_url),
    };

    let galleryUrlsColumnMissing = false;
    let res = await supabaseAdmin
      .from('promotions')
      .insert([payload])
      .select()
      .single();

    // Graceful fallback if `gallery_urls` column has not been added to landing.promotions yet
    if (isMissingGalleryUrlsColumnError(res.error)) {
      galleryUrlsColumnMissing = true;
      const { gallery_urls: _omitGallery, ...payloadWithoutGallery } = payload;
      void _omitGallery;
      res = await supabaseAdmin
        .from('promotions')
        .insert([payloadWithoutGallery])
        .select()
        .single();
    }

    // Fallback if img_url has NOT NULL constraint in DB
    if (
      res.error &&
      res.error.code === '23502' &&
      /img_url/i.test(`${res.error.message || ''} ${res.error.details || ''}`) &&
      !payload.img_url
    ) {
      const retryPayload = galleryUrlsColumnMissing
        ? {
            ...payload,
            img_url: '/images/us2th-placeholder.svg',
            gallery_urls: undefined,
          }
        : { ...payload, img_url: '/images/us2th-placeholder.svg' };
      res = await supabaseAdmin
        .from('promotions')
        .insert([retryPayload])
        .select()
        .single();
    }

    if (res.error) {
      return NextResponse.json(
        { success: false, error: formatSupabaseError(res.error, 'ไม่สามารถสร้างดีลได้') },
        { status: 500 }
      );
    }

    revalidatePromotionRoutes();
    return NextResponse.json({
      success: true,
      promotion: res.data,
      galleryUrlsColumnMissing,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการสร้างดีล';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<PromotionRecord> & { id?: number | string };
    const promotionId = Number(body.id);

    if (!Number.isFinite(promotionId) || promotionId <= 0) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรหัสดีล (id) ที่ต้องการแก้ไข' },
        { status: 400 }
      );
    }

    const updatePayload: Record<string, unknown> = {};

    if (body.title !== undefined) {
      const title = String(body.title || '').trim();
      if (!title) {
        return NextResponse.json(
          { success: false, error: 'กรุณากรอกชื่อสินค้า' },
          { status: 400 }
        );
      }
      updatePayload.title = title;
    }

    if (body.deal_price !== undefined) {
      const dealPrice = normalizePrice(body.deal_price);
      if (!dealPrice) {
        return NextResponse.json(
          { success: false, error: 'กรุณากรอกราคาดีลพิเศษ' },
          { status: 400 }
        );
      }
      updatePayload.deal_price = dealPrice;
    }

    if (body.original_price !== undefined) {
      const rawOrig = normalizeNullableString(body.original_price);
      updatePayload.original_price = rawOrig ? normalizePrice(rawOrig) : null;
    }

    if (body.img_url !== undefined) {
      updatePayload.img_url = normalizeNullableString(body.img_url);
    }

    if (body.gallery_urls !== undefined) {
      updatePayload.gallery_urls = normalizeGalleryUrls(body.gallery_urls);
    }

    if (body.affiliate_url !== undefined) {
      updatePayload.affiliate_url = normalizeNullableString(body.affiliate_url);
    }

    if (body.end_time !== undefined) {
      updatePayload.end_time = normalizeNullableString(body.end_time);
    }

    if (body.is_active !== undefined) {
      updatePayload.is_active = Boolean(body.is_active);
    }

    if (body.shipping_time !== undefined) {
      updatePayload.shipping_time = normalizeNullableString(body.shipping_time);
    }

    if (body.description !== undefined) {
      updatePayload.description = normalizeNullableString(body.description);
    }

    if (body.sizes !== undefined) {
      updatePayload.sizes = normalizeNullableString(body.sizes);
    }

    if (body.size_chart_url !== undefined) {
      updatePayload.size_chart_url = normalizeNullableString(body.size_chart_url);
    }

    if (Object.keys(updatePayload).length === 0) {
      return NextResponse.json(
        { success: false, error: 'ไม่มีข้อมูลที่ต้องการอัปเดต' },
        { status: 400 }
      );
    }

    let galleryUrlsColumnMissing = false;
    let res = await supabaseAdmin
      .from('promotions')
      .update(updatePayload)
      .eq('id', promotionId)
      .select()
      .single();

    // Graceful fallback if `gallery_urls` column has not been added to landing.promotions yet
    if (isMissingGalleryUrlsColumnError(res.error)) {
      galleryUrlsColumnMissing = true;
      const { gallery_urls: _omitGallery, ...updateWithoutGallery } = updatePayload;
      void _omitGallery;
      if (Object.keys(updateWithoutGallery).length > 0) {
        res = await supabaseAdmin
          .from('promotions')
          .update(updateWithoutGallery)
          .eq('id', promotionId)
          .select()
          .single();
      }
    }

    // Fallback if img_url has NOT NULL constraint in DB
    if (
      res.error &&
      res.error.code === '23502' &&
      /img_url/i.test(`${res.error.message || ''} ${res.error.details || ''}`) &&
      updatePayload.img_url === null
    ) {
      const retryUpdate = galleryUrlsColumnMissing
        ? { ...updatePayload, img_url: '/images/us2th-placeholder.svg', gallery_urls: undefined }
        : { ...updatePayload, img_url: '/images/us2th-placeholder.svg' };
      res = await supabaseAdmin
        .from('promotions')
        .update(retryUpdate)
        .eq('id', promotionId)
        .select()
        .single();
    }

    if (res.error) {
      return NextResponse.json(
        { success: false, error: formatSupabaseError(res.error, 'ไม่สามารถอัปเดตดีลได้') },
        { status: 500 }
      );
    }

    revalidatePromotionRoutes();
    return NextResponse.json({
      success: true,
      promotion: res.data,
      galleryUrlsColumnMissing,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการอัปเดตดีล';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const urlId = request.nextUrl.searchParams.get('id');
    const body = (await request.json().catch(() => ({}))) as { id?: number | string };
    const promotionId = Number(body.id ?? urlId);

    if (!Number.isFinite(promotionId) || promotionId <= 0) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรหัสดีล (id) ที่ต้องการลบ' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('promotions')
      .delete()
      .eq('id', promotionId)
      .select('id');

    if (error) {
      return NextResponse.json(
        { success: false, error: formatSupabaseError(error, 'ไม่สามารถลบดีลได้') },
        { status: 500 }
      );
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: `ไม่พบดีลที่ต้องการลบ (id: ${promotionId}) หรือไม่มีสิทธิ์ลบข้อมูลในตาราง landing.promotions`,
        },
        { status: 404 }
      );
    }

    revalidatePromotionRoutes();
    return NextResponse.json({
      success: true,
      deletedId: promotionId,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการลบดีล';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
