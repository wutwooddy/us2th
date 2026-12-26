import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export interface DeliveryRecord {
  id: number;
  title: string;
  country: string;
  category: string;
  price: string;
  image_url: string | null;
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

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('deliveries')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json({
          success: true,
          deliveries: [],
          tableMissing: true,
        });
      }
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      deliveries: (data || []) as DeliveryRecord[],
      tableMissing: false,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ไม่สามารถโหลดผลงานจัดส่งได้';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<DeliveryRecord>;
    const title = String(body.title || '').trim();
    const country = String(body.country || '').trim() || 'USA 🇺🇸';
    const category = String(body.category || '').trim() || 'รองเท้าสนีกเกอร์';
    const price = String(body.price || '').trim();

    if (!title || !price) {
      return NextResponse.json(
        { success: false, error: 'กรุณากรอกชื่อสินค้าและราคาเหมาจบ' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('deliveries')
      .insert([
        {
          title,
          country,
          category,
          price,
          image_url: body.image_url?.trim() || null,
          is_visible: body.is_visible !== false,
          is_pinned: Boolean(body.is_pinned),
        },
      ])
      .select()
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json(
          {
            success: false,
            tableMissing: true,
            error:
              'ยังไม่ได้สร้างตาราง landing.deliveries ใน Supabase กรุณารัน SQL สร้างตารางก่อนบันทึก',
          },
          { status: 400 }
        );
      }
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true, delivery: data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'บันทึกผลงานจัดส่งไม่สำเร็จ';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<DeliveryRecord> & { id?: number };
    if (!body.id) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรหัสรายการที่ต้องการแก้ไข' },
        { status: 400 }
      );
    }

    const updatePayload: Record<string, unknown> = {};
    if (body.title !== undefined) updatePayload.title = body.title.trim();
    if (body.country !== undefined) updatePayload.country = body.country.trim();
    if (body.category !== undefined) updatePayload.category = body.category.trim();
    if (body.price !== undefined) updatePayload.price = body.price.trim();
    if (body.image_url !== undefined) {
      updatePayload.image_url = body.image_url ? body.image_url.trim() : null;
    }
    if (body.is_visible !== undefined) updatePayload.is_visible = Boolean(body.is_visible);
    if (body.is_pinned !== undefined) updatePayload.is_pinned = Boolean(body.is_pinned);

    const { data, error } = await supabaseAdmin
      .from('deliveries')
      .update(updatePayload)
      .eq('id', body.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true, delivery: data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'อัปเดตผลงานจัดส่งไม่สำเร็จ';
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
        { success: false, error: 'ไม่พบรหัสรายการที่ต้องการลบ' },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin.from('deliveries').delete().eq('id', body.id);
    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ลบผลงานจัดส่งไม่สำเร็จ';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
