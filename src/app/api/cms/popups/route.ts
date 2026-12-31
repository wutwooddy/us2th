import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { parsePublishedAtInput } from '@/lib/articleUtils';
import {
  isMissingPopupsTableError,
  normalizeAutoCloseSeconds,
  sanitizePopupCtaUrl,
  type EventPopupRecord,
} from '@/lib/eventPopupUtils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
}

interface EventPopupMutationBody {
  id?: string;
  title?: string;
  image_url?: string | null;
  message?: string | null;
  cta_label?: string | null;
  cta_url?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  auto_close_seconds?: number | string | null;
  is_active?: boolean;
}

function isAuthorized(request: NextRequest): boolean {
  const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
  const providedPassword = request.headers.get('x-admin-password');
  return Boolean(providedPassword && providedPassword === adminPassword);
}

function normalizeNullableText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function formatSupabaseError(error: PostgrestLikeError | null, fallback: string): string {
  if (!error) return fallback;

  if (isMissingPopupsTableError(error)) {
    return 'ยังไม่ได้สร้างตาราง landing.event_popups ใน Supabase กรุณารันคำสั่ง SQL สร้างตารางก่อนใช้งาน';
  }

  const code = error.code || '';
  const message = error.message || '';
  const details = error.details || '';
  const hint = error.hint || '';

  if (code === '42501' || /row-level security|permission denied/i.test(message)) {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return `ติดสิทธิ์ RLS/Permission ของ Supabase (${message}) — กรุณาตั้งค่า SUPABASE_SERVICE_ROLE_KEY ใน Environment Variables`;
    }
    return `ติดสิทธิ์ RLS/Permission ของ Supabase (${message}${details ? ` | ${details}` : ''})`;
  }

  return [
    message || fallback,
    code ? `[${code}]` : '',
    details ? `details: ${details}` : '',
    hint ? `hint: ${hint}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function validateScheduleWindow(
  startsAtIso: string | null,
  endsAtIso: string | null
): string | null {
  if (startsAtIso && endsAtIso) {
    const startMs = new Date(startsAtIso).getTime();
    const endMs = new Date(endsAtIso).getTime();
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs <= startMs) {
      return 'เวลาสิ้นสุด (ends_at) ต้องมากกว่าเวลาเริ่มแสดง (starts_at)';
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('event_popups')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      if (isMissingPopupsTableError(error)) {
        return NextResponse.json({
          success: true,
          popups: [] as EventPopupRecord[],
          tableMissing: true,
        });
      }
      return NextResponse.json(
        { success: false, error: formatSupabaseError(error, 'ไม่สามารถโหลดรายการ Pop-up ได้') },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      popups: (data || []) as EventPopupRecord[],
      tableMissing: false,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการ Pop-up ได้';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as EventPopupMutationBody;
    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json(
        { success: false, error: 'กรุณากรอกชื่อแคมเปญ Pop-up (Title)' },
        { status: 400 }
      );
    }

    const parsedStartsAt = parsePublishedAtInput(body.starts_at);
    if (parsedStartsAt.error) {
      return NextResponse.json(
        { success: false, error: 'รูปแบบเวลาเริ่มแสดง (starts_at) ไม่ถูกต้อง' },
        { status: 400 }
      );
    }

    const parsedEndsAt = parsePublishedAtInput(body.ends_at);
    if (parsedEndsAt.error) {
      return NextResponse.json(
        { success: false, error: 'รูปแบบเวลาสิ้นสุด (ends_at) ไม่ถูกต้อง' },
        { status: 400 }
      );
    }

    const windowError = validateScheduleWindow(parsedStartsAt.value, parsedEndsAt.value);
    if (windowError) {
      return NextResponse.json({ success: false, error: windowError }, { status: 400 });
    }

    const rawCtaUrl = normalizeNullableText(body.cta_url);
    const safeCtaUrl = rawCtaUrl ? sanitizePopupCtaUrl(rawCtaUrl) : null;
    if (rawCtaUrl && !safeCtaUrl) {
      return NextResponse.json(
        {
          success: false,
          error: 'ลิงก์ปุ่ม (CTA URL) ต้องขึ้นต้นด้วย https://, http://, / หรือ # เท่านั้น',
        },
        { status: 400 }
      );
    }

    const payload = {
      title,
      image_url: normalizeNullableText(body.image_url),
      message: normalizeNullableText(body.message),
      cta_label: normalizeNullableText(body.cta_label),
      cta_url: safeCtaUrl,
      starts_at: parsedStartsAt.value,
      ends_at: parsedEndsAt.value,
      auto_close_seconds: normalizeAutoCloseSeconds(body.auto_close_seconds),
      is_active: Boolean(body.is_active),
    };

    const { data, error } = await supabaseAdmin
      .from('event_popups')
      .insert([payload])
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: formatSupabaseError(error, 'ไม่สามารถสร้าง Pop-up ได้') },
        { status: isMissingPopupsTableError(error) ? 400 : 500 }
      );
    }

    revalidatePath('/');

    return NextResponse.json({
      success: true,
      popup: data as EventPopupRecord,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการสร้าง Pop-up';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as EventPopupMutationBody;
    const popupId = typeof body.id === 'string' ? body.id.trim() : '';

    if (!popupId) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรหัส Pop-up (id) ที่ต้องการแก้ไข' },
        { status: 400 }
      );
    }

    const updatePayload: Record<string, unknown> = {};

    if (body.title !== undefined) {
      const title = String(body.title || '').trim();
      if (!title) {
        return NextResponse.json(
          { success: false, error: 'กรุณากรอกชื่อแคมเปญ Pop-up (Title)' },
          { status: 400 }
        );
      }
      updatePayload.title = title;
    }

    if (body.image_url !== undefined) {
      updatePayload.image_url = normalizeNullableText(body.image_url);
    }

    if (body.message !== undefined) {
      updatePayload.message = normalizeNullableText(body.message);
    }

    if (body.cta_label !== undefined) {
      updatePayload.cta_label = normalizeNullableText(body.cta_label);
    }

    if (body.cta_url !== undefined) {
      const rawCtaUrl = normalizeNullableText(body.cta_url);
      const safeCtaUrl = rawCtaUrl ? sanitizePopupCtaUrl(rawCtaUrl) : null;
      if (rawCtaUrl && !safeCtaUrl) {
        return NextResponse.json(
          {
            success: false,
            error: 'ลิงก์ปุ่ม (CTA URL) ต้องขึ้นต้นด้วย https://, http://, / หรือ # เท่านั้น',
          },
          { status: 400 }
        );
      }
      updatePayload.cta_url = safeCtaUrl;
    }

    let nextStartsAt: string | null | undefined;
    let nextEndsAt: string | null | undefined;

    if (body.starts_at !== undefined) {
      const parsed = parsePublishedAtInput(body.starts_at);
      if (parsed.error) {
        return NextResponse.json(
          { success: false, error: 'รูปแบบเวลาเริ่มแสดง (starts_at) ไม่ถูกต้อง' },
          { status: 400 }
        );
      }
      nextStartsAt = parsed.value;
      updatePayload.starts_at = parsed.value;
    }

    if (body.ends_at !== undefined) {
      const parsed = parsePublishedAtInput(body.ends_at);
      if (parsed.error) {
        return NextResponse.json(
          { success: false, error: 'รูปแบบเวลาสิ้นสุด (ends_at) ไม่ถูกต้อง' },
          { status: 400 }
        );
      }
      nextEndsAt = parsed.value;
      updatePayload.ends_at = parsed.value;
    }

    if (nextStartsAt !== undefined && nextEndsAt !== undefined) {
      const windowError = validateScheduleWindow(nextStartsAt, nextEndsAt);
      if (windowError) {
        return NextResponse.json({ success: false, error: windowError }, { status: 400 });
      }
    }

    if (body.auto_close_seconds !== undefined) {
      updatePayload.auto_close_seconds = normalizeAutoCloseSeconds(body.auto_close_seconds);
    }

    if (body.is_active !== undefined) {
      updatePayload.is_active = Boolean(body.is_active);
    }

    if (Object.keys(updatePayload).length === 0) {
      return NextResponse.json(
        { success: false, error: 'ไม่มีข้อมูลที่ต้องการอัปเดต' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('event_popups')
      .update(updatePayload)
      .eq('id', popupId)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: formatSupabaseError(error, 'ไม่สามารถอัปเดต Pop-up ได้') },
        { status: isMissingPopupsTableError(error) ? 400 : 500 }
      );
    }

    revalidatePath('/');

    return NextResponse.json({
      success: true,
      popup: data as EventPopupRecord,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการอัปเดต Pop-up';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const urlId = request.nextUrl.searchParams.get('id');
    const body = (await request.json().catch(() => ({}))) as { id?: string };
    const popupId = String(body.id ?? urlId ?? '').trim();

    if (!popupId) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรหัส Pop-up (id) ที่ต้องการลบ' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('event_popups')
      .delete()
      .eq('id', popupId)
      .select('id');

    if (error) {
      return NextResponse.json(
        { success: false, error: formatSupabaseError(error, 'ไม่สามารถลบ Pop-up ได้') },
        { status: isMissingPopupsTableError(error) ? 400 : 500 }
      );
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบ Pop-up ที่ต้องการลบ' },
        { status: 404 }
      );
    }

    revalidatePath('/');

    return NextResponse.json({
      success: true,
      deletedId: popupId,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการลบ Pop-up';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
