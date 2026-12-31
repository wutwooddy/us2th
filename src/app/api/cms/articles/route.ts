import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import {
  normalizeArticlePlacement,
  normalizeArticleStatus,
  normalizeCategoryTag,
  normalizeSortOrder,
  parsePublishedAtInput,
} from '@/lib/articleUtils';
import { generateEnglishSlug, normalizeTagToken } from '@/lib/facebookPostParser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
}

interface ArticleMutationBody {
  id?: number;
  action?: string;
  originalSlug?: string | null;
  title?: string;
  slug?: string;
  category?: string;
  read_time?: string;
  img_url?: string | null;
  gallery_images?: string[] | null;
  tags?: string[] | null;
  excerpt?: string | null;
  content?: string;
  status?: string;
  published_at?: string | null;
  model_name?: string | null;
  style_code?: string | null;
  release_date?: string | null;
  retail_price?: string | null;
  show_release_specs?: boolean;
  show_image_credit?: boolean;
  image_credit?: string | null;
  placement?: string | null;
  sort_order?: number | string | null;
  featured?: boolean;
}

function isAuthorized(request: NextRequest): boolean {
  const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
  const providedPassword = request.headers.get('x-admin-password');
  return Boolean(providedPassword && providedPassword === adminPassword);
}

function isMissingColumnError(error: PostgrestLikeError | null): boolean {
  if (!error) return false;
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /column|schema cache/i.test(error.message || '')
  );
}

function formatSupabaseError(error: PostgrestLikeError | null, fallback: string): string {
  if (!error) return fallback;

  const code = error.code || '';
  const message = error.message || '';
  const details = error.details || '';
  const hint = error.hint || '';

  if (code === '42501' || /row-level security|permission denied/i.test(message)) {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return `ติดสิทธิ์ RLS/Permission ของ Supabase (${message}) — กรุณาตั้งค่า SUPABASE_SERVICE_ROLE_KEY ใน Environment Variables ของเซิร์ฟเวอร์`;
    }
    return `ติดสิทธิ์ RLS/Permission ของ Supabase (${message}${details ? ` | ${details}` : ''})`;
  }

  if (code === '23505') {
    return `ข้อมูลซ้ำ (เช่น Slug ถูกใช้งานแล้ว): ${details || message}`;
  }

  const parts = [
    message || fallback,
    code ? `[${code}]` : '',
    details ? `details: ${details}` : '',
    hint ? `hint: ${hint}` : '',
  ].filter(Boolean);

  return parts.join(' ');
}

function revalidateArticleRoutes(slugs: Array<string | null | undefined>) {
  revalidatePath('/');
  revalidatePath('/journal');
  revalidatePath('/sitemap.xml');
  revalidatePath('/rss.xml');

  const uniqueSlugs = Array.from(
    new Set(
      slugs
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean)
    )
  );

  for (const slug of uniqueSlugs) {
    revalidatePath(`/journal/${slug}`);
  }
}

