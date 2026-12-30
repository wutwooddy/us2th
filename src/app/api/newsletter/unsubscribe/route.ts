import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

interface SubscriberRow {
  id: number;
  email: string;
  status: string;
  unsubscribe_token: string | null;
  unsubscribed_at: string | null;
}

interface UnsubscribeOutcome {
  ok: boolean;
  httpStatus: number;
  alreadyUnsubscribed?: boolean;
  maskedEmail?: string;
  message?: string;
  error?: string;
  code?: 'MISSING_INPUT' | 'NOT_FOUND' | 'TABLE_MISSING' | 'SERVER_ERROR';
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /does not exist|could not find the table/i.test(error.message || '')
  );
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

async function processUnsubscribe(params: {
  token?: string;
  email?: string;
}): Promise<UnsubscribeOutcome> {
  const token = (params.token || '').trim();
  const email = (params.email || '').trim().toLowerCase();

  if (!token && !email) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'MISSING_INPUT',
      error: 'กรุณาระบุลิงก์ยืนยัน (token) หรืออีเมลที่ต้องการยกเลิกการรับข่าวสาร',
    };
  }

  if (!token && (!EMAIL_REGEX.test(email) || email.length > 254)) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'MISSING_INPUT',
      error: 'รูปแบบอีเมลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
    };
  }

  const lookupQuery = token
    ? supabaseAdmin
        .from('newsletter_subscribers')
        .select('id, email, status, unsubscribe_token, unsubscribed_at')
        .eq('unsubscribe_token', token)
        .maybeSingle<SubscriberRow>()
    : supabaseAdmin
        .from('newsletter_subscribers')
        .select('id, email, status, unsubscribe_token, unsubscribed_at')
        .eq('email', email)
        .maybeSingle<SubscriberRow>();

  const { data: existing, error: selectError } = await lookupQuery;

  if (selectError) {
    if (isMissingTableError(selectError)) {
      return {
        ok: false,
        httpStatus: 503,
        code: 'TABLE_MISSING',
        error: 'ระบบจัดการสมาชิกข่าวสารยังไม่พร้อมใช้งาน กรุณาลองใหม่อีกครั้ง',
      };
    }
    console.error('Newsletter unsubscribe lookup error:', selectError.message);
    return {
      ok: false,
      httpStatus: 500,
      code: 'SERVER_ERROR',
      error: 'ไม่สามารถตรวจสอบข้อมูลได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
    };
  }

  if (!existing) {
    return {
      ok: false,
      httpStatus: 404,
      code: 'NOT_FOUND',
      error: 'ไม่พบข้อมูลการสมัครรับข่าวสาร หรือลิงก์ยกเลิกไม่ถูกต้อง',
    };
  }

  const masked = maskEmail(existing.email);

  if (existing.status === 'unsubscribed') {
    return {
      ok: true,
      httpStatus: 200,
      alreadyUnsubscribed: true,
      maskedEmail: masked,
      message: 'อีเมลนี้ได้ยกเลิกการรับข่าวสารไปก่อนหน้านี้แล้วครับ',
    };
  }

  const { error: updateError } = await supabaseAdmin
    .from('newsletter_subscribers')
    .update({
      status: 'unsubscribed',
      unsubscribed_at: new Date().toISOString(),
    })
    .eq('id', existing.id);

  if (updateError) {
    console.error('Newsletter unsubscribe update error:', updateError.message);
    return {
      ok: false,
      httpStatus: 500,
      code: 'SERVER_ERROR',
      error: 'ไม่สามารถยกเลิกการรับข่าวสารได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
    };
  }

  return {
    ok: true,
    httpStatus: 200,
    alreadyUnsubscribed: false,
    maskedEmail: masked,
    message: 'ยกเลิกการรับข่าวสารเรียบร้อยแล้ว เราจะไม่ส่งอีเมลสรุปข่าวถึงคุณอีกครับ',
  };
}

export async function POST(request: NextRequest) {
  try {
    const queryToken = request.nextUrl.searchParams.get('token') || '';
    const queryEmail = request.nextUrl.searchParams.get('email') || '';

    let bodyToken = '';
    let bodyEmail = '';

    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const body = (await request.json().catch(() => null)) as {
        token?: unknown;
        email?: unknown;
      } | null;
      bodyToken = typeof body?.token === 'string' ? body.token : '';
      bodyEmail = typeof body?.email === 'string' ? body.email : '';
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      // Supports RFC 8058 List-Unsubscribe-Post one-click requests
      const text = await request.text().catch(() => '');
      const form = new URLSearchParams(text);
      bodyToken = form.get('token') || '';
      bodyEmail = form.get('email') || '';
    }

    const result = await processUnsubscribe({
      token: bodyToken || queryToken,
      email: bodyEmail || queryEmail,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          success: false,
          code: result.code,
          error: result.error,
        },
        { status: result.httpStatus }
      );
    }

    return NextResponse.json(
      {
        success: true,
        alreadyUnsubscribed: Boolean(result.alreadyUnsubscribed),
        email: result.maskedEmail,
        message: result.message,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('Unexpected newsletter unsubscribe POST error:', err);
    return NextResponse.json(
      {
        success: false,
        error: 'เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณาลองใหม่อีกครั้ง',
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get('token') || '';
    const email = request.nextUrl.searchParams.get('email') || '';
    const wantsJson =
      request.nextUrl.searchParams.get('format') === 'json' ||
      (request.headers.get('accept') || '').includes('application/json');

    const result = await processUnsubscribe({ token, email });

    if (wantsJson) {
      if (!result.ok) {
        return NextResponse.json(
          { success: false, code: result.code, error: result.error },
          { status: result.httpStatus }
        );
      }
      return NextResponse.json(
        {
          success: true,
          alreadyUnsubscribed: Boolean(result.alreadyUnsubscribed),
          email: result.maskedEmail,
          message: result.message,
        },
        { status: 200 }
      );
    }

    const redirectUrl = new URL('/unsubscribe', request.url);
    if (result.ok) {
      redirectUrl.searchParams.set(
        'status',
        result.alreadyUnsubscribed ? 'already' : 'success'
      );
      if (result.maskedEmail) {
        redirectUrl.searchParams.set('masked', result.maskedEmail);
      }
    } else {
      redirectUrl.searchParams.set('status', 'invalid');
    }

    return NextResponse.redirect(redirectUrl, { status: 302 });
  } catch (err) {
    console.error('Unexpected newsletter unsubscribe GET error:', err);
    const redirectUrl = new URL('/unsubscribe?status=error', request.url);
    return NextResponse.redirect(redirectUrl, { status: 302 });
  }
}
