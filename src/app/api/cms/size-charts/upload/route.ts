import { NextRequest, NextResponse } from 'next/server';
import {
  getR2Config,
  optimizeImageBufferToWebP,
  sanitizeR2Segment,
  uploadBufferToR2,
} from '@/lib/r2';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_SIZE_CHART_BYTES = 12 * 1024 * 1024; // 12 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

function isAuthorized(request: NextRequest): boolean {
  const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
  const providedPassword = request.headers.get('x-admin-password');
  return Boolean(providedPassword && providedPassword === adminPassword);
}

function normalizeBrandSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\.webp$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const r2Cfg = getR2Config();
    if (!r2Cfg.isConfigured) {
      return NextResponse.json(
        {
          success: false,
          error:
            'ยังไม่ได้ตั้งค่า Cloudflare R2 Environment Variables (R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, NEXT_PUBLIC_R2_PUBLIC_URL)',
        },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const rawFile = formData.get('file');
    const mode = String(formData.get('mode') || 'custom').trim().toLowerCase();
    const rawBrandSlug = String(formData.get('brandSlug') || '').trim();

    if (!(rawFile instanceof File) || rawFile.size <= 0) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบไฟล์รูปตารางไซส์ที่ต้องการอัปโหลด' },
        { status: 400 }
      );
    }

    if (rawFile.type && !ALLOWED_MIME_TYPES.has(rawFile.type.toLowerCase())) {
      return NextResponse.json(
        {
          success: false,
          error: `รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WebP, GIF หรือ AVIF เท่านั้น (ได้รับ: ${rawFile.type})`,
        },
        { status: 400 }
      );
    }

    if (rawFile.size > MAX_SIZE_CHART_BYTES) {
      return NextResponse.json(
        { success: false, error: 'ขนาดไฟล์เกิน 12MB กรุณาย่อขนาดรูปภาพก่อนอัปโหลด' },
        { status: 400 }
      );
    }

    const rawBuffer = Buffer.from(await rawFile.arrayBuffer());

    // Size charts require legible numbers: resize to <=1400px width, WebP quality 85
    let optimized;
    try {
      optimized = await optimizeImageBufferToWebP(rawBuffer, {
        maxWidth: 1400,
        quality: 85,
        skipIfAlreadyWebpWithinWidth: false,
      });
    } catch {
      return NextResponse.json(
        { success: false, error: 'ไฟล์ที่เลือกไม่ใช่รูปภาพที่สมบูรณ์หรือรูปแบบไม่รองรับ' },
        { status: 400 }
      );
    }

    let key: string;
    let cacheControl: string;
    let resolvedBrandSlug: string | null = null;

    if (mode === 'brand') {
      const slug = normalizeBrandSlug(rawBrandSlug);
      if (!slug || slug === 'custom') {
        return NextResponse.json(
          {
            success: false,
            error:
              'กรุณาระบุชื่อ slug แบรนด์ภาษาอังกฤษให้ถูกต้อง (เช่น timberland, keen, crocs, birkenstock)',
          },
          { status: 400 }
        );
      }
      key = `size-charts/${slug}.webp`;
      // Allow revalidation after overwrite while still keeping CDN cache fast
      cacheControl = 'public, max-age=3600, stale-while-revalidate=86400';
      resolvedBrandSlug = slug;
    } else {
      const baseName = sanitizeR2Segment(
        rawFile.name.replace(/\.[^.]+$/, ''),
        'size-chart',
        36
      );
      const randomPart = Math.random().toString(36).slice(2, 8);
      key = `size-charts/custom/${Date.now()}-${baseName}-${randomPart}.webp`;
      cacheControl = 'public, max-age=31536000, immutable';
    }

    const uploaded = await uploadBufferToR2({
      buffer: optimized.buffer,
      key,
      contentType: optimized.contentType,
      cacheControl,
    });

    return NextResponse.json({
      success: true,
      url: uploaded.url,
      key: uploaded.key,
      bucket: uploaded.bucket,
      mode: mode === 'brand' ? 'brand' : 'custom',
      brandSlug: resolvedBrandSlug,
      width: optimized.width,
      height: optimized.height,
      size: optimized.size,
      originalBytes: rawBuffer.byteLength,
    });
  } catch (err) {
    console.error('CMS size-charts upload error:', err);
    const message =
      err instanceof Error
        ? err.message
        : 'เกิดข้อผิดพลาดในการอัปโหลดรูปตารางไซส์ขึ้น Cloudflare R2';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
