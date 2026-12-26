import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
    const providedPassword = request.headers.get('x-admin-password');

    if (!providedPassword || providedPassword !== adminPassword) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { paths?: unknown };
    const rawPaths = Array.isArray(body.paths) ? body.paths : ['/'];
    const validPaths = Array.from(
      new Set(
        rawPaths
          .filter((p): p is string => typeof p === 'string' && p.startsWith('/'))
          .map((p) => p.trim())
      )
    );

    const targets = validPaths.length > 0 ? validPaths : ['/'];
    for (const path of targets) {
      revalidatePath(path);
    }

    return NextResponse.json({
      success: true,
      revalidated: targets,
    });
  } catch (error: unknown) {
    console.error('Admin revalidate error:', error);
    const message = error instanceof Error ? error.message : 'Revalidation failed';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
