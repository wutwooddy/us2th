import { NextRequest, NextResponse } from 'next/server';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import {
  getR2Config,
  getYearMonthPrefix,
  optimizeImageBufferToWebP,
  sanitizeR2Segment,
  uploadBufferToR2,
} from '@/lib/r2';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_REMOTE_IMAGE_BYTES = 12 * 1024 * 1024; // 12 MB safety cap
const MAX_REDIRECT_HOPS = 3;
const FETCH_TIMEOUT_MS = 15_000;

const BLOCKED_CONTENT_TYPES = new Set([
  'image/svg+xml',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);

function isAuthorized(request: NextRequest): boolean {
  const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
  const providedPassword = request.headers.get('x-admin-password');
  return Boolean(providedPassword && providedPassword === adminPassword);
}

function isPrivateOrReservedIPv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;

  // 0.0.0.0/8 ("This network")
  if (a === 0) return true;
  // 10.0.0.0/8 (Private)
  if (a === 10) return true;
  // 100.64.0.0/10 (Carrier-Grade NAT)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 (Loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (Link-local & Cloud metadata 169.254.169.254)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (Private)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.0.0.0/24, 192.0.2.0/24 (IETF / TEST-NET-1)
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  // 192.168.0.0/16 (Private)
  if (a === 192 && b === 168) return true;
  // 198.18.0.0/15 (Benchmarking)
  if (a === 198 && (b === 18 || b === 19)) return true;
  // 198.51.100.0/24 (TEST-NET-2)
  if (a === 198 && b === 51 && c === 100) return true;
  // 203.0.113.0/24 (TEST-NET-3)
  if (a === 203 && b === 0 && c === 113) return true;
  // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved / Broadcast)
  if (a >= 224) return true;

  return false;
}

function isPrivateOrReservedIPv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split('%')[0];

  // Unspecified (::) or Loopback (::1)
  if (ip === '::' || ip === '::1') return true;

  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  const v4MappedMatch = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4MappedMatch) {
    return isPrivateOrReservedIPv4(v4MappedMatch[1]);
  }
  const v4MappedHexMatch = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (v4MappedHexMatch) {
    const hi = parseInt(v4MappedHexMatch[1], 16);
    const lo = parseInt(v4MappedHexMatch[2], 16);
    const reconstructed = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
    return isPrivateOrReservedIPv4(reconstructed);
  }

  // Unique local addresses (fc00::/7 -> fc.. or fd..)
  if (/^f[cd][0-9a-f]{2}:/.test(ip)) return true;
  // Link-local (fe80::/10 -> fe80..febf)
  if (/^fe[89ab][0-9a-f]:/.test(ip)) return true;
  // Multicast (ff00::/8)
  if (ip.startsWith('ff')) return true;
  // Documentation (2001:db8::/32)
  if (ip.startsWith('2001:db8:')) return true;
  // Discard / NAT64 well-known local prefix (64:ff9b:1::/48)
  if (ip.startsWith('64:ff9b:1:')) return true;

  return false;
}

function isBlockedIpAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return isPrivateOrReservedIPv4(ip);
  if (family === 6) return isPrivateOrReservedIPv6(ip);
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.+$/, '');
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.localdomain') ||
    lower === 'metadata.google.internal' ||
    lower === 'metadata'
  ) {
    return true;
  }
  return false;
}

async function assertSafeRemoteUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('รูปแบบ URL รูปภาพไม่ถูกต้อง (ต้องขึ้นต้นด้วย https:// หรือ http://)');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('รองรับเฉพาะลิงก์ https:// หรือ http:// เท่านั้น');
  }

  if (parsed.username || parsed.password) {
    throw new Error('ไม่อนุญาตให้ใช้ URL ที่มีข้อมูลรับรองตัวตน (username/password)');
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  if (isBlockedHostname(hostname)) {
    throw new Error('ไม่อนุญาตให้ดึงรูปจากโฮสต์ภายในระบบ (SSRF Protection)');
  }

  if (isIP(hostname) !== 0) {
    if (isBlockedIpAddress(hostname)) {
      throw new Error('ไม่อนุญาตให้ดึงรูปจาก IP ภายในหรือ IP ต้องห้าม (SSRF Protection)');
    }
    return parsed;
  }

  let resolvedAddresses: Array<{ address: string; family: number }>;
  try {
    resolvedAddresses = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error(`ไม่สามารถค้นหาโดเมน "${hostname}" ได้ กรุณาตรวจสอบลิงก์รูปภาพ`);
  }

  if (!resolvedAddresses || resolvedAddresses.length === 0) {
    throw new Error(`ไม่พบที่อยู่ปลายทางของโดเมน "${hostname}"`);
  }

  for (const entry of resolvedAddresses) {
    if (isBlockedIpAddress(entry.address)) {
      throw new Error('ไม่อนุญาตให้ดึงรูปจากปลายทางเครือข่ายภายใน (SSRF Protection)');
    }
  }

  return parsed;
}

