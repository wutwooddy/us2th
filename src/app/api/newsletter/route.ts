import { randomUUID } from 'node:crypto';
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

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /does not exist|could not find the table/i.test(error.message || '')
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
    const rawEmail = typeof body?.email === 'string' ? body.email : '';
    const email = rawEmail.trim().toLowerCase();

    if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        {
          success: false,
          code: 'INVALID_EMAIL',
          error: 'กรุณากรอกอีเมลให้ถูกต้อง เช่น name@example.com',
        },
        { status: 400 }
      );
    }

    const { data: existing, error: selectError } = await supabaseAdmin
      .from('newsletter_subscribers')
      .select('id, email, status, unsubscribe_token, unsubscribed_at')
      .eq('email', email)
      .maybeSingle<SubscriberRow>();

    if (selectError) {
      if (isMissingTableError(selectError)) {
        return NextResponse.json(
          {
            success: false,
            code: 'TABLE_MISSING',
            error:
              'ระบบรับสมัครข่าวสารยังไม่ได้เปิดตารางข้อมูล กรุณาติดต่อผู้ดูแลระบบหรือลองใหม่อีกครั้ง',
          },
          { status: 503 }
        );
      }
      console.error('Newsletter lookup error:', selectError.message);
      return NextResponse.json(
        {
          success: false,
          error: 'ไม่สามารถตรวจสอบข้อมูลได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
        },
        { status: 500 }
      );
    }

    if (existing) {
      if (existing.status === 'active') {
        return NextResponse.json(
          {
            success: true,
            alreadySubscribed: true,
            message: 'อีเมลนี้สมัครรับข่าวสาร US2TH Weekly Digest อยู่แล้วครับ',
          },
          { status: 200 }
        );
      }

      const nextToken = existing.unsubscribe_token || randomUUID();
      const { error: reactivateError } = await supabaseAdmin
        .from('newsletter_subscribers')
        .update({
          status: 'active',
          unsubscribed_at: null,
          unsubscribe_token: nextToken,
        })
        .eq('id', existing.id);

      if (reactivateError) {
        console.error('Newsletter reactivate error:', reactivateError.message);
        return NextResponse.json(
          {
            success: false,
            error: 'ไม่สามารถเปิดรับข่าวสารใหม่ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
          },
          { status: 500 }
        );
      }

      return NextResponse.json(
        {
          success: true,
          resubscribed: true,
          message: 'ยินดีต้อนรับกลับมาครับ! เปิดรับข่าวสาร US2TH Weekly Digest ให้อีกครั้งแล้ว',
        },
        { status: 200 }
      );
    }

    const unsubscribeToken = randomUUID();
    const { error: insertError } = await supabaseAdmin
      .from('newsletter_subscribers')
      .insert({
        email,
        status: 'active',
        unsubscribe_token: unsubscribeToken,
      });

    if (insertError) {
      if (insertError.code === '23505') {
        return NextResponse.json(
          {
            success: true,
            alreadySubscribed: true,
            message: 'อีเมลนี้สมัครรับข่าวสาร US2TH Weekly Digest อยู่แล้วครับ',
          },
          { status: 200 }
        );
      }
      if (isMissingTableError(insertError)) {
        return NextResponse.json(
          {
            success: false,
            code: 'TABLE_MISSING',
            error:
              'ระบบรับสมัครข่าวสารยังไม่ได้เปิดตารางข้อมูล กรุณาติดต่อผู้ดูแลระบบหรือลองใหม่อีกครั้ง',
          },
          { status: 503 }
        );
      }
      console.error('Newsletter insert error:', insertError.message);
      return NextResponse.json(
        {
          success: false,
          error: 'ไม่สามารถบันทึกการสมัครได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        alreadySubscribed: false,
        message: 'สมัครรับข่าวสารสำเร็จ! เตรียมรับสรุปข่าวสนีกเกอร์และดีลของแรร์ทุกสัปดาห์ครับ',
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Unexpected newsletter subscribe error:', err);
    return NextResponse.json(
      {
        success: false,
        error: 'เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณาลองใหม่อีกครั้ง',
      },
      { status: 500 }
    );
  }
}
