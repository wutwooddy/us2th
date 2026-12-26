import React from 'react';
import Link from 'next/link';
import { ArrowRight, MessageCircle, ShieldCheck } from 'lucide-react';

interface ArticleCtaBlockProps {
  articleTitle?: string;
}

export default function ArticleCtaBlock({ articleTitle }: ArticleCtaBlockProps) {
  return (
    <aside
      aria-label="บริการฝากหาของและเช็คราคาฟรี US2TH"
      className="mt-10 sm:mt-12 rounded-2xl border border-[#D4D4CE] bg-[#111111] text-white p-5 sm:p-8 overflow-hidden relative text-left"
    >
      <div className="relative z-10 space-y-5">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#34D399]">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>US2TH GLOBAL SOURCING</span>
          </span>
          <h3 className="text-xl sm:text-2xl font-bold text-white font-heading leading-[1.35] break-words">
            สนใจไอเทมรุ่นนี้? ฝาก US2TH หาของและเช็คราคาฟรี
          </h3>
          <p className="text-sm sm:text-[15px] text-[#D4D4CE] leading-[1.75] font-sans break-words">
            {articleTitle
              ? `ส่งชื่อรุ่นหรือลิงก์สินค้าจากบทความ "${articleTitle}" ให้ทีมงานช่วยเช็คราคาเหมาจ่ายจบหน้าบ้านได้ทันที ไม่มีบวกเพิ่มภายหลัง`
              : 'ส่งลิงก์หรือชื่อรุ่นที่ต้องการจาก StockX, GOAT, Nike, eBay หรือช็อปต่างประเทศ ให้ทีมงานช่วยเช็คราคาเหมาจ่ายจบหน้าบ้าน ไม่มีบวกเพิ่มภายหลัง'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#A3A3A3] border-y border-white/10 py-3 font-sans">
          <span>• การันตีของแท้ 100%</span>
          <span>• ราคาเหมาจ่ายจบหน้าบ้าน ไม่มีบวกเพิ่ม</span>
          <span>• รองรับไซส์ใหญ่ US 11–15 / XL–4XL</span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            href="/#inquiry"
            className="min-h-[48px] flex-1 px-5 py-3 bg-white hover:bg-[#F4F4F0] text-[#111111] text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-all font-heading tracking-wide tactile-btn"
          >
            <span>ฝากหาของ / เช็คราคาฟรี</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>

          <a
            href="https://lin.ee/ByS27YW"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] flex-1 px-5 py-3 bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-all font-heading tracking-wide tactile-btn"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>ทักแชท LINE OA</span>
          </a>
        </div>
      </div>
    </aside>
  );
}
