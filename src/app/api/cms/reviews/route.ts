import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export interface ReviewRecord {
  id: number;
  image_url: string | null;
  customer_name: string;
  customer_role?: string | null;
  badge_text?: string | null;
  product_name?: string | null;
  quote: string | null;
  is_visible: boolean;
  is_pinned: boolean;
  created_at: string;
}

function isAuthorized(request: NextRequest): boolean {
  const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
  const providedPassword = request.headers.get('x-admin-password');
  return Boolean(providedPassword && providedPassword === adminPassword);
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /does not exist|could not find the table/i.test(error.message || '')
  );
}

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /column.*(customer_role|badge_text)|(customer_role|badge_text).*schema cache/i.test(
      error.message || ''
    )
  );
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('reviews')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json({
          success: true,
          reviews: [],
          tableMissing: true,
        });
      }
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      reviews: (data || []) as ReviewRecord[],
      tableMissing: false,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ไม่สามารถโหลดรีวิวได้';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<ReviewRecord>;
    const customerName = String(body.customer_name || '').trim();
    const customerRole = String(body.customer_role || '').trim();
    const badgeText = String(body.badge_text || '').trim() || 'ลูกค้าสั่งซื้อจริง';
    const productName = String(body.product_name || '').trim();
    const quote = String(body.quote || '').trim();

    if (!customerName || (!quote && !productName)) {
      return NextResponse.json(
        { success: false, error: 'กรุณากรอกชื่อลูกค้าและข้อความรีวิว' },
        { status: 400 }
      );
    }

    const fullPayload = {
      image_url: body.image_url?.trim() || null,
      customer_name: customerName,
      customer_role: customerRole || null,
      badge_text: badgeText,
      product_name: productName || customerRole || 'ลูกค้า US2TH',
      quote: quote || null,
      is_visible: body.is_visible !== false,
      is_pinned: Boolean(body.is_pinned),
    };

    let columnNotice: string | undefined;
    let res = await supabaseAdmin.from('reviews').insert([fullPayload]).select().single();

    if (isMissingColumnError(res.error)) {
      columnNotice =
        'ตาราง landing.reviews ยังไม่มีคอลัมน์ customer_role/badge_text จึงบันทึกด้วยฟิลด์พื้นฐานก่อน (รัน ALTER SQL เพื่อเปิดใช้ครบทุกช่อง)';
      res = await supabaseAdmin
        .from('reviews')
        .insert([
          {
            image_url: fullPayload.image_url,
            customer_name: fullPayload.customer_name,
            product_name: fullPayload.product_name,
            quote: fullPayload.quote,
            is_visible: fullPayload.is_visible,
            is_pinned: fullPayload.is_pinned,
          },
        ])
        .select()
        .single();
    }

    if (res.error) {
      if (isMissingTableError(res.error)) {
        return NextResponse.json(
          {
            success: false,
            tableMissing: true,
            error: 'ยังไม่ได้สร้างตาราง landing.reviews ใน Supabase กรุณารัน SQL สร้างตารางก่อนบันทึก',
          },
          { status: 400 }
        );
      }
      return NextResponse.json({ success: false, error: res.error.message }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true, review: res.data, columnNotice });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'บันทึกรีวิวไม่สำเร็จ';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<ReviewRecord> & { id?: number };
    if (!body.id) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรหัสรีวิวที่ต้องการแก้ไข' },
        { status: 400 }
      );
    }

    const updatePayload: Record<string, unknown> = {};
    if (body.image_url !== undefined) {
      updatePayload.image_url = body.image_url ? body.image_url.trim() : null;
    }
    if (body.customer_name !== undefined) {
      updatePayload.customer_name = body.customer_name.trim();
    }
    if (body.customer_role !== undefined) {
      updatePayload.customer_role = body.customer_role ? body.customer_role.trim() : null;
    }
    if (body.badge_text !== undefined) {
      updatePayload.badge_text = body.badge_text
        ? body.badge_text.trim()
        : 'ลูกค้าสั่งซื้อจริง';
    }
    if (body.product_name !== undefined) {
      updatePayload.product_name = body.product_name
        ? body.product_name.trim()
        : (body.customer_role?.trim() || 'ลูกค้า US2TH');
    }
    if (body.quote !== undefined) {
      updatePayload.quote = body.quote ? body.quote.trim() : null;
    }
    if (body.is_visible !== undefined) {
      updatePayload.is_visible = Boolean(body.is_visible);
    }
    if (body.is_pinned !== undefined) {
      updatePayload.is_pinned = Boolean(body.is_pinned);
    }

    let columnNotice: string | undefined;
    let res = await supabaseAdmin
      .from('reviews')
      .update(updatePayload)
      .eq('id', body.id)
      .select()
      .single();

    if (isMissingColumnError(res.error)) {
      columnNotice =
        'ตาราง landing.reviews ยังไม่มีคอลัมน์ customer_role/badge_text จึงอัปเดตด้วยฟิลด์พื้นฐานก่อน (รัน ALTER SQL เพื่อเปิดใช้ครบทุกช่อง)';
      const fallbackPayload = { ...updatePayload };
      delete fallbackPayload.customer_role;
      delete fallbackPayload.badge_text;
      res = await supabaseAdmin
        .from('reviews')
        .update(fallbackPayload)
        .eq('id', body.id)
        .select()
        .single();
    }

    if (res.error) {
      return NextResponse.json({ success: false, error: res.error.message }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true, review: res.data, columnNotice });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'อัปเดตรีวิวไม่สำเร็จ';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { id?: number };
    if (!body.id) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรหัสรีวิวที่ต้องการลบ' },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin.from('reviews').delete().eq('id', body.id);
    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ลบรีวิวไม่สำเร็จ';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
