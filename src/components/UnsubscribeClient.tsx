'use client';

import React, { useId, useState } from 'react';
import Link from 'next/link';
import {
  MailX,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  BookOpen,
} from 'lucide-react';

interface UnsubscribeClientProps {
  initialToken: string;
  initialEmail: string;
  initialStatus: string;
  initialMaskedEmail: string;
}

const CLIENT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type UiPhase =
  | { kind: 'confirm_token' }
  | { kind: 'manual_email' }
  | { kind: 'success'; message: string; maskedEmail?: string }
  | { kind: 'error'; message: string };

export default function UnsubscribeClient({
  initialToken,
  initialEmail,
  initialStatus,
  initialMaskedEmail,
}: UnsubscribeClientProps) {
  const emailInputId = useId();

  const [emailInput, setEmailInput] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<UiPhase>(() => {
    if (initialStatus === 'success') {
      return {
        kind: 'success',
        maskedEmail: initialMaskedEmail || undefined,
        message: 'ยกเลิกการรับข่าวสารเรียบร้อยแล้ว เราจะไม่ส่งอีเมลสรุปข่าวถึงคุณอีกครับ',
      };
    }
    if (initialStatus === 'already') {
      return {
        kind: 'success',
        maskedEmail: initialMaskedEmail || undefined,
        message: 'อีเมลนี้ได้ยกเลิกการรับข่าวสารไปก่อนหน้านี้แล้วครับ',
      };
    }
    if (initialStatus === 'invalid') {
      return {
        kind: 'error',
        message: 'ไม่พบข้อมูลการสมัครรับข่าวสาร หรือลิงก์ยกเลิกไม่ถูกต้อง',
      };
    }
    if (initialStatus === 'error') {
      return {
        kind: 'error',
        message: 'ไม่สามารถดำเนินการได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
      };
    }
    if (initialToken) {
      return { kind: 'confirm_token' };
    }
    return { kind: 'manual_email' };
  });

  const submitUnsubscribe = async (payload: { token?: string; email?: string }) => {
    setLoading(true);
    try {
      const res = await fetch('/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        email?: string;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.success) {
        setPhase({
          kind: 'error',
          message:
            data.error || 'ไม่สามารถยกเลิกการรับข่าวสารได้ กรุณาตรวจสอบข้อมูลอีกครั้ง',
        });
        return;
      }

      setPhase({
        kind: 'success',
        maskedEmail: data.email || undefined,
        message:
          data.message ||
          'ยกเลิกการรับข่าวสารเรียบร้อยแล้ว เราจะไม่ส่งอีเมลสรุปข่าวถึงคุณอีกครับ',
      });
    } catch {
      setPhase({
        kind: 'error',
        message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmToken = () => {
    void submitUnsubscribe({ token: initialToken });
  };

  const handleManualSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = emailInput.trim().toLowerCase();
    if (!cleaned || !CLIENT_EMAIL_REGEX.test(cleaned)) {
      setPhase({
        kind: 'error',
        message: 'กรุณากรอกอีเมลให้ถูกต้อง เช่น name@example.com',
      });
      return;
    }
    void submitUnsubscribe({ email: cleaned });
  };

  return (
    <section className="w-full max-w-xl mx-auto bg-[#FFFFFF] border border-[#E5E2DA] rounded-sm p-6 sm:p-10 text-left shadow-2xs">
      <div className="space-y-6">
        <div className="space-y-2 border-b border-[#E5E2DA] pb-5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-[0.2em] text-[#1A3A2B]">
            <MailX className="w-3.5 h-3.5 shrink-0" />
            <span>US2TH WEEKLY DIGEST • PDPA</span>
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111111] font-heading leading-snug">
            ยกเลิกการรับข่าวสารทางอีเมล
          </h1>
          <p className="text-sm text-[#666666] leading-relaxed font-sans">
            จัดการความยินยอมในการรับสรุปข่าวสนีกเกอร์และดีลประจำสัปดาห์จาก US2TH โดยไม่ต้องเข้าสู่ระบบ
          </p>
        </div>

        {/* Mode 1: Direct Confirmation with ?token=... */}
        {phase.kind === 'confirm_token' && (
          <div className="space-y-5">
            <div className="rounded-sm bg-[#F5F4EF] border border-[#E5E2DA] p-4 text-sm text-[#333333] leading-relaxed font-sans">
              กดปุ่มด้านล่างเพื่อยืนยันการยกเลิกการรับอีเมล{' '}
              <strong className="text-[#111111]">US2TH Weekly Digest</strong>{' '}
              ระบบจะหยุดส่งอีเมลข่าวสารถึงคุณทันที
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleConfirmToken}
              className="w-full min-h-[48px] px-6 bg-[#1A3A2B] hover:bg-[#132B20] disabled:opacity-60 text-white text-sm font-semibold rounded-md inline-flex items-center justify-center gap-2 transition-all font-heading tracking-wide cursor-pointer tactile-btn"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>กำลังดำเนินการ...</span>
                </>
              ) : (
                <span>ยืนยันยกเลิกการรับข่าวสาร</span>
              )}
            </button>
          </div>
        )}

        {/* Mode 2: Manual Email Fallback (when no token in URL) */}
        {phase.kind === 'manual_email' && (
          <form onSubmit={handleManualSubmit} noValidate className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor={emailInputId}
                className="block text-sm font-semibold text-[#111111] font-heading"
              >
                อีเมลที่ต้องการยกเลิกการรับข่าวสาร
              </label>
              <input
                id={emailInputId}
                type="email"
                name="email"
                inputMode="email"
                autoComplete="email"
                required
                disabled={loading}
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="name@example.com"
                className="w-full min-h-[48px] bg-[#FAFAFA] border border-[#E5E2DA] focus:bg-[#FFFFFF] focus:border-[#1A3A2B] rounded-md px-4 text-sm sm:text-base text-[#111111] placeholder-[#8A877E] outline-none transition-colors font-sans"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] px-6 bg-[#1A3A2B] hover:bg-[#132B20] disabled:opacity-60 text-white text-sm font-semibold rounded-md inline-flex items-center justify-center gap-2 transition-all font-heading tracking-wide cursor-pointer tactile-btn"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>กำลังดำเนินการ...</span>
                </>
              ) : (
                <span>ยืนยันยกเลิกการรับข่าวสาร</span>
              )}
            </button>
          </form>
        )}

        {/* Mode 3: Confirmed Unsubscribed */}
        {phase.kind === 'success' && (
          <div className="space-y-5">
            <div
              role="status"
              className="rounded-sm bg-[#EEF2F0] border border-[#1A3A2B]/25 p-5 space-y-2"
            >
              <div className="flex items-center gap-2 text-[#1A3A2B] font-bold text-base font-heading">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>ยกเลิกการรับข่าวสารสำเร็จ</span>
              </div>
              <p className="text-sm text-[#2A3A31] leading-relaxed font-sans">
                {phase.message}
              </p>
              {phase.maskedEmail && (
                <p className="text-xs font-mono text-[#1A3A2B]/80 pt-1">
                  อีเมล: {phase.maskedEmail}
                </p>
              )}
            </div>

            <p className="text-xs text-[#666666] leading-relaxed font-sans">
              หากในอนาคตคุณต้องการกลับมาติดตามข่าวสารอีกครั้ง สามารถกรอกอีเมลสมัครใหม่ได้ที่หน้า US2TH Journal ทุกเมื่อครับ
            </p>
          </div>
        )}

        {/* Mode 4: Error / Invalid Token */}
        {phase.kind === 'error' && (
          <div className="space-y-4">
            <div
              role="alert"
              className="rounded-sm bg-[#FEF2F2] border border-[#FECACA] p-4 flex items-start gap-2.5 text-sm text-[#B91C1C] font-sans"
            >
              <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              <span>{phase.message}</span>
            </div>

            <button
              type="button"
              onClick={() => setPhase({ kind: 'manual_email' })}
              className="min-h-[44px] px-4 rounded-md bg-[#F5F4EF] hover:bg-[#EAE7DE] border border-[#E5E2DA] text-[#111111] text-xs sm:text-sm font-semibold font-heading transition-colors cursor-pointer"
            >
              กรอกอีเมลเพื่อยกเลิกด้วยตนเอง
            </button>
          </div>
        )}

        {/* Footer Navigation Links */}
        <div className="pt-5 border-t border-[#E5E2DA] flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm font-heading">
          <Link
            href="/"
            className="min-h-[42px] inline-flex items-center gap-1.5 text-[#666666] hover:text-[#111111] font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#1A3A2B]" />
            <span>กลับหน้าหลัก US2TH</span>
          </Link>

          <Link
            href="/journal"
            className="min-h-[42px] inline-flex items-center gap-1.5 text-[#1A3A2B] hover:text-[#132B20] font-semibold transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            <span>อ่าน US2TH Journal</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
