import { NextRequest, NextResponse } from 'next/server';
import {
  getR2Config,
  getYearMonthPrefix,
  optimizeImageBufferToWebP,
  sanitizeR2Segment,
  uploadBufferToR2,
} from '@/lib/r2';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE_BYTES = 12 * 1024 * 1024; // 12 MB raw upload limit
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

async function processAndUploadFile(file: File, folder: string) {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(
      `รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WebP, GIF หรือ AVIF เท่านั้น (ได้รับ: ${file.type || 'unknown'})`
    );
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('ขนาดไฟล์เกิน 12MB กรุณาย่อขนาดรูปภาพก่อนอัปโหลด');
  }

  const rawBuffer = Buffer.from(await file.arrayBuffer());
  const yearMonth = getYearMonthPrefix();
  const baseName = sanitizeR2Segment(file.name.replace(/\.[^.]+$/, ''), 'image', 36);
  const randomPart = Math.random().toString(36).slice(2, 8);

  // Preserve animated GIF as-is; optimize all other images to WebP (<=1200px, quality 80)
  if (file.type === 'image/gif') {
    const key = `${folder}/${yearMonth}/${Date.now()}-${baseName}-${randomPart}.gif`;
    const uploaded = await uploadBufferToR2({
      buffer: rawBuffer,
      key,
      contentType: 'image/gif',
    });
    return {
      url: uploaded.url,
      key: uploaded.key,
      bucket: uploaded.bucket,
      size: rawBuffer.byteLength,
      contentType: 'image/gif',
    };
  }

  const optimized = await optimizeImageBufferToWebP(rawBuffer, {
    maxWidth: 1200,
    quality: 80,
    skipIfAlreadyWebpWithinWidth: true,
  });

  const key = `${folder}/${yearMonth}/${Date.now()}-${baseName}-${randomPart}.${optimized.extension}`;
  const uploaded = await uploadBufferToR2({
    buffer: optimized.buffer,
    key,
    contentType: optimized.contentType,
  });

  return {
    url: uploaded.url,
    key: uploaded.key,
    bucket: uploaded.bucket,
    width: optimized.width,
    height: optimized.height,
    size: optimized.size,
    contentType: optimized.contentType,
  };
}

export async function POST(request: NextRequest) {
  try {
    const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
    const providedPassword = request.headers.get('x-admin-password');

    if (!providedPassword || providedPassword !== adminPassword) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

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
    const rawFolder = String(formData.get('folder') || 'articles');
    const folder =
      rawFolder
        .split('/')
        .map((seg) => seg.replace(/[^a-z0-9_-]/gi, '').toLowerCase())
        .filter(Boolean)
        .join('/') || 'articles';

    const collectedFiles: File[] = [];
    for (const entry of formData.getAll('files')) {
      if (entry instanceof File && entry.size > 0) {
        collectedFiles.push(entry);
      }
    }
    for (const entry of formData.getAll('file')) {
      if (entry instanceof File && entry.size > 0) {
        collectedFiles.push(entry);
      }
    }

    if (collectedFiles.length === 0) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบไฟล์รูปภาพที่ต้องการอัปโหลด' },
        { status: 400 }
      );
    }

    const uploadedItems = await Promise.all(
      collectedFiles.map((file) => processAndUploadFile(file, folder))
    );

    const first = uploadedItems[0];

    return NextResponse.json({
      success: true,
      url: first.url,
      key: first.key,
      path: first.key,
      bucket: first.bucket,
      urls: uploadedItems.map((item) => item.url),
      files: uploadedItems,
    });
  } catch (error: unknown) {
    console.error('R2 upload error:', error);
    const message =
      error instanceof Error ? error.message : 'เกิดข้อผิดพลาดในการอัปโหลดรูปภาพขึ้น Cloudflare R2';
    const isClientValidation =
      message.includes('รองรับเฉพาะไฟล์รูปภาพ') || message.includes('ขนาดไฟล์เกิน');
    return NextResponse.json(
      { success: false, error: message },
      { status: isClientValidation ? 400 : 500 }
    );
  }
}
