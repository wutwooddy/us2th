'use client';

import React, { useId, useState } from 'react';
import {
  Mail,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Info,
} from 'lucide-react';

interface NewsletterSignupProps {
  /** Optional className for outer spacing control */
  className?: string;
}

const CLIENT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type SubmitStatus =
  | { kind: 'idle' }
  | { kind: 'success'; message: string }
  | { kind: 'already'; message: string }
  | { kind: 'error'; message: string };

export default function NewsletterSignup({ className = '' }: NewsletterSignupProps) {
  const inputId = useId();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<SubmitStatus>({ kind: 'idle' });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();

    if (!cleaned || !CLIENT_EMAIL_REGEX.test(cleaned)) {
      setStatus({
        kind: 'error',
        message: 'กรุณากรอกอีเมลให้ถูกต้อง เช่น name@example.com',
      });
      return;
    }

    setSubmitting(true);
    setStatus({ kind: 'idle' });

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleaned }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        alreadySubscribed?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.success) {
        setStatus({
          kind: 'error',
          message: data.error || 'ไม่สามารถสมัครรับข่าวสารได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
        });
        return;
      }

      if (data.alreadySubscribed) {
        setStatus({
          kind: 'already',
          message:
            data.message || 'อีเมลนี้สมัครรับข่าวสาร US2TH Weekly Digest อยู่แล้วครับ',
        });
        return;
      }

      setEmail('');
      setStatus({
        kind: 'success',
        message:
          data.message ||
          'สมัครรับข่าวสารสำเร็จ! เตรียมรับสรุปข่าวสนีกเกอร์และดีลของแรร์ทุกสัปดาห์ครับ',
      });
    } catch {
      setStatus({
        kind: 'error',
        message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="สมัครรับข่าวสาร US2TH Weekly Digest"
      className={`rounded-sm bg-[#F5F4EF] border border-[#E5E2DA] p-6 sm:p-8 text-left ${className}`}
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-[0.2em] text-[#1A3A2B]">
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>US2TH WEEKLY DIGEST</span>
          </span>
          <h3 className="text-lg sm:text-xl font-bold text-[#111111] font-heading leading-[1.35]">
            US2TH Weekly Digest — รับสรุปข่าวสนีกเกอร์และดีลของแรร์ส่งตรงเข้าอีเมลทุกสัปดาห์
          </h3>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <label htmlFor={inputId} className="sr-only">
              อีเมลของคุณ
            </label>
            <input
              id={inputId}
              type="email"
              name="email"
              inputMode="email"
              autoComplete="email"
              required
              disabled={submitting}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (status.kind !== 'idle') setStatus({ kind: 'idle' });
              }}
              placeholder="กรอกอีเมลของคุณ เช่น name@example.com"
              className="flex-1 min-w-0 min-h-[48px] bg-[#FFFFFF] border border-[#E5E2DA] focus:border-[#1A3A2B] rounded-md px-4 text-sm sm:text-[15px] text-[#111111] placeholder-[#8A877E] outline-none transition-colors font-sans disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] px-6 bg-[#1A3A2B] hover:bg-[#132B20] disabled:opacity-60 text-white text-sm font-semibold rounded-md inline-flex items-center justify-center gap-2 transition-all font-heading tracking-wide shrink-0 cursor-pointer tactile-btn"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>กำลังสมัคร...</span>
                </>
              ) : (
                <>
                  <span>ติดตามข่าว</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </>
              )}
            </button>
          </div>

          <p className="text-xs text-[#666666] font-sans leading-relaxed">
            คุณสามารถกดยกเลิกการรับข่าวสารได้ทุกเมื่อ
          </p>
        </form>

        {status.kind === 'success' && (
          <div
            role="status"
            className="rounded-md bg-[#EEF2F0] border border-[#1A3A2B]/25 px-4 py-3 text-xs sm:text-sm text-[#1A3A2B] font-medium flex items-start gap-2.5 font-sans"
          >
            <CheckCircle2 className="w-4 h-4 text-[#1A3A2B] shrink-0 mt-0.5" />
            <span>{status.message}</span>
          </div>
        )}

        {status.kind === 'already' && (
          <div
            role="status"
            className="rounded-md bg-[#FFFFFF] border border-[#E5E2DA] px-4 py-3 text-xs sm:text-sm text-[#111111] font-medium flex items-start gap-2.5 font-sans"
          >
            <Info className="w-4 h-4 text-[#1A3A2B] shrink-0 mt-0.5" />
            <span>{status.message}</span>
          </div>
        )}

        {status.kind === 'error' && (
          <div
            role="alert"
            className="rounded-md bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs sm:text-sm text-[#B91C1C] font-medium flex items-start gap-2.5 font-sans"
          >
            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            <span>{status.message}</span>
          </div>
        )}
      </div>
    </section>
  );
}
