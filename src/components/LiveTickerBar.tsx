import React from 'react';
import Link from 'next/link';
import { Zap, ArrowUpRight, Calendar } from 'lucide-react';
import type { Article } from '@/lib/mockArticles';

interface LiveTickerBarProps {
  latestArticle: Article | null;
  activeDealsCount: number;
}

function getTodayThaiDate(): string {
  try {
    return new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return '';
  }
}

export default function LiveTickerBar({
  latestArticle,
  activeDealsCount,
}: LiveTickerBarProps) {
  const todayLabel = getTodayThaiDate();

  return (
    <div
      role="region"
      aria-label="อัปเดตข่าวและดีลวันนี้"
      className="w-full bg-[#F5F4EF] text-[#111111] border-b border-[#E5E2DA] overflow-x-hidden"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 text-[13px] sm:text-sm min-w-0">
        {/* Left: Today's date + Latest Published Story */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-mono font-semibold text-[#1A3A2B] shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#1A3A2B] animate-pulse" />
            <Calendar className="w-3.5 h-3.5 hidden sm:inline text-[#1A3A2B]" />
            <span>{todayLabel}</span>
          </span>

          <span className="text-[#CFCBC0] shrink-0" aria-hidden="true">
            |
          </span>

          {latestArticle ? (
            <Link
              href={`/journal/${latestArticle.slug}`}
              className="group flex items-center gap-2 min-w-0 flex-1 hover:text-[#1A3A2B] transition-colors"
            >
              <span className="px-2 py-0.5 rounded-[2px] bg-[#1A3A2B] text-xs font-mono font-bold uppercase tracking-[0.06em] text-white shrink-0 leading-tight">
                NEWS
              </span>
              <span className="truncate font-sans font-medium text-[#111111] group-hover:text-[#1A3A2B] transition-colors">
                {latestArticle.title}
              </span>
              <ArrowUpRight className="w-4 h-4 text-[#1A3A2B] shrink-0 hidden sm:inline transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          ) : (
            <span className="truncate text-[#4A4A4A] font-sans">
              อัปเดตข่าวสนีกเกอร์ สตรีทแวร์ และดีลนำเข้าของแท้ทุกวัน
            </span>
          )}
        </div>

        {/* Right: Flash Sale Status Pill */}
        <div className="flex items-center shrink-0">
          {activeDealsCount > 0 ? (
            <Link
              href="/#flashsale"
              className="inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-1 rounded-full bg-[#FFFFFF] hover:bg-[#1A3A2B] border border-[#1A3A2B]/25 hover:border-[#1A3A2B] text-[#1A3A2B] hover:text-white text-[13px] font-semibold font-heading transition-colors group"
            >
              <Zap className="w-3.5 h-3.5 text-[#1A3A2B] group-hover:text-white shrink-0 transition-colors" />
              <span>Flash Deal เปิดรับ {activeDealsCount} รายการ</span>
            </Link>
          ) : (
            <Link
              href="/#inquiry"
              className="inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-1 rounded-full bg-[#FFFFFF] hover:bg-[#1A3A2B] border border-[#E5E2DA] hover:border-[#1A3A2B] text-[#111111] hover:text-white text-[13px] font-medium font-heading transition-colors group"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#1A3A2B] group-hover:bg-white shrink-0 transition-colors" />
              <span>ฝากหาของ / เช็คราคาเหมาจ่ายฟรี</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
