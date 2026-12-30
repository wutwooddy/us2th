'use client';

import React, { useId, useState } from 'react';
import Link from 'next/link';
import {
  Mail,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Info,
  MessageCircle,
} from 'lucide-react';
import { trackEvent } from '@/lib/analytics';

export type NewsletterSignupVariant = 'default' | 'banner' | 'sidebar' | 'card';

interface NewsletterSignupProps {
  /** Layout preset tailored to placement */
  variant?: NewsletterSignupVariant;
  /** Enables 2-column Luxury Editorial layout inside variant="card" (ideal for lg:col-span-2 slots) */
  wide?: boolean;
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
const DIGEST_HIGHLIGHTS = [
  'คัดเฉพาะ 3–5 ข่าวเด่นรายสัปดาห์',
  'ดีลของ Rare และรุ่นลิมิเต็ดก่อนใคร',
  'ไม่ส่งถี่ ไม่สแปม อ่านจบใน 2 นาที',
] as const;

export default function NewsletterSignup({
  variant = 'default',
  wide = false,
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
      ? 'px-2.5 py-1.5 text-xs gap-1.5'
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
          <span className="inline-flex items-center gap-1.5 text-[13px] font-mono font-bold uppercase tracking-[0.07em] text-[#1A3A2B]">
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>WEEKLY DIGEST</span>
          </span>
          <span className="text-[13px] font-mono font-semibold tracking-[0.06em] text-[#4A4A4A]">FREE</span>
        </div>

        <p className="text-sm font-bold text-[#111111] leading-snug font-heading">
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
              className="flex-1 min-w-0 h-9 bg-[#FFFFFF] border border-[#E5E2DA] focus:border-[#1A3A2B] rounded-md px-2.5 text-[13px] text-[#111111] placeholder-[#6B6860] outline-none transition-colors font-sans disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={submitting}
              className="h-9 px-3 bg-[#1A3A2B] hover:bg-[#132B20] disabled:opacity-60 text-white text-[13px] font-semibold rounded-md inline-flex items-center justify-center gap-1 transition-colors font-heading shrink-0 cursor-pointer tactile-btn"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <>
                  <span>ติดตาม</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </>
              )}
            </button>
          </div>

