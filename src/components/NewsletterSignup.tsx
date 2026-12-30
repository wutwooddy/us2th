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

export type NewsletterSignupVariant = 'default' | 'banner' | 'sidebar' | 'card';

interface NewsletterSignupProps {
  /** Layout preset tailored to placement */
  variant?: NewsletterSignupVariant;
  /** Optional className for outer spacing or grid span control */
  className?: string;
}

const CLIENT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type SubmitStatus =
  | { kind: 'idle' }
  | { kind: 'success'; message: string }
  | { kind: 'already'; message: string }
  | { kind: 'error'; message: string };

const PDPA_NOTICE = 'คุณสามารถกดยกเลิกการรับข่าวสารได้ทุกเมื่อ';

export default function NewsletterSignup({
  variant = 'default',
  className = '',
}: NewsletterSignupProps) {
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
          message:
            data.error || 'ไม่สามารถสมัครรับข่าวสารได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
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

  const renderFeedback = (compact = false) => {
    if (status.kind === 'idle') return null;

    const sizeClass = compact
      ? 'px-2.5 py-1.5 text-[11px] gap-1.5'
      : 'px-4 py-3 text-xs sm:text-sm gap-2.5';
    const iconSize = compact ? 'w-3.5 h-3.5' : 'w-4 h-4';

    if (status.kind === 'success') {
      return (
        <div
          role="status"
          className={`rounded-md bg-[#EEF2F0] border border-[#1A3A2B]/25 text-[#1A3A2B] font-medium flex items-start font-sans ${sizeClass}`}
        >
          <CheckCircle2 className={`${iconSize} text-[#1A3A2B] shrink-0 mt-0.5`} />
          <span>{status.message}</span>
        </div>
      );
    }

    if (status.kind === 'already') {
      return (
        <div
          role="status"
          className={`rounded-md bg-[#FFFFFF] border border-[#E5E2DA] text-[#111111] font-medium flex items-start font-sans ${sizeClass}`}
        >
          <Info className={`${iconSize} text-[#1A3A2B] shrink-0 mt-0.5`} />
          <span>{status.message}</span>
        </div>
      );
    }

    return (
      <div
        role="alert"
        className={`rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] font-medium flex items-start font-sans ${sizeClass}`}
      >
        <AlertCircle className={`${iconSize} text-[#DC2626] shrink-0 mt-0.5`} />
        <span>{status.message}</span>
      </div>
    );
  };

  // =========================================================================
  // VARIANT 1: SIDEBAR (Compact vertical box for homepage / journal sidebars)
  // =========================================================================
  if (variant === 'sidebar') {
    return (
      <aside
        aria-label="สมัครรับข่าวสาร US2TH Weekly Digest"
        className={`rounded-sm bg-[#F5F4EF] border border-[#E5E2DA] p-3 text-left space-y-2 ${className}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-[#1A3A2B]">
            <Mail className="w-3 h-3 shrink-0" />
            <span>WEEKLY DIGEST</span>
          </span>
          <span className="text-[10px] font-mono text-[#666666]">FREE</span>
        </div>

        <p className="text-xs font-bold text-[#111111] leading-snug font-heading">
          สรุปข่าวสนีกเกอร์และดีลของแรร์ส่งเข้าอีเมลทุกสัปดาห์
        </p>

        <form onSubmit={handleSubmit} noValidate className="space-y-1.5">
          <div className="flex items-center gap-1.5">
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
              placeholder="กรอกอีเมลของคุณ..."
              className="flex-1 min-w-0 h-9 bg-[#FFFFFF] border border-[#E5E2DA] focus:border-[#1A3A2B] rounded-md px-2.5 text-xs text-[#111111] placeholder-[#8A877E] outline-none transition-colors font-sans disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={submitting}
              className="h-9 px-3 bg-[#1A3A2B] hover:bg-[#132B20] disabled:opacity-60 text-white text-[11px] font-semibold rounded-md inline-flex items-center justify-center gap-1 transition-colors font-heading shrink-0 cursor-pointer tactile-btn"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <>
                  <span>ติดตาม</span>
                  <ArrowRight className="w-3 h-3 shrink-0" />
                </>
              )}
            </button>
          </div>

          <p className="text-[10px] text-[#666666] leading-tight font-sans">
            {PDPA_NOTICE}
          </p>
        </form>

        {renderFeedback(true)}
      </aside>
    );
  }

  // =========================================================================
  // VARIANT 2: BANNER (Sleek horizontal editorial strip above Footer / section)
  // =========================================================================
  if (variant === 'banner') {
    return (
      <section
        aria-label="สมัครรับข่าวสาร US2TH Weekly Digest"
        className={`rounded-sm bg-[#F5F4EF] border border-[#E5E2DA] px-5 py-6 sm:px-8 sm:py-7 text-left ${className}`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 lg:gap-8">
          <div className="space-y-1.5 max-w-xl min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-[0.2em] text-[#1A3A2B]">
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span>US2TH WEEKLY DIGEST</span>
            </span>
            <h3 className="text-lg sm:text-xl font-bold text-[#111111] font-heading leading-snug">
              รับสรุปข่าวสนีกเกอร์และดีลของแรร์ส่งตรงเข้าอีเมลทุกสัปดาห์
            </h3>
            <p className="text-xs sm:text-sm text-[#666666] font-sans leading-relaxed">
              คัดเฉพาะรุ่นน่าสะสม ดรอปสำคัญ และโปรโมชั่นราคาเหมาจ่ายจบหน้าบ้าน ไม่มีสแปม
            </p>
          </div>

          <div className="w-full lg:w-auto lg:min-w-[420px] space-y-2">
            <form onSubmit={handleSubmit} noValidate className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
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
                  className="flex-1 min-w-0 min-h-[46px] bg-[#FFFFFF] border border-[#E5E2DA] focus:border-[#1A3A2B] rounded-md px-4 text-sm text-[#111111] placeholder-[#8A877E] outline-none transition-colors font-sans disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[46px] px-5 bg-[#1A3A2B] hover:bg-[#132B20] disabled:opacity-60 text-white text-sm font-semibold rounded-md inline-flex items-center justify-center gap-2 transition-all font-heading tracking-wide shrink-0 cursor-pointer tactile-btn"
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
              <p className="text-[11px] text-[#666666] font-sans">
                {PDPA_NOTICE}
              </p>
            </form>

            {renderFeedback(false)}
          </div>
        </div>
      </section>
    );
  }

  // =========================================================================
  // VARIANT 3: CARD (Full-height editorial card for filling /journal grids)
  // =========================================================================
  if (variant === 'card') {
    return (
      <section
        aria-label="สมัครรับข่าวสาร US2TH Weekly Digest"
        className={`h-full flex flex-col justify-between gap-5 rounded-sm bg-[#F5F4EF] border border-[#E5E2DA] p-5 sm:p-6 text-left ${className}`}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-[#E5E2DA] pb-3">
            <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#1A3A2B]">
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span>US2TH WEEKLY DIGEST</span>
            </span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#666666]">
              EDITORIAL PICK
            </span>
          </div>

          <h4 className="text-lg sm:text-xl font-bold text-[#111111] font-heading leading-[1.35]">
            ไม่พลาดทุกดรอปสำคัญ — รับสรุปข่าวสนีกเกอร์และดีลของแรร์ทางอีเมล
          </h4>

          <p className="text-xs sm:text-sm text-[#666666] leading-relaxed font-sans">
            อัปเดตรุ่นลิมิเต็ดเปิดตัวใหม่และดีลนำเข้าของแท้ 100% คัดสรรโดยทีมงาน US2TH ส่งตรงทุกสัปดาห์
          </p>
        </div>

        <div className="space-y-2.5">
          <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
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
                placeholder="name@example.com"
                className="flex-1 min-w-0 min-h-[44px] bg-[#FFFFFF] border border-[#E5E2DA] focus:border-[#1A3A2B] rounded-md px-3.5 text-sm text-[#111111] placeholder-[#8A877E] outline-none transition-colors font-sans disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 bg-[#1A3A2B] hover:bg-[#132B20] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold rounded-md inline-flex items-center justify-center gap-1.5 transition-all font-heading tracking-wide shrink-0 cursor-pointer tactile-btn"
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

            <p className="text-[11px] text-[#666666] font-sans leading-relaxed">
              {PDPA_NOTICE}
            </p>
          </form>

          {renderFeedback(true)}
        </div>
      </section>
    );
  }

  // =========================================================================
  // DEFAULT VARIANT (End of Article / Editorial Content Box)
  // =========================================================================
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
            {PDPA_NOTICE}
          </p>
        </form>

        {renderFeedback(false)}
      </div>
    </section>
  );
}
