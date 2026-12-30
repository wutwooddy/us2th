'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, MessageCircle, ShieldCheck, Users } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';

interface ArticleCtaBlockProps {
  articleTitle?: string;
  modelName?: string | null;
}

export default function ArticleCtaBlock({
  articleTitle,
  modelName,
}: ArticleCtaBlockProps) {
  const displayTarget = modelName?.trim() || articleTitle?.trim();

  return (
    <aside
      aria-label="สนใจฝากหารุ่นนี้ บริการฝากหาของและเช็คราคาฟรี US2TH"
      className="mt-10 sm:mt-12 rounded-2xl border border-[#2C3226] bg-[var(--surface-dark-olive)] text-[#F5F3EE] p-5 sm:p-8 overflow-hidden relative text-left"
    >
      <div className="relative z-10 space-y-5">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#C5D1AB]">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>US2TH GLOBAL SOURCING</span>
          </span>
          <h3 className="text-xl sm:text-2xl font-bold !text-[#F5F3EE] font-heading leading-[1.35] break-words">
            สนใจฝากหารุ่นนี้?
          </h3>
          <p className="text-sm sm:text-[15px] text-[#D2D5CA] leading-[1.75] font-sans break-words">
            {displayTarget
              ? `ส่งชื่อรุ่นหรือไซส์ที่ต้องการของ "${displayTarget}" ให้ทีมงาน US2TH ช่วยเช็คราคาเหมาจ่ายจบหน้าบ้านได้ฟรี ไม่มีบวกเพิ่มภายหลัง`
              : 'ส่งลิงก์หรือชื่อรุ่นที่ต้องการจาก StockX, GOAT, Nike, eBay หรือช็อปต่างประเทศ ให้ทีมงาน US2TH ช่วยเช็คราคาเหมาจ่ายจบหน้าบ้านฟรี ไม่มีบวกเพิ่มภายหลัง'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#A4A89B] border-y border-white/10 py-3 font-sans">
          <span>• การันตีของแท้ 100%</span>
          <span>• ราคาเหมาจ่ายจบหน้าบ้าน ไม่มีบวกเพิ่ม</span>
          <span>• รองรับไซส์ใหญ่ US 11–15 / XL–4XL</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            href="/#inquiry"
            className="min-h-[48px] px-4 py-3 bg-[#FDFCF9] hover:bg-[var(--surface-cream)] text-[var(--ink-primary)] text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-all font-heading tracking-wide tactile-btn"
          >
            <span>ฟอร์มฝากหาของ</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>

          <a
            href="https://bit.ly/3FFICJz"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackEvent('click_social_contact', {
                channel: 'line_openchat',
                location: 'article_cta',
              })
            }
            className="min-h-[48px] px-4 py-3 bg-[var(--surface-dark-card)] hover:bg-[#252B20] border border-white/15 text-[#F5F3EE] text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-all font-heading tracking-wide tactile-btn"
          >
            <Users className="w-4 h-4 shrink-0 text-[#C5D1AB]" />
            <span>LINE OpenChat</span>
          </a>

          <a
            href="https://lin.ee/ByS27YW"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackEvent('click_social_contact', {
                channel: 'line_oa',
                location: 'article_cta',
              })
            }
            className="min-h-[48px] px-4 py-3 bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-all font-heading tracking-wide tactile-btn"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>ทักแชท LINE OA</span>
          </a>
        </div>
      </div>
    </aside>
  );
}