          <p className="text-xs text-[#4A4A4A] leading-snug font-sans">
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
            <span className="inline-flex items-center gap-1.5 text-[13px] sm:text-sm font-mono font-bold uppercase tracking-[0.08em] text-[#1A3A2B]">
              <Mail className="w-4 h-4 shrink-0" />
              <span>US2TH WEEKLY DIGEST</span>
            </span>
            <h3 className="text-lg sm:text-xl font-bold text-[#111111] font-heading leading-snug">
              รับสรุปข่าวสนีกเกอร์และดีลของแรร์ส่งตรงเข้าอีเมลทุกสัปดาห์
            </h3>
            <p className="text-sm text-[#4A4A4A] font-sans leading-relaxed">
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
                  className="flex-1 min-w-0 min-h-[46px] bg-[#FFFFFF] border border-[#E5E2DA] focus:border-[#1A3A2B] rounded-md px-4 text-sm text-[#111111] placeholder-[#6B6860] outline-none transition-colors font-sans disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[46px] px-5 bg-[#1A3A2B] hover:bg-[#132B20] disabled:opacity-60 text-white text-sm font-semibold rounded-md inline-flex items-center justify-center gap-2 transition-all font-heading tracking-[0.04em] shrink-0 cursor-pointer tactile-btn"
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
              <p className="text-[13px] text-[#4A4A4A] font-sans">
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
  // VARIANT 3: CARD (Full-height editorial card for filling /journal & home grids)
  // =========================================================================
  if (variant === 'card') {
    if (wide) {
      return (
        <section
          aria-label="สมัครรับข่าวสาร US2TH Weekly Digest"
          className={`h-auto sm:h-full flex flex-col justify-center rounded-sm bg-[#1A3A2B] text-white border border-[#142D21] p-5 sm:p-7 lg:p-8 text-left ${className}`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Left: Editorial Pitch + 3 Value Bullets */}
            <div className="lg:col-span-7 space-y-3.5 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[13px] sm:text-sm font-mono font-bold uppercase tracking-[0.08em] text-[#D3DFB9]">
                <Mail className="w-4 h-4 shrink-0" />
                <span>US2TH WEEKLY DIGEST</span>
              </div>

              <h4 className="text-xl sm:text-2xl font-bold !text-white font-heading leading-snug">
                รับสรุปข่าวสนีกเกอร์และดีลของ Rare ส่งตรงเข้าอีเมลทุกสัปดาห์
              </h4>

              <p className="text-sm text-white/85 leading-relaxed font-sans">
                ฉบับย่อสำหรับสายสะสม คัดเฉพาะดรอปสำคัญ รุ่นลิมิเต็ด และราคาเหมาจ่ายจบหน้าบ้านจากทีมงาน US2TH
              </p>

              <ul className="space-y-2 pt-1 text-[13px] sm:text-sm text-white/95 font-sans">
                {DIGEST_HIGHLIGHTS.map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-white/12 text-[#C5D1AB] inline-flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 stroke-[2.5]" />
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Right: Crisp Form + PDPA + Quick Concierge Links */}
            <div className="lg:col-span-5 bg-white/[0.07] border border-white/15 rounded-sm p-4 sm:p-5 space-y-3.5 min-w-0">
              <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
                <label htmlFor={inputId} className="block text-[13px] font-semibold text-white/95 font-heading">
                  สมัครรับข่าวฟรี (สัปดาห์ละ 1 ฉบับ)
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
                  placeholder="กรอกอีเมล เช่น name@example.com"
                  className="w-full min-h-[44px] bg-[#FFFFFF] border border-white/20 focus:border-[#C5D1AB] rounded-md px-3.5 text-sm text-[#111111] placeholder-[#8A877E] outline-none transition-colors font-sans disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] px-5 bg-[#111111] hover:bg-black disabled:opacity-60 text-white text-sm font-semibold rounded-md inline-flex items-center justify-center gap-2 transition-all font-heading tracking-wide cursor-pointer tactile-btn"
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
                <p className="text-[13px] text-white/85 font-sans leading-relaxed">
                  {PDPA_NOTICE}
                </p>
              </form>

              {renderFeedback(true)}

              <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[13px] sm:text-sm font-heading">
                <Link
                  href="/#inquiry"
                  className="inline-flex items-center gap-1 text-[#C5D1AB] hover:text-white font-semibold transition-colors"
                >
                  <span>ฝากหาของ / เช็คราคา</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
                <a
                  href="https://bit.ly/3FFICJz"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackEvent('click_social_contact', {
                      channel: 'line_openchat',
                      location: 'newsletter_card_wide',
                    })
                  }
                  className="inline-flex items-center gap-1 text-white/90 hover:text-white font-medium transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#C5D1AB] shrink-0" />
                  <span>LINE OpenChat</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      );
    }

    return (
      <section
        aria-label="สมัครรับข่าวสาร US2TH Weekly Digest"
        className={`h-auto sm:h-full flex flex-col justify-center gap-4 rounded-sm bg-[#F5F4EF] border border-[#E5E2DA] p-5 sm:p-6 text-left ${className}`}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-[#E5E2DA] pb-2.5">
            <span className="inline-flex items-center gap-1.5 text-[13px] sm:text-sm font-mono font-bold uppercase tracking-[0.07em] text-[#1A3A2B]">
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span>US2TH WEEKLY DIGEST</span>
            </span>
            <span className="text-[13px] font-mono font-semibold uppercase tracking-[0.06em] text-[#4A4A4A]">
              FREE
            </span>
          </div>

          <h4 className="text-xl font-bold text-[#111111] font-heading leading-snug">
            ไม่พลาดทุกดรอปสำคัญ — รับสรุปข่าวสนีกเกอร์และดีลของแรร์
          </h4>

          <p className="text-sm text-[#4A4A4A] leading-relaxed font-sans">
            อัปเดตรุ่นลิมิเต็ดเปิดตัวใหม่และดีลของแท้ 100% คัดสรรโดยทีมงาน US2TH
          </p>

          <ul className="space-y-1.5 text-[13px] sm:text-sm text-[#333333] font-sans">
            {DIGEST_HIGHLIGHTS.map((point) => (
              <li key={point} className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#1A3A2B] shrink-0 stroke-[2.5]" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2.5">
          <form onSubmit={handleSubmit} noValidate className="space-y-2">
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
              className="w-full min-h-[44px] bg-[#FFFFFF] border border-[#E5E2DA] focus:border-[#1A3A2B] rounded-md px-3.5 text-sm text-[#111111] placeholder-[#8A877E] outline-none transition-colors font-sans disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] px-5 bg-[#1A3A2B] hover:bg-[#132B20] disabled:opacity-60 text-white text-sm font-semibold rounded-md inline-flex items-center justify-center gap-1.5 transition-all font-heading tracking-wide cursor-pointer tactile-btn"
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
            <p className="text-[13px] text-[#4A4A4A] font-sans leading-relaxed">
              {PDPA_NOTICE}
            </p>
          </form>

          {renderFeedback(true)}

          <div className="pt-2.5 border-t border-[#E5E2DA] flex flex-wrap items-center justify-between gap-2 text-[13px] sm:text-sm font-heading">
            <Link
              href="/#inquiry"
              className="inline-flex items-center gap-1 text-[#111111] hover:text-[#1A3A2B] font-semibold transition-colors"
            >
              <span>ฝากหาของ</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#1A3A2B]" />
            </Link>
            <a
              href="https://bit.ly/3FFICJz"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackEvent('click_social_contact', {
                  channel: 'line_openchat',
                  location: 'newsletter_card_single',
                })
              }
              className="inline-flex items-center gap-1 text-[#1A3A2B] hover:text-[#132B20] font-semibold transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>LINE OpenChat</span>
            </a>
          </div>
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
          <span className="inline-flex items-center gap-1.5 text-[13px] sm:text-sm font-mono font-bold uppercase tracking-[0.08em] text-[#1A3A2B]">
            <Mail className="w-4 h-4 shrink-0" />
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

          <p className="text-[13px] text-[#4A4A4A] font-sans leading-relaxed">
            {PDPA_NOTICE}
          </p>
        </form>

        {renderFeedback(false)}
      </div>
    </section>
  );
}
