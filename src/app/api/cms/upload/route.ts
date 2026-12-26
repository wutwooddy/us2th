import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

function getFileExtension(fileName: string, mimeType: string): string {
  const fromName = fileName.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (fromName && ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'].includes(fromName)) {
    return fromName === 'jpeg' ? 'jpg' : fromName;
  }
  switch (mimeType) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/gif':
      return 'gif';
    case 'image/avif':
      return 'avif';
    default:
      return 'jpg';
  }
}

export async function POST(request: NextRequest) {
  try {
    const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
    const providedPassword = request.headers.get('x-admin-password');

    if (!providedPassword || providedPassword !== adminPassword) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const rawFolder = String(formData.get('folder') || 'general');
    const folder = rawFolder.replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'general';

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบไฟล์รูปภาพที่ต้องการอัปโหลด' },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          success: false,
          error: `รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WebP, GIF หรือ AVIF เท่านั้น (ได้รับ: ${file.type || 'unknown'})`,
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { success: false, error: 'ขนาดไฟล์เกิน 8MB กรุณาย่อขนาดรูปภาพก่อนอัปโหลด' },
        { status: 400 }
      );
    }

    const primaryBucket = process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET || 'us2th-media';
    const ext = getFileExtension(file.name, file.type);
    const randomPart = Math.random().toString(36).slice(2, 8);
    const objectPath = `${folder}/${Date.now()}-${randomPart}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const tryUpload = async (bucketName: string, path: string) => {
      return supabaseAdmin.storage.from(bucketName).upload(path, fileBuffer, {
        contentType: file.type,
        cacheControl: '31536000',
        upsert: false,
      });
    };

    let targetBucket = primaryBucket;
    let targetPath = objectPath;
    let uploadRes = await tryUpload(targetBucket, targetPath);

    // If primary bucket doesn't exist yet, try auto-creating it (works with Service Role Key)
    if (
      uploadRes.error &&
      /bucket not found|not found/i.test(uploadRes.error.message || '')
    ) {
      const createRes = await supabaseAdmin.storage.createBucket(primaryBucket, {
        public: true,
        fileSizeLimit: MAX_FILE_SIZE_BYTES,
      });

      if (!createRes.error || /already exists/i.test(createRes.error.message || '')) {
        uploadRes = await tryUpload(targetBucket, targetPath);
      } else if (primaryBucket !== 'assets') {
        // Fallback to existing public 'assets' bucket if configured
        targetBucket = 'assets';
        targetPath = `cms/${objectPath}`;
        uploadRes = await tryUpload(targetBucket, targetPath);
      }
    }

    if (uploadRes.error) {
      console.error('Supabase Storage upload error:', uploadRes.error);
      return NextResponse.json(
        {
          success: false,
          error: `อัปโหลดรูปไม่สำเร็จ (${uploadRes.error.message}) — กรุณาตรวจสอบว่าได้สร้าง Public Bucket ชื่อ "${primaryBucket}" ใน Supabase Storage และตั้งค่า SUPABASE_SERVICE_ROLE_KEY แล้ว`,
        },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from(targetBucket)
      .getPublicUrl(targetPath);

    return NextResponse.json({
      success: true,
      url: publicUrlData.publicUrl,
      bucket: targetBucket,
      path: targetPath,
    });
  } catch (error: unknown) {
    console.error('CMS upload error:', error);
    const message = error instanceof Error ? error.message : 'เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