async function readResponseWithSizeLimit(res: Response, maxBytes: number): Promise<Buffer> {
  const contentLengthHeader = res.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new Error(
        `ขนาดไฟล์รูปภาพเกินกำหนด (สูงสุด ${Math.round(maxBytes / (1024 * 1024))}MB)`
      );
    }
  }

  if (!res.body) {
    const ab = await res.arrayBuffer();
    if (ab.byteLength === 0) {
      throw new Error('ไม่พบข้อมูลไฟล์รูปภาพจากลิงก์ปลายทาง');
    }
    if (ab.byteLength > maxBytes) {
      throw new Error(
        `ขนาดไฟล์รูปภาพเกินกำหนด (สูงสุด ${Math.round(maxBytes / (1024 * 1024))}MB)`
      );
    }
    return Buffer.from(ab);
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error(
          `ขนาดไฟล์รูปภาพเกินกำหนด (สูงสุด ${Math.round(maxBytes / (1024 * 1024))}MB)`
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  if (totalBytes === 0) {
    throw new Error('ไม่พบข้อมูลไฟล์รูปภาพจากลิงก์ปลายทาง');
  }

  return Buffer.concat(chunks, totalBytes);
}

function inferFilenameBase(url: URL): string {
  const lastSegment = url.pathname.split('/').filter(Boolean).pop() || '';
  const withoutExt = lastSegment.replace(/\.[^.]+$/, '');
  return sanitizeR2Segment(withoutExt, 'deal-image', 36);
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

    const body = (await request.json().catch(() => ({}))) as {
      imageUrl?: unknown;
      folder?: unknown;
    };

    const rawUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
    if (!rawUrl) {
      return NextResponse.json(
        { success: false, error: 'กรุณาวางลิงก์รูปภาพ (Image URL) ก่อนกดดึงรูปขึ้น R2' },
        { status: 400 }
      );
    }

    // Already hosted on our Cloudflare R2 public URL
    if (r2Cfg.publicUrl && rawUrl.startsWith(`${r2Cfg.publicUrl}/`)) {
      return NextResponse.json({
        success: true,
        alreadyOnR2: true,
        url: rawUrl,
        key: rawUrl.slice(r2Cfg.publicUrl.length + 1),
        bucket: r2Cfg.bucketName,
      });
    }

    const rawFolder = typeof body.folder === 'string' ? body.folder : 'deals';
    const folder =
      rawFolder
        .split('/')
        .map((seg) => seg.replace(/[^a-z0-9_-]/gi, '').toLowerCase())
        .filter(Boolean)
        .join('/') || 'deals';

    let currentUrl = await assertSafeRemoteUrl(rawUrl);
    let upstream: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
      const res = await fetch(currentUrl.toString(), {
        method: 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        },
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location || hop === MAX_REDIRECT_HOPS) {
          return NextResponse.json(
            { success: false, error: 'ลิงก์รูปภาพมีการ Redirect มากเกินไปหรือไม่สมบูรณ์' },
            { status: 502 }
          );
        }
        const resolvedRedirect = new URL(location, currentUrl).toString();
        currentUrl = await assertSafeRemoteUrl(resolvedRedirect);
        continue;
      }

      upstream = res;
      break;
    }

    if (!upstream) {
      return NextResponse.json(
        { success: false, error: 'ไม่สามารถดาวน์โหลดรูปภาพจากลิงก์ปลายทางได้' },
        { status: 502 }
      );
    }

    if (!upstream.ok) {
      return NextResponse.json(
        {
          success: false,
          error: `ไม่สามารถดาวน์โหลดรูปภาพได้ (HTTP ${upstream.status}) — ลิงก์อาจหมดอายุหรือถูกจำกัดสิทธิ์เข้าถึง`,
        },
        { status: upstream.status === 404 ? 404 : 502 }
      );
    }

    const contentType = (upstream.headers.get('content-type') || '')
      .split(';')[0]
      .trim()
      .toLowerCase();

    if (!contentType.startsWith('image/') || BLOCKED_CONTENT_TYPES.has(contentType)) {
      return NextResponse.json(
        {
          success: false,
          error: `ลิงก์ปลายทางไม่ใช่ไฟล์รูปภาพที่รองรับ (Content-Type: ${contentType || 'unknown'}) — กรุณาคัดลอกลิงก์ตรงของรูปภาพ (Copy Image Address)`,
        },
        { status: 415 }
      );
    }

    const rawBuffer = await readResponseWithSizeLimit(upstream, MAX_REMOTE_IMAGE_BYTES);

    // Convert & compress to WebP (<=1200px, quality 80) — also validates image integrity via sharp
    let optimized;
    try {
      optimized = await optimizeImageBufferToWebP(rawBuffer, {
        maxWidth: 1200,
        quality: 80,
        skipIfAlreadyWebpWithinWidth: false,
      });
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: 'ไฟล์ที่ดาวน์โหลดมาไม่ใช่รูปภาพที่สมบูรณ์หรือรูปแบบไม่รองรับ',
        },
        { status: 415 }
      );
    }

    const yearMonth = getYearMonthPrefix();
    const baseName = inferFilenameBase(currentUrl);
    const randomPart = Math.random().toString(36).slice(2, 8);
    const key = `${folder}/${yearMonth}/${Date.now()}-${baseName}-${randomPart}.${optimized.extension}`;

    const uploaded = await uploadBufferToR2({
      buffer: optimized.buffer,
      key,
      contentType: optimized.contentType,
    });

    return NextResponse.json({
      success: true,
      url: uploaded.url,
      key: uploaded.key,
      bucket: uploaded.bucket,
      width: optimized.width,
      height: optimized.height,
      size: optimized.size,
      originalBytes: rawBuffer.byteLength,
      contentType: optimized.contentType,
    });
  } catch (err) {
    console.error('CMS upload-from-url error:', err);
    const message =
      err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างดึงรูปภาพเก็บขึ้น Cloudflare R2';
    const isClientError =
      message.includes('รูปแบบ URL') ||
      message.includes('รองรับเฉพาะลิงก์') ||
      message.includes('SSRF Protection') ||
      message.includes('ไม่อนุญาต') ||
      message.includes('ขนาดไฟล์รูปภาพเกินกำหนด') ||
      message.includes('ไม่สามารถค้นหาโดเมน');

    return NextResponse.json(
      { success: false, error: message },
      { status: isClientError ? 400 : 500 }
    );
  }
}
