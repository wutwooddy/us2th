import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export interface NormalizedInquiry {
  id: string | number;
  source_table: 'sourcing_inquiries' | 'inquiries';
  category: string;
  product_details: string;
  contact_info: string;
  status: string;
  created_at: string | null;
  customer_name?: string | null;
  product_url?: string | null;
  budget?: string | null;
}

const VALID_TABLES = new Set(['sourcing_inquiries', 'inquiries']);

function normalizeRow(
  row: Record<string, unknown>,
  table: 'sourcing_inquiries' | 'inquiries'
): NormalizedInquiry {
  const pickString = (...keys: string[]): string => {
    for (const key of keys) {
      const val = row[key];
      if (typeof val === 'string' && val.trim()) return val.trim();
    }
    return '';
  };

  const productDetailsParts = [
    pickString('product_details', 'details', 'product_name', 'item_name', 'message', 'note'),
    pickString('size', 'sizes') ? `ไซส์: ${pickString('size', 'sizes')}` : '',
  ].filter(Boolean);

  const contactParts = [
    pickString('contact_info', 'contact'),
    pickString('line_id') ? `LINE: ${pickString('line_id')}` : '',
    pickString('phone', 'tel') ? `โทร: ${pickString('phone', 'tel')}` : '',
    pickString('facebook', 'fb') ? `FB: ${pickString('facebook', 'fb')}` : '',
    pickString('email') ? `Email: ${pickString('email')}` : '',
  ].filter(Boolean);

  return {
    id: (row.id as string | number) ?? `${table}-${Math.random().toString(36).slice(2, 8)}`,
    source_table: table,
    category: pickString('category', 'item_type', 'type') || 'General',
    product_details: productDetailsParts.join(' • ') || '(ไม่มีรายละเอียด)',
    contact_info: contactParts.join(' | ') || '(ไม่ระบุช่องทางติดต่อ)',
    status: pickString('status') || 'pending',
    created_at: typeof row.created_at === 'string' ? row.created_at : null,
    customer_name: pickString('customer_name', 'name') || null,
    product_url: pickString('product_url', 'url', 'link') || null,
    budget: pickString('budget', 'target_price') || null,
  };
}

function isAuthorized(request: NextRequest): boolean {
  const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
  const providedPassword = request.headers.get('x-admin-password');
  return Boolean(providedPassword && providedPassword === adminPassword);
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const tables: Array<'sourcing_inquiries' | 'inquiries'> = [
    'sourcing_inquiries',
    'inquiries',
  ];
  const combined: NormalizedInquiry[] = [];
  const loadedTables: string[] = [];
  const warnings: string[] = [];

  await Promise.all(
    tables.map(async (table) => {
      try {
        const { data, error } = await supabaseAdmin
          .from(table)
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100);

        if (error) {
          // 42P01 / PGRST205 means table doesn't exist in this schema — skip gracefully
          const code = error.code || '';
          if (
            code === '42P01' ||
            code === 'PGRST205' ||
            /does not exist|could not find the table/i.test(error.message || '')
          ) {
            return;
          }
          warnings.push(`${table}: ${error.message}`);
          return;
        }

        loadedTables.push(table);
        if (Array.isArray(data)) {
          for (const row of data) {
            combined.push(normalizeRow(row as Record<string, unknown>, table));
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        warnings.push(`${table}: ${msg}`);
      }
    })
  );

  combined.sort((a, b) => {
    const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return tB - tA;
  });

  return NextResponse.json({
    success: true,
    inquiries: combined,
    tables: loadedTables,
    warnings,
  });
}

export async function PATCH(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      id?: string | number;
      source_table?: string;
      status?: string;
    };

    if (
      body.id === undefined ||
      !body.source_table ||
      !VALID_TABLES.has(body.source_table) ||
      !body.status
    ) {
      return NextResponse.json(
        { success: false, error: 'ข้อมูลไม่ครบถ้วนสำหรับอัปเดตสถานะ' },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin
      .from(body.source_table)
      .update({ status: body.status })
      .eq('id', body.id);

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'อัปเดตสถานะไม่สำเร็จ';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
