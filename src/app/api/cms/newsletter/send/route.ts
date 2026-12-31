import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import {
  isArticlePublished,
  isMissingScheduleColumnError,
} from '@/lib/articleUtils';
import {
  buildNewsletterEmailHtml,
  buildNewsletterPlainText,
  type NewsletterArticleItem,
} from '@/lib/newsletterEmailTemplate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SITE_URL = 'https://www.us2th.com';
const RESEND_API_BASE = 'https://api.resend.com';
const RESEND_BATCH_LIMIT = 100;
const EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

interface SubscriberRow {
  id: number;
  email: string;
  unsubscribe_token: string;
}

interface ResendPayload {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
  scheduled_at?: string;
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendSingleResendEmail(
  apiKey: string,
  payload: ResendPayload
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const res = await fetch(`${RESEND_API_BASE}/emails`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    message?: string;
    name?: string;
  };

  if (!res.ok) {
    return {
      ok: false,
      error: data.message || `Resend API error (${res.status})`,
    };
  }
  return { ok: true, id: data.id };
}

async function sendBatchResendEmails(
  apiKey: string,
  payloads: ResendPayload[]
): Promise<{ ok: boolean; sentCount: number; error?: string }> {
  const res = await fetch(`${RESEND_API_BASE}/emails/batch`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payloads),
  });

  const data = (await res.json().catch(() => ({}))) as {
    data?: Array<{ id: string }>;
    message?: string;
  };

  if (!res.ok) {
    return {
      ok: false,
      sentCount: 0,
      error: data.message || `Resend Batch API error (${res.status})`,
    };
  }
  return {
    ok: true,
    sentCount: Array.isArray(data.data) ? data.data.length : payloads.length,
  };
}