function buildArticlePayloads(body: ArticleMutationBody) {
  const title = String(body.title || '').trim();
  const content = String(body.content || '');
  const rawTags = Array.isArray(body.tags)
    ? Array.from(
        new Set(
          body.tags
            .map((t) => normalizeTagToken(String(t)))
            .filter(Boolean)
        )
      )
    : [];

  let finalSlug = String(body.slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  if (!finalSlug) {
    const base = generateEnglishSlug(title, {
      tags: rawTags,
      fallbackText: content,
      maxLength: 48,
    });
    finalSlug = body.originalSlug?.trim() || `${base}-${Date.now().toString().slice(-4)}`;
  }

  const normalizedGallery = Array.isArray(body.gallery_images)
    ? Array.from(
        new Set(
          body.gallery_images
            .map((u) => (typeof u === 'string' ? u.trim() : ''))
            .filter(Boolean)
        )
      )
    : [];

  const rawImgUrl = typeof body.img_url === 'string' ? body.img_url.trim() : '';
  const coverUrl = normalizedGallery[0] || rawImgUrl || null;
  const status = normalizeArticleStatus(body.status);
  const parsedPublishedAt = parsePublishedAtInput(body.published_at);

  const basePayload: Record<string, unknown> = {
    title,
    slug: finalSlug,
    category: normalizeCategoryTag(body.category),
    read_time: String(body.read_time || '').trim() || '5 min read',
    img_url: coverUrl,
    excerpt: typeof body.excerpt === 'string' && body.excerpt.trim() ? body.excerpt.trim() : null,
    content,
  };

  const optionalPayload: Record<string, unknown> = {
    status,
    published_at: parsedPublishedAt.value,
    gallery_images: normalizedGallery,
    tags: rawTags,
    model_name:
      typeof body.model_name === 'string' && body.model_name.trim()
        ? body.model_name.trim()
        : null,
    style_code:
      typeof body.style_code === 'string' && body.style_code.trim()
        ? body.style_code.trim()
        : null,
    release_date:
      typeof body.release_date === 'string' && body.release_date.trim()
        ? body.release_date.trim()
        : null,
    retail_price:
      typeof body.retail_price === 'string' && body.retail_price.trim()
        ? body.retail_price.trim()
        : null,
    show_release_specs: Boolean(body.show_release_specs),
    show_image_credit: Boolean(body.show_image_credit),
    image_credit:
      typeof body.image_credit === 'string' && body.image_credit.trim()
        ? body.image_credit.trim()
        : null,
    placement: normalizeArticlePlacement(body.placement),
    sort_order: normalizeSortOrder(body.sort_order),
  };

  return {
    title,
    finalSlug,
    status,
    publishedAt: parsedPublishedAt.value,
    publishedAtError: parsedPublishedAt.error,
    rawTags,
    basePayload,
    optionalPayload,
  };
}

async function executeWithSchemaFallback(
  operation: (payload: Record<string, unknown>) => PromiseLike<{
    data: Record<string, unknown> | null;
    error: PostgrestLikeError | null;
  }>,
  basePayload: Record<string, unknown>,
  optionalPayload: Record<string, unknown>
) {
  const optionalColumnNames = Object.keys(optionalPayload);
  const missingColumns: string[] = [];
  const workingPayload: Record<string, unknown> = {
    ...basePayload,
    ...optionalPayload,
  };

  let res = await operation(workingPayload);

  for (let attempt = 0; attempt <= optionalColumnNames.length + 1 && res.error; attempt++) {
    const err = res.error;
    const msg = err.message || '';

    // Handle NOT NULL constraint on img_url by falling back to placeholder SVG
    if (
      err.code === '23502' &&
      /img_url/i.test(`${msg} ${err.details || ''}`) &&
      !workingPayload.img_url
    ) {
      workingPayload.img_url = '/images/us2th-placeholder.svg';
      res = await operation(workingPayload);
      continue;
    }

    if (!isMissingColumnError(err)) {
      break;
    }

    let removedAny = false;
    for (const col of optionalColumnNames) {
      if (col in workingPayload && msg.includes(col)) {
        delete workingPayload[col];
        if (!missingColumns.includes(col)) missingColumns.push(col);
        removedAny = true;
      }
    }

    if (!removedAny) {
      for (const col of optionalColumnNames) {
        if (col in workingPayload) {
          delete workingPayload[col];
          if (!missingColumns.includes(col)) missingColumns.push(col);
        }
      }
      res = await operation(workingPayload);
      break;
    }

    res = await operation(workingPayload);
  }

  return { res, missingColumns };
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('articles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { success: false, error: formatSupabaseError(error, 'ไม่สามารถโหลดบทความได้') },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      articles: data || [],
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ไม่สามารถโหลดบทความได้';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as ArticleMutationBody;
    const { title, finalSlug, publishedAtError, basePayload, optionalPayload } =
      buildArticlePayloads(body);

    if (publishedAtError) {
      return NextResponse.json(
        { success: false, error: publishedAtError },
        { status: 400 }
      );
    }

    if (!title) {
      return NextResponse.json(
        { success: false, error: 'กรุณากรอกหัวข้อบทความ (Title)' },
        { status: 400 }
      );
    }

    if (!String(basePayload.content || '').trim()) {
      return NextResponse.json(
        { success: false, error: 'กรุณากรอกเนื้อหาบทความ (Content)' },
        { status: 400 }
      );
    }

    const insertBase = {
      ...basePayload,
      featured: Boolean(body.featured),
    };

    const { res, missingColumns } = await executeWithSchemaFallback(
      (payload) => supabaseAdmin.from('articles').insert([payload]).select().single(),
      insertBase,
      optionalPayload
    );

    if (res.error) {
      const statusCode = res.error.code === '23505' ? 409 : 500;
      return NextResponse.json(
        {
          success: false,
          error: formatSupabaseError(res.error, 'ไม่สามารถสร้างบทความได้'),
        },
        { status: statusCode }
      );
    }

    const savedSlug =
      (typeof res.data?.slug === 'string' && res.data.slug) || finalSlug;
    revalidateArticleRoutes([savedSlug]);

    const columnNotice =
      missingColumns.length > 0
        ? `หมายเหตุ: ตาราง landing.articles ยังไม่มีคอลัมน์ (${missingColumns.join(', ')}) ระบบจึงบันทึกฟิลด์ที่มีอยู่ก่อน — กรุณารัน ALTER TABLE ใน Supabase เพื่อเก็บข้อมูลครบถ้วน`
        : undefined;

    return NextResponse.json({
      success: true,
      article: res.data,
      missingColumns,
      columnNotice,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการสร้างบทความ';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as ArticleMutationBody;
    const articleId = Number(body.id);

    if (!Number.isFinite(articleId) || articleId <= 0) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรหัสบทความ (id) ที่ต้องการแก้ไข' },
        { status: 400 }
      );
    }

    // Quick one-click "เผยแพร่ทันที" action from CMS list without rewriting other fields
    if (body.action === 'publish_now') {
      const { res, missingColumns } = await executeWithSchemaFallback(
        (payload) =>
          supabaseAdmin
            .from('articles')
            .update(payload)
            .eq('id', articleId)
            .select()
            .single(),
        {},
        {
          status: 'published',
          published_at: null,
        }
      );

      if (res.error) {
        return NextResponse.json(
          {
            success: false,
            error: formatSupabaseError(res.error, 'ไม่สามารถเปลี่ยนเป็นเผยแพร่ทันทีได้'),
          },
          { status: 500 }
        );
      }

      const savedSlug =
        (typeof res.data?.slug === 'string' && res.data.slug) || body.originalSlug || null;
      revalidateArticleRoutes([savedSlug, body.originalSlug]);

      const columnNotice =
        missingColumns.length > 0
          ? `หมายเหตุ: ตาราง landing.articles ยังไม่มีคอลัมน์ (${missingColumns.join(', ')}) — กรุณารัน ALTER TABLE ใน Supabase`
          : undefined;

      return NextResponse.json({
        success: true,
        article: res.data,
        missingColumns,
        columnNotice,
      });
    }

    const { title, finalSlug, publishedAtError, basePayload, optionalPayload } =
      buildArticlePayloads(body);

    if (publishedAtError) {
      return NextResponse.json(
        { success: false, error: publishedAtError },
        { status: 400 }
      );
    }

    if (!title) {
      return NextResponse.json(
        { success: false, error: 'กรุณากรอกหัวข้อบทความ (Title)' },
        { status: 400 }
      );
    }

    if (!String(basePayload.content || '').trim()) {
      return NextResponse.json(
        { success: false, error: 'กรุณากรอกเนื้อหาบทความ (Content)' },
        { status: 400 }
      );
    }

    const { res, missingColumns } = await executeWithSchemaFallback(
      (payload) =>
        supabaseAdmin
          .from('articles')
          .update(payload)
          .eq('id', articleId)
          .select()
          .single(),
      basePayload,
      optionalPayload
    );

    if (res.error) {
      const statusCode = res.error.code === '23505' ? 409 : 500;
      return NextResponse.json(
        {
          success: false,
          error: formatSupabaseError(res.error, 'ไม่สามารถอัปเดตบทความได้'),
        },
        { status: statusCode }
      );
    }

    const savedSlug =
      (typeof res.data?.slug === 'string' && res.data.slug) || finalSlug;
    revalidateArticleRoutes([savedSlug, body.originalSlug]);

    const columnNotice =
      missingColumns.length > 0
        ? `หมายเหตุ: ตาราง landing.articles ยังไม่มีคอลัมน์ (${missingColumns.join(', ')}) ระบบจึงบันทึกฟิลด์ที่มีอยู่ก่อน — กรุณารัน ALTER TABLE ใน Supabase เพื่อเก็บข้อมูลครบถ้วน`
        : undefined;

    return NextResponse.json({
      success: true,
      article: res.data,
      missingColumns,
      columnNotice,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการอัปเดตบทความ';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const urlId = request.nextUrl.searchParams.get('id');
    const body = (await request.json().catch(() => ({}))) as {
      id?: number | string;
      slug?: string | null;
    };

    const articleId = Number(body.id ?? urlId);
    if (!Number.isFinite(articleId) || articleId <= 0) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรหัสบทความ (id) ที่ต้องการลบ' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('articles')
      .delete()
      .eq('id', articleId)
      .select('id, slug');

    if (error) {
      return NextResponse.json(
        {
          success: false,
          error: formatSupabaseError(error, 'ไม่สามารถลบบทความได้'),
        },
        { status: 500 }
      );
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: `ไม่พบบทความที่ต้องการลบ (id: ${articleId}) หรือไม่มีสิทธิ์ลบข้อมูลในตาราง landing.articles`,
        },
        { status: 404 }
      );
    }

    const deletedSlug =
      (typeof data[0]?.slug === 'string' && data[0].slug) || body.slug || null;
    revalidateArticleRoutes([deletedSlug, body.slug]);

    return NextResponse.json({
      success: true,
      deletedId: articleId,
      slug: deletedSlug,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการลบบทความ';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
