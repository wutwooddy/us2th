import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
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
  sort_order?: number | null;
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

function isMissingSortOrderColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /sort_order/i.test(error.message || '')
  );
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const primaryRes = await supabaseAdmin
      .from('deliveries')
      .select('*')
      .order('sort_order', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(200);

    if (!primaryRes.error) {
      return NextResponse.json({
        success: true,
        deliveries: (primaryRes.data || []) as DeliveryRecord[],
        tableMissing: false,
        sortOrderColumnMissing: false,
      });
    }

    if (isMissingTableError(primaryRes.error)) {
      return NextResponse.json({
        success: true,
        deliveries: [],
        tableMissing: true,
        sortOrderColumnMissing: false,
      });
    }

    if (isMissingSortOrderColumnError(primaryRes.error)) {
      const fallbackRes = await supabaseAdmin
        .from('deliveries')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(200);

      if (fallbackRes.error) {
        return NextResponse.json(
          { success: false, error: fallbackRes.error.message },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        deliveries: (fallbackRes.data || []) as DeliveryRecord[],
        tableMissing: false,
        sortOrderColumnMissing: true,
      });
    }

    return NextResponse.json(
      { success: false, error: primaryRes.error.message },
      { status: 500 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ไม่สามารถโหลดรูปส่งมอบได้';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<DeliveryRecord> & {
      images?: string[];
    };

    const bulkUrls = Array.isArray(body.images)
      ? Array.from(
          new Set(
            body.images
              .map((u) => (typeof u === 'string' ? u.trim() : ''))
              .filter(Boolean)
          )
        )
      : [];

    const singleUrl = typeof body.image_url === 'string' ? body.image_url.trim() : '';
    const urlsToInsert = bulkUrls.length > 0 ? bulkUrls : singleUrl ? [singleUrl] : [];

    if (urlsToInsert.length === 0) {
      return NextResponse.json(
        { success: false, error: 'กรุณาอัปโหลดหรือระบุลิงก์รูปภาพอย่างน้อย 1 รูป' },
        { status: 400 }
      );
    }

    const baseTitle = String(body.title || '').trim() || 'US2TH Delivery';
    const baseCountry = String(body.country || '').trim();
    const baseCategory = String(body.category || '').trim() || 'Delivery';
    const basePrice = String(body.price || '').trim();
    const isVisible = body.is_visible !== false;
    const isPinned = Boolean(body.is_pinned);

    const rows = urlsToInsert.map((url) => ({
      title: baseTitle,
      country: baseCountry,
      category: baseCategory,
      price: basePrice,
      image_url: url,
      is_visible: isVisible,
      is_pinned: isPinned,
    }));

    const { data, error } = await supabaseAdmin
      .from('deliveries')
      .insert(rows)
      .select();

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
    revalidatePath('/journal');
    return NextResponse.json({
      success: true,
      count: data?.length ?? rows.length,
      delivery: data?.[0] || null,
      deliveries: data || [],
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'บันทึกรูปส่งมอบไม่สำเร็จ';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<DeliveryRecord> & {
      id?: number;
      orderedIds?: number[];
    };

    // Batch Drag-and-Drop Reorder Mode: { orderedIds: [id1, id2, ...] }
    if (Array.isArray(body.orderedIds)) {
      const uniqueOrderedIds = Array.from(
        new Set(
          body.orderedIds.filter(
            (id): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0
          )
        )
      );

      if (uniqueOrderedIds.length === 0) {
        return NextResponse.json(
          { success: false, error: 'ไม่พบรายการลำดับรูปที่ต้องการบันทึก' },
          { status: 400 }
        );
      }

      const CHUNK_SIZE = 10;
      for (let i = 0; i < uniqueOrderedIds.length; i += CHUNK_SIZE) {
        const chunk = uniqueOrderedIds.slice(i, i + CHUNK_SIZE);
        const results = await Promise.all(
          chunk.map((id, offset) =>
            supabaseAdmin
              .from('deliveries')
              .update({ sort_order: i + offset + 1 })
              .eq('id', id)
          )
        );

        const failed = results.find((r) => r.error);
        if (failed?.error) {
          if (isMissingSortOrderColumnError(failed.error)) {
            return NextResponse.json(
              {
                success: false,
                sortOrderColumnMissing: true,
                error:
                  'ยังไม่ได้เพิ่มคอลัมน์ sort_order ในตาราง landing.deliveries กรุณารันคำสั่ง SQL เพิ่มคอลัมน์ใน Supabase ก่อนบันทึกลำดับ',
              },
              { status: 400 }
            );
          }
          return NextResponse.json(
            { success: false, error: failed.error.message },
            { status: 500 }
          );
        }
      }

      revalidatePath('/');
      revalidatePath('/journal');
      return NextResponse.json({
        success: true,
        updatedCount: uniqueOrderedIds.length,
      });
    }

    // Single-Item Update Mode
    if (!body.id) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรหัสรายการที่ต้องการแก้ไข' },
        { status: 400 }
      );
    }

    const updatePayload: Record<string, unknown> = {};
    if (body.title !== undefined) updatePayload.title = String(body.title || '').trim() || 'US2TH Delivery';
    if (body.country !== undefined) updatePayload.country = String(body.country || '').trim();
    if (body.category !== undefined) updatePayload.category = String(body.category || '').trim() || 'Delivery';
    if (body.price !== undefined) updatePayload.price = String(body.price || '').trim();
    if (body.image_url !== undefined) {
      updatePayload.image_url = body.image_url ? body.image_url.trim() : null;
    }
    if (body.is_visible !== undefined) updatePayload.is_visible = Boolean(body.is_visible);
    if (body.is_pinned !== undefined) updatePayload.is_pinned = Boolean(body.is_pinned);
    if (body.sort_order !== undefined && typeof body.sort_order === 'number' && Number.isFinite(body.sort_order)) {
      updatePayload.sort_order = Math.trunc(body.sort_order);
    }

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
    revalidatePath('/journal');
    return NextResponse.json({ success: true, delivery: data });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'อัปเดตรายการไม่สำเร็จ';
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

    const { data, error } = await supabaseAdmin
      .from('deliveries')
      .delete()
      .eq('id', body.id)
      .select('id');

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        { success: false, error: `ไม่พบรูปที่ต้องการลบ (id: ${body.id})` },
        { status: 404 }
      );
    }

    revalidatePath('/');
    revalidatePath('/journal');
    return NextResponse.json({ success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ลบรูปไม่สำเร็จ';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
