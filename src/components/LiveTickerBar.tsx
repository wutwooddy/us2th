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
      className="w-full bg-[var(--surface-dark-olive)] text-[#F5F3EE] border-b border-white/10 overflow-x-hidden"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 text-xs min-w-0">
        {/* Left: Today's date + Latest Published Story */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#C5D1AB] shrink-0">
            <span className="w-2 h-2 rounded-full bg-[#C5D1AB] animate-pulse" />
            <Calendar className="w-3 h-3 hidden sm:inline" />
            <span>{todayLabel}</span>
          </span>

          <span className="text-white/25 shrink-0" aria-hidden="true">
            |
          </span>

          {latestArticle ? (
            <Link
              href={`/journal/${latestArticle.slug}`}
              className="group flex items-center gap-2 min-w-0 flex-1 hover:text-[#C5D1AB] transition-colors"
            >
              <span className="px-1.5 py-0.5 rounded bg-[var(--brand-olive)] text-[10px] font-mono font-bold uppercase tracking-wider text-[#F5F3EE] shrink-0">
                NEWS
              </span>
              <span className="truncate font-sans font-medium text-[#F5F3EE]/95 group-hover:text-[#C5D1AB]">
                {latestArticle.title}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#C5D1AB] shrink-0 hidden sm:inline" />
            </Link>
          ) : (
            <span className="truncate text-[#F5F3EE]/80 font-sans">
              อัปเดตข่าวสนีกเกอร์ สตรีทแวร์ และดีลนำเข้าของแท้ทุกวัน
            </span>
          )}
        </div>

        {/* Right: Flash Sale Status Pill */}
        <div className="flex items-center shrink-0">
          {activeDealsCount > 0 ? (
            <Link
              href="/#flashsale"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--brand-olive)]/45 hover:bg-[var(--brand-olive)]/70 border border-[#8F9E6E]/45 text-[#E8EAE2] text-[11px] font-bold font-heading transition-colors"
            >
              <Zap className="w-3.5 h-3.5 text-[#C5D1AB] shrink-0" />
              <span>Flash Deal เปิดรับ {activeDealsCount} รายการ</span>
            </Link>
          ) : (
            <Link
              href="/#inquiry"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface-dark-card)] hover:bg-[#252A20] border border-white/15 text-[#F5F3EE]/90 text-[11px] font-semibold font-heading transition-colors"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#C5D1AB] shrink-0" />
              <span>ฝากหาของ / เช็คราคาเหมาจ่ายฟรี</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
