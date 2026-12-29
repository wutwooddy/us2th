import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_PROXY_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB safety cap
const MAX_REDIRECT_HOPS = 2;

interface AllowedTarget {
  origin: string;
  pathPrefix: string;
}

function getAllowedImageTargets(): AllowedTarget[] {
  const targets: AllowedTarget[] = [];

  const r2Candidates = [
    process.env.NEXT_PUBLIC_R2_PUBLIC_URL,
    process.env.R2_PUBLIC_URL,
  ];

  for (const raw of r2Candidates) {
    const trimmed = (raw || '').trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        const prefix = parsed.pathname.replace(/\/+$/, '');
        targets.push({
          origin: parsed.origin.toLowerCase(),
          pathPrefix: prefix ? `${prefix}/` : '/',
        });
      }
    } catch {
      // Ignore malformed env var
    }
  }

  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  if (supabaseUrl) {
    try {
      const parsed = new URL(supabaseUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        targets.push({
          origin: parsed.origin.toLowerCase(),
          pathPrefix: '/storage/v1/object/',
        });
      }
    } catch {
      // Ignore malformed env var
    }
  }

  return targets;
}

function isAllowedProxyUrl(rawUrl: string, allowedTargets: AllowedTarget[]): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }

    const origin = parsed.origin.toLowerCase();
    const pathname = parsed.pathname;

    const matched = allowedTargets.some(
      (target) =>
        target.origin === origin &&
        (target.pathPrefix === '/' || pathname.startsWith(target.pathPrefix))
    );

    return matched ? parsed : null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const rawUrl = (request.nextUrl.searchParams.get('url') || '').trim();
  if (!rawUrl) {
    return NextResponse.json(
      { success: false, error: 'Missing required "url" query parameter' },
      { status: 400 }
    );
  }

  const allowedTargets = getAllowedImageTargets();
  if (allowedTargets.length === 0) {
    return NextResponse.json(
      {
        success: false,
        error: 'Image proxy allowlist is not configured (R2 / Supabase URL missing)',
      },
      { status: 500 }
    );
  }

  let targetUrl = isAllowedProxyUrl(rawUrl, allowedTargets);
  if (!targetUrl) {
    return NextResponse.json(
      {
        success: false,
        error:
          'ไม่อนุญาตให้ดึงรูปจากโดเมนภายนอก (รองรับเฉพาะรูปจาก Cloudflare R2 และ Supabase Storage ของ US2TH เท่านั้น)',
      },
      { status: 403 }
    );
  }

  try {
    let upstream: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
      const res = await fetch(targetUrl.toString(), {
        method: 'GET',
        headers: {
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(15000),
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location || hop === MAX_REDIRECT_HOPS) {
          return NextResponse.json(
            { success: false, error: 'Invalid or excessive upstream redirects' },
            { status: 502 }
          );
        }
        const resolved = new URL(location, targetUrl).toString();
        const nextAllowed = isAllowedProxyUrl(resolved, allowedTargets);
        if (!nextAllowed) {
          return NextResponse.json(
            { success: false, error: 'Redirect target is outside allowed storage domains' },
            { status: 403 }
          );
        }
        targetUrl = nextAllowed;
        continue;
      }

      upstream = res;
      break;
    }

    if (!upstream) {
      return NextResponse.json(
        { success: false, error: 'Failed to fetch image from storage' },
        { status: 502 }
      );
    }

    if (!upstream.ok) {
      return NextResponse.json(
        {
          success: false,
          error: `ไม่สามารถโหลดรูปภาพจากคลังจัดเก็บได้ (HTTP ${upstream.status})`,
        },
        { status: upstream.status === 404 ? 404 : 502 }
      );
    }

    const contentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/')) {
      return NextResponse.json(
        { success: false, error: 'Upstream resource is not an image' },
        { status: 415 }
      );
    }

    const contentLengthHeader = upstream.headers.get('content-length');
    if (contentLengthHeader && Number(contentLengthHeader) > MAX_PROXY_IMAGE_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Image file exceeds 15MB proxy limit' },
        { status: 413 }
      );
    }

    const buffer = await upstream.arrayBuffer();
    if (!buffer.byteLength || buffer.byteLength > MAX_PROXY_IMAGE_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Image payload is empty or exceeds 15MB limit' },
        { status: 413 }
      );
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างดึงรูปภาพจากคลังจัดเก็บ';
    return NextResponse.json({ success: false, error: message }, { status: 502 });
  }
}
