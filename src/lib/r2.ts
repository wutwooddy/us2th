import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';

export interface R2Config {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
  isConfigured: boolean;
}

export function getR2Config(): R2Config {
  const endpoint = (process.env.R2_ENDPOINT || '').trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucketName = (process.env.R2_BUCKET_NAME || 'us2th-media').trim() || 'us2th-media';
  const publicUrl = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');

  const isConfigured = Boolean(
    endpoint && accessKeyId && secretAccessKey && bucketName && publicUrl
  );

  return {
    endpoint,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
    isConfigured,
  };
}

let cachedClient: S3Client | null = null;
let cachedClientSignature = '';

export function getR2Client(): S3Client {
  const cfg = getR2Config();
  if (!cfg.isConfigured) {
    throw new Error(
      'Cloudflare R2 environment variables are incomplete. Please set R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and NEXT_PUBLIC_R2_PUBLIC_URL.'
    );
  }

  const signature = `${cfg.endpoint}|${cfg.accessKeyId}|${cfg.secretAccessKey}`;
  if (cachedClient && cachedClientSignature === signature) {
    return cachedClient;
  }

  cachedClient = new S3Client({
    region: 'auto',
    endpoint: cfg.endpoint,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
  cachedClientSignature = signature;
  return cachedClient;
}

export function buildR2PublicUrl(key: string): string {
  const { publicUrl } = getR2Config();
  const cleanKey = key.replace(/^\/+/, '');
  return publicUrl ? `${publicUrl}/${cleanKey}` : `/${cleanKey}`;
}

export function getYearMonthPrefix(date = new Date()): string {
  // Use Thailand timezone (UTC+7) so daily 06:00 cron folders align with local month
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
  });
  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value || String(date.getUTCFullYear());
  const month =
    parts.find((p) => p.type === 'month')?.value ||
    String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function sanitizeR2Segment(input: string, fallback = 'image', maxLength = 48): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/, '');
  return cleaned || fallback;
}

export interface OptimizedImageBuffer {
  buffer: Buffer;
  contentType: string;
  extension: string;
  width: number;
  height: number;
  size: number;
}

/**
 * Compresses & converts an image buffer to WebP (maxWidth 1200px, quality 80 by default) using sharp.
 * If the input is already a WebP <= maxWidth, it avoids double-encoding loss.
 */
export async function optimizeImageBufferToWebP(
  inputBuffer: Buffer,
  options: { maxWidth?: number; quality?: number; skipIfAlreadyWebpWithinWidth?: boolean } = {}
): Promise<OptimizedImageBuffer> {
  const maxWidth = options.maxWidth ?? 1200;
  const quality = options.quality ?? 80;
  const skipIfAlreadyWebpWithinWidth = options.skipIfAlreadyWebpWithinWidth ?? false;

  const meta = await sharp(inputBuffer, { failOn: 'none' }).metadata();

  if (
    skipIfAlreadyWebpWithinWidth &&
    meta.format === 'webp' &&
    typeof meta.width === 'number' &&
    meta.width > 0 &&
    meta.width <= maxWidth
  ) {
    return {
      buffer: inputBuffer,
      contentType: 'image/webp',
      extension: 'webp',
      width: meta.width,
      height: meta.height || 0,
      size: inputBuffer.byteLength,
    };
  }

  const { data, info } = await sharp(inputBuffer, { failOn: 'none' })
    .rotate()
    .resize({
      width: maxWidth,
      withoutEnlargement: true,
    })
    .webp({ quality })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: data,
    contentType: 'image/webp',
    extension: 'webp',
    width: info.width,
    height: info.height,
    size: data.byteLength,
  };
}

export interface UploadToR2Params {
  buffer: Buffer;
  key: string;
  contentType: string;
  cacheControl?: string;
}

export interface UploadToR2Result {
  key: string;
  url: string;
  bucket: string;
}