function buildSubscriberPayload(params: {
  from: string;
  subject: string;
  introNote: string;
  articles: NewsletterArticleItem[];
  recipientEmail: string;
  unsubscribeToken: string;
  scheduledAtIso?: string | null;
}): ResendPayload {
  const encodedToken = encodeURIComponent(params.unsubscribeToken);
  const unsubscribePageUrl = `${SITE_URL}/unsubscribe?token=${encodedToken}`;
  const oneClickApiUrl = `${SITE_URL}/api/newsletter/unsubscribe?token=${encodedToken}`;

  const html = buildNewsletterEmailHtml({
    subject: params.subject,
    introNote: params.introNote,
    articles: params.articles,
    unsubscribeUrl: unsubscribePageUrl,
  });

  const text = buildNewsletterPlainText({
    subject: params.subject,
    introNote: params.introNote,
    articles: params.articles,
    unsubscribeUrl: unsubscribePageUrl,
  });

  const payload: ResendPayload = {
    from: params.from,
    to: [params.recipientEmail],
    subject: params.subject,
    html,
    text,
    headers: {
      'List-Unsubscribe': `<${oneClickApiUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };

  if (params.scheduledAtIso) {
    payload.scheduled_at = params.scheduledAtIso;
  }

  return payload;
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
    const newsletterFrom = (process.env.NEWSLETTER_FROM || '').trim();

    if (!resendApiKey || !newsletterFrom) {
      const missingVars = [
        !resendApiKey ? 'RESEND_API_KEY' : null,
        !newsletterFrom ? 'NEWSLETTER_FROM' : null,
      ]
        .filter(Boolean)
        .join(' และ ');

      return NextResponse.json(
        {
          success: false,
          code: 'ENV_MISSING',
          error: `ยังไม่ได้ตั้งค่า Environment Variable (${missingVars}) ในระบบ กรุณาเพิ่มค่าดังกล่าวใน .env.local / Vercel Project Settings ก่อนส่งอีเมลครับ`,
        },
        { status: 400 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      mode?: unknown;
      subject?: unknown;
      introNote?: unknown;
      articleIds?: unknown;
      testEmail?: unknown;
      scheduledAt?: unknown;
    } | null;

    const mode = body?.mode === 'test' ? 'test' : body?.mode === 'broadcast' ? 'broadcast' : null;
    if (!mode) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุโหมดการส่ง (test หรือ broadcast)' },
        { status: 400 }
      );
    }

    const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
    const introNote = typeof body?.introNote === 'string' ? body.introNote.trim() : '';
    if (!subject) {
      return NextResponse.json(
        { success: false, error: 'กรุณากรอกหัวข้ออีเมล (Subject)' },
        { status: 400 }
      );
    }

    const rawIds = Array.isArray(body?.articleIds) ? body.articleIds : [];
    const articleIds = Array.from(
      new Set(
        rawIds.filter(
          (id): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0
        )
      )
    );

    if (articleIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'กรุณาคัดเลือกบทความอย่างน้อย 1 บทความก่อนส่ง' },
        { status: 400 }
      );
    }

    if (articleIds.length > 12) {
      return NextResponse.json(
        { success: false, error: 'เลือกบทความได้สูงสุด 12 บทความต่อฉบับ (แนะนำ 3–5 บทความ)' },
        { status: 400 }
      );
    }

    // Parse optional scheduledAt (ISO 8601)
    let scheduledAtIso: string | null = null;
    if (typeof body?.scheduledAt === 'string' && body.scheduledAt.trim()) {
      const parsedDate = new Date(body.scheduledAt.trim());
      if (Number.isNaN(parsedDate.getTime())) {
        return NextResponse.json(
          { success: false, error: 'รูปแบบวันและเวลาตั้งเวลาส่งไม่ถูกต้อง' },
          { status: 400 }
        );
      }
      const nowMs = Date.now();
      const diffMs = parsedDate.getTime() - nowMs;
      if (diffMs < 60 * 1000) {
        return NextResponse.json(
          { success: false, error: 'เวลาที่ตั้งไว้ต้องอยู่ในอนาคตอย่างน้อย 1 นาทีจากปัจจุบัน' },
          { status: 400 }
        );
      }
      if (diffMs > 30 * 24 * 60 * 60 * 1000) {
        return NextResponse.json(
          { success: false, error: 'Resend รองรับการตั้งเวลาส่งล่วงหน้าได้สูงสุด 30 วันครับ' },
          { status: 400 }
        );
      }
      scheduledAtIso = parsedDate.toISOString();
    }

    // Load selected published & due articles and preserve exact chosen order
    const now = new Date();
    const nowIso = now.toISOString();
    const nowMs = now.getTime();

    type SendArticleRow = NewsletterArticleItem & { status?: string | null };

    let loadedRows: SendArticleRow[] = [];
    const primaryArticlesRes = await supabaseAdmin
      .from('articles')
      .select('id, title, slug, category, excerpt, img_url, status, published_at, created_at, read_time')
      .in('id', articleIds)
      .eq('status', 'published')
      .or(`published_at.is.null,published_at.lte.${nowIso}`);

    if (!primaryArticlesRes.error) {
      loadedRows = (primaryArticlesRes.data || []) as SendArticleRow[];
    } else if (isMissingScheduleColumnError(primaryArticlesRes.error)) {
      const fallbackRes = await supabaseAdmin
        .from('articles')
        .select('id, title, slug, category, excerpt, img_url, status, created_at, read_time')
        .in('id', articleIds);

      if (fallbackRes.error) {
        return NextResponse.json(
          { success: false, error: `ไม่สามารถดึงข้อมูลบทความได้: ${fallbackRes.error.message}` },
          { status: 500 }
        );
      }
      loadedRows = (fallbackRes.data || []) as SendArticleRow[];
    } else {
      return NextResponse.json(
        { success: false, error: `ไม่สามารถดึงข้อมูลบทความได้: ${primaryArticlesRes.error.message}` },
        { status: 500 }
      );
    }

    const articleMap = new Map(
      loadedRows
        .filter((a) => isArticlePublished(a, nowMs))
        .map((a) => [a.id, a])
    );
    const orderedArticles = articleIds
      .map((id) => articleMap.get(id))
      .filter((a): a is SendArticleRow => Boolean(a && a.slug?.trim()));

    if (orderedArticles.length === 0) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบบทความที่เผยแพร่แล้วและถึงเวลาเผยแพร่แล้วในรายการที่เลือก' },
        { status: 404 }
      );
    }

    // =========================================================================
    // MODE 1: TEST SEND TO 1 ADMIN EMAIL
    // =========================================================================
    if (mode === 'test') {
      const testEmail =
        typeof body?.testEmail === 'string' ? body.testEmail.trim().toLowerCase() : '';
      if (!testEmail || testEmail.length > 254 || !EMAIL_REGEX.test(testEmail)) {
        return NextResponse.json(
          { success: false, error: 'กรุณากรอกอีเมลสำหรับส่งทดสอบให้ถูกต้อง' },
          { status: 400 }
        );
      }

      const testSubject = subject.startsWith('[TEST]') ? subject : `[TEST] ${subject}`;
      const previewUnsubscribeUrl = `${SITE_URL}/unsubscribe`;

      const html = buildNewsletterEmailHtml({
        subject,
        introNote,
        articles: orderedArticles,
        unsubscribeUrl: previewUnsubscribeUrl,
      });

      const text = buildNewsletterPlainText({
        subject,
        introNote,
        articles: orderedArticles,
        unsubscribeUrl: previewUnsubscribeUrl,
      });

      const testRes = await sendSingleResendEmail(resendApiKey, {
        from: newsletterFrom,
        to: [testEmail],
        subject: testSubject,
        html,
        text,
      });

      if (!testRes.ok) {
        return NextResponse.json(
          {
            success: false,
            error: `ส่งอีเมลทดสอบไม่สำเร็จ: ${testRes.error || 'ไม่ทราบสาเหตุ'}`,
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        success: true,
        mode: 'test',
        resendId: testRes.id || null,
        message: `ส่งอีเมลทดสอบไปยัง ${testEmail} เรียบร้อยแล้ว กรุณาตรวจสอบใน Inbox ครับ`,
      });
    }

    // =========================================================================
    // MODE 2: BROADCAST TO ALL ACTIVE SUBSCRIBERS (PDPA COMPLIANT)
    // =========================================================================
    const { data: subscribersData, error: subscribersError } = await supabaseAdmin
      .from('newsletter_subscribers')
      .select('id, email, unsubscribe_token')
      .eq('status', 'active')
      .order('created_at', { ascending: true });

    if (subscribersError) {
      if (isMissingTableError(subscribersError)) {
        return NextResponse.json(
          {
            success: false,
            error:
              'ยังไม่ได้สร้างตาราง landing.newsletter_subscribers ใน Supabase กรุณารัน SQL สร้างตารางก่อนส่งครับ',
          },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { success: false, error: subscribersError.message },
        { status: 500 }
      );
    }

    const activeSubscribers = ((subscribersData || []) as SubscriberRow[]).filter(
      (s) => Boolean(s.email?.trim()) && Boolean(s.unsubscribe_token?.trim())
    );

    if (activeSubscribers.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'ยังไม่มีสมาชิกสถานะ active สำหรับส่งอีเมลครับ',
        },
        { status: 400 }
      );
    }

    const payloads = activeSubscribers.map((sub) =>
      buildSubscriberPayload({
        from: newsletterFrom,
        subject,
        introNote,
        articles: orderedArticles,
        recipientEmail: sub.email.trim().toLowerCase(),
        unsubscribeToken: sub.unsubscribe_token.trim(),
        scheduledAtIso,
      })
    );

    let sentCount = 0;
    const sendErrors: string[] = [];

    if (!scheduledAtIso) {
      // Immediate broadcast via Resend Batch API (up to 100 emails per request)
      for (let i = 0; i < payloads.length; i += RESEND_BATCH_LIMIT) {
        const chunk = payloads.slice(i, i + RESEND_BATCH_LIMIT);
        const batchRes = await sendBatchResendEmails(resendApiKey, chunk);
        if (batchRes.ok) {
          sentCount += batchRes.sentCount;
        } else if (batchRes.error) {
          sendErrors.push(batchRes.error);
        }
        if (i + RESEND_BATCH_LIMIT < payloads.length) {
          await sleep(550);
        }
      }
    } else {
      // Scheduled broadcast via Resend single email endpoint (supports scheduled_at + List-Unsubscribe)
      const THROTTLE_GROUP = 2;
      for (let i = 0; i < payloads.length; i += THROTTLE_GROUP) {
        const group = payloads.slice(i, i + THROTTLE_GROUP);
        const results = await Promise.all(
          group.map((item) => sendSingleResendEmail(resendApiKey, item))
        );
        for (const resItem of results) {
          if (resItem.ok) {
            sentCount += 1;
          } else if (resItem.error) {
            sendErrors.push(resItem.error);
          }
        }
        if (i + THROTTLE_GROUP < payloads.length) {
          await sleep(600);
        }
      }
    }

    const campaignStatus =
      sentCount === 0
        ? 'failed'
        : scheduledAtIso
        ? 'scheduled'
        : sendErrors.length > 0
        ? 'partial'
        : 'sent';

    let campaignLogNotice: string | null = null;
    const { error: logError } = await supabaseAdmin
      .from('newsletter_campaigns')
      .insert({
        subject,
        intro_note: introNote || null,
        article_ids: orderedArticles.map((a) => a.id),
        recipient_count: sentCount,
        status: campaignStatus,
        scheduled_at: scheduledAtIso,
        sent_at: !scheduledAtIso && sentCount > 0 ? new Date().toISOString() : null,
      });

    if (logError) {
      if (isMissingTableError(logError)) {
        campaignLogNotice =
          'ส่งอีเมลสำเร็จแล้ว แต่ยังไม่ได้บันทึกประวัติเนื่องจากยังไม่มีตาราง landing.newsletter_campaigns ใน Supabase';
      } else {
        console.error('Failed to log newsletter campaign:', logError.message);
      }
    }

    if (sentCount === 0) {
      return NextResponse.json(
        {
          success: false,
          error: `ส่งอีเมลไม่สำเร็จ: ${sendErrors[0] || 'Resend API ปฏิเสธคำขอ'}`,
        },
        { status: 502 }
      );
    }

    const successMessage = scheduledAtIso
      ? `ตั้งเวลาส่ง US2TH Weekly Digest ให้สมาชิก ${sentCount} คนเรียบร้อยแล้ว!`
      : sendErrors.length > 0
      ? `ส่งอีเมลสำเร็จ ${sentCount}/${activeSubscribers.length} คน (มีบางรายการไม่สำเร็จ: ${sendErrors[0]})`
      : `ส่ง US2TH Weekly Digest ให้สมาชิก Active ทั้งหมด ${sentCount} คนเรียบร้อยแล้ว!`;

    return NextResponse.json({
      success: true,
      mode: 'broadcast',
      status: campaignStatus,
      recipientCount: sentCount,
      totalActive: activeSubscribers.length,
      scheduledAt: scheduledAtIso,
      campaignLogNotice,
      message: successMessage,
    });
  } catch (err) {
    console.error('Unexpected CMS newsletter send error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างส่งอีเมล',
      },
      { status: 500 }
    );
  }
}