export async function uploadBufferToR2({
  buffer,
  key,
  contentType,
  cacheControl = 'public, max-age=31536000, immutable',
}: UploadToR2Params): Promise<UploadToR2Result> {
  const cfg = getR2Config();
  const client = getR2Client();
  const cleanKey = key.replace(/^\/+/, '');

  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucketName,
      Key: cleanKey,
      Body: buffer,
      ContentType: contentType,
      CacheControl: cacheControl,
    })
  );

  return {
    key: cleanKey,
    url: buildR2PublicUrl(cleanKey),
    bucket: cfg.bucketName,
  };
}

const MAX_REMOTE_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB

export interface RemoteImageUploadResult {
  url: string;
  key: string;
  bucket: string;
  width: number;
  height: number;
  size: number;
}

/**
 * Downloads an external image URL, converts it to WebP (max 1200px, quality ~80) with sharp,
 * and uploads it to Cloudflare R2 under the given prefix (default: auto-news/YYYY-MM).
 * Returns null on any failure so callers (like cron jobs) can safely fall back without crashing.
 */
export async function downloadAndUploadImageToR2(
  sourceUrl: string,
  options: {
    prefix?: string;
    filenameBase?: string;
    maxWidth?: number;
    quality?: number;
    timeoutMs?: number;
  } = {}
): Promise<RemoteImageUploadResult | null> {
  try {
    const trimmed = (sourceUrl || '').trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
      return null;
    }

    const cfg = getR2Config();
    if (!cfg.isConfigured) {
      console.warn('R2 is not configured; skipping external image mirror to R2.');
      return null;
    }

    // Already hosted on our R2 public domain
    if (trimmed.startsWith(`${cfg.publicUrl}/`)) {
      return {
        url: trimmed,
        key: trimmed.slice(cfg.publicUrl.length + 1),
        bucket: cfg.bucketName,
        width: 0,
        height: 0,
        size: 0,
      };
    }

    const res = await fetch(trimmed, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      cache: 'no-store',
      redirect: 'follow',
      signal: AbortSignal.timeout(options.timeoutMs ?? 15000),
    });

    if (!res.ok) {
      console.warn(`Failed to download remote image (${res.status}): ${trimmed}`);
      return null;
    }

    const contentTypeHeader = (res.headers.get('content-type') || '').toLowerCase();
    if (contentTypeHeader && !contentTypeHeader.startsWith('image/')) {
      console.warn(`Remote URL is not an image (${contentTypeHeader}): ${trimmed}`);
      return null;
    }

    const contentLengthHeader = res.headers.get('content-length');
    if (contentLengthHeader && Number(contentLengthHeader) > MAX_REMOTE_IMAGE_BYTES) {
      console.warn(`Remote image exceeds size limit (${contentLengthHeader} bytes): ${trimmed}`);
      return null;
    }

    const arrayBuffer = await res.arrayBuffer();
    if (!arrayBuffer.byteLength || arrayBuffer.byteLength > MAX_REMOTE_IMAGE_BYTES) {
      console.warn(`Remote image buffer invalid or too large: ${trimmed}`);
      return null;
    }

    const optimized = await optimizeImageBufferToWebP(Buffer.from(arrayBuffer), {
      maxWidth: options.maxWidth ?? 1200,
      quality: options.quality ?? 80,
      skipIfAlreadyWebpWithinWidth: false,
    });

    const prefix = (options.prefix || `auto-news/${getYearMonthPrefix()}`)
      .replace(/^\/+|\/+$/g, '');
    const safeBase = sanitizeR2Segment(options.filenameBase || 'news-cover', 'news-cover', 44);
    const randomPart = Math.random().toString(36).slice(2, 8);
    const key = `${prefix}/${Date.now()}-${safeBase}-${randomPart}.${optimized.extension}`;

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
    };
  } catch (err) {
    console.warn(
      `downloadAndUploadImageToR2 failed for "${sourceUrl}":`,
      err instanceof Error ? err.message : String(err)
    );
    return null;
  }
}
