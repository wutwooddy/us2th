'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Clock, Flame } from 'lucide-react';
import type { Article } from '@/lib/mockArticles';
import { formatThaiArticleDate, normalizeCategoryTag } from '@/lib/articleUtils';
import SafeImage from '@/components/SafeImage';

interface EditorialNewsFeedProps {
  articles: Article[];
  /** Show "ดูทั้งหมด" link in the LATEST header (used on homepage, hidden on /journal) */
  showViewAllInLatest?: boolean;
  /** Prioritize hero image loading on /journal where it is above the fold */
  heroPriority?: boolean;
  /** Optional label above the Mixed Grid */
  moreHeading?: string;
}

function CoverWatermark() {
  return (
    <span
      aria-hidden="true"
      className="absolute bottom-2 right-2.5 z-[5] opacity-35 pointer-events-none select-none font-mono font-bold text-[10px] tracking-[0.14em] uppercase text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
    >
      us2th
    </span>
  );
}

function getHeroBadgeLabel(article: Article): string {
  const cat = normalizeCategoryTag(article.category);
  if (cat === 'DROP') return 'HOT DROP';
  return cat;
}

export default function EditorialNewsFeed({
  articles,
  showViewAllInLatest = false,
  heroPriority = false,
  moreHeading = 'ข่าวและบทความทั้งหมด',
}: EditorialNewsFeedProps) {
  if (!articles || articles.length === 0) return null;

  // Lead story: prefer featured article when present, otherwise newest article
  const featuredIndex = articles.findIndex((a) => a.featured);
  const heroArticle = featuredIndex >= 0 ? articles[featuredIndex] : articles[0];
  const remaining = articles.filter((a) => a.id !== heroArticle.id);

  // Put 5 items in Latest when there are <= 5 remaining (avoids a tiny 1-card orphan row below),
  // otherwise put 4 items in Latest to align tightly with Hero height and fill the 3-col Mixed Grid below.
  const latestCount = remaining.length <= 5 ? remaining.length : 4;
  const latestArticles = remaining.slice(0, latestCount);
  const mixedGridArticles = remaining.slice(latestCount);

  const heroCategory = getHeroBadgeLabel(heroArticle);
  const heroDate = formatThaiArticleDate(heroArticle.created_at, heroArticle.date);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ================================================================= */}
      {/* TOP SPLIT: HERO CARD (LEFT 7 COLS) + COMPACT LATEST (RIGHT 5 COLS) */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* 1. HERO CARD (Overlay Typography on Full-Bleed Image) */}
        <Link
          href={`/journal/${heroArticle.slug}`}
          className={`group relative block overflow-hidden rounded-2xl bg-[#111111] border border-[#E5E5E0] hover:border-[#111111]/40 transition-all min-w-0 text-left ${
            latestArticles.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
          }`}
        >
          <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[450px] overflow-hidden bg-[#1A1A1A]">
            <SafeImage
              src={heroArticle.img_url}
              alt={heroArticle.title}
              fetchPriority={heroPriority ? 'high' : undefined}
              loading={heroPriority ? undefined : 'lazy'}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            />

            {/* Dark Bottom Gradient Overlay for High-Legibility White Text */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/10 transition-opacity duration-300 group-hover:from-black/92"
            />
            <CoverWatermark />

            {/* Top-Left Editorial Tag */}
            <div className="absolute top-3.5 left-3.5 sm:top-5 sm:left-5 flex flex-wrap items-center gap-1.5 z-10">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#059669] text-white text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-widest shadow-xs">
                <Flame className="w-3 h-3" />
                {heroCategory}
              </span>
              {heroArticle.featured && heroCategory !== 'HOT DROP' && (
                <span className="px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-xs border border-white/15 text-white text-[10px] sm:text-[11px] font-mono font-semibold uppercase tracking-wider">
                  FEATURED
                </span>
              )}
            </div>

            {/* Bottom Overlay Content */}
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 lg:p-7 z-10 flex flex-col gap-2.5">
              {/* Date & Read Time */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs text-white/85 font-sans">
                {heroDate && <span>{heroDate}</span>}
                {heroDate && (
                  <span className="text-white/40" aria-hidden="true">
                    •
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  {heroArticle.read_time || '4 min read'}
                </span>
              </div>

              {/* Bold White Title */}
              <h3 className="text-lg sm:text-2xl lg:text-[28px] font-bold !text-white leading-[1.3] font-heading line-clamp-3 break-words drop-shadow-xs">
                {heroArticle.title}
              </h3>

              {/* Compact Bottom Action Strip */}
              <div className="pt-1 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 group-hover:bg-[#059669] backdrop-blur-xs border border-white/20 group-hover:border-[#059669] text-white text-xs sm:text-sm font-bold transition-colors font-heading">
                  <span>อ่านต่อ</span>
                  <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>

                <span className="hidden sm:inline-flex items-center text-[11px] font-medium text-white/75 font-sans">
                  รับฝากพรีออเดอร์ของแท้ 100% กับ US2TH
                </span>
              </div>
            </div>
          </div>
        </Link>

        {/* 2. COMPACT LATEST LIST (THE STANDARD Inspired — Right 5 Cols on Desktop) */}
        {latestArticles.length > 0 && (
          <aside
            aria-label="ข่าวล่าสุด"
            className="lg:col-span-5 bg-white border border-[#E5E5E0] rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-w-0"
          >
            <div>
              {/* LATEST Header Bar */}
              <div className="flex items-center justify-between gap-2 pb-3 mb-1 border-b border-[#111111]/15">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full bg-[#059669] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-xs font-mono font-bold uppercase tracking-[0.16em] text-[#111111]">
                    LATEST
                  </span>
                  <span className="text-xs text-[#666666] font-sans truncate">
                    ข่าวอัปเดตล่าสุด
                  </span>
                </div>

                {showViewAllInLatest ? (
                  <Link
                    href="/journal"
                    className="text-xs font-bold text-[#059669] hover:text-[#047857] inline-flex items-center gap-0.5 shrink-0 font-heading"
                  >
                    <span>ทั้งหมด</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <span className="text-[11px] font-mono font-semibold text-[#666666]">
                    {latestArticles.length} STORIES
                  </span>
                )}
              </div>

              {/* Compact Rows: Small Left Thumbnail + Right Meta & 2-Line Headline */}
              <div className="divide-y divide-[#EDEDE8]">
                {latestArticles.map((article) => (
                  <Link
                    key={article.id}
                    href={`/journal/${article.slug}`}
                    className="group flex items-center gap-3 py-2.5 sm:py-3 first:pt-2.5 last:pb-1 transition-colors min-w-0 text-left"
                  >
                    <div className="w-[84px] h-[64px] sm:w-[92px] sm:h-[68px] rounded-lg overflow-hidden bg-[#F4F4F0] border border-[#E5E5E0] shrink-0">
                      <SafeImage
                        src={article.img_url}
                        alt={article.title}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] sm:text-[11px]">
                        <span className="font-mono font-bold uppercase tracking-wider text-[#059669]">
                          {normalizeCategoryTag(article.category)}
                        </span>
                        <span className="text-[#CCCCCC]" aria-hidden="true">
                          •
                        </span>
                        <span className="text-[#666666] font-sans">
                          {formatThaiArticleDate(article.created_at, article.date)}
                        </span>
                      </div>

                      <h4 className="text-[13px] sm:text-sm font-bold text-[#111111] group-hover:text-[#059669] transition-colors leading-[1.38] line-clamp-2 font-heading break-words">
                        {article.title}
                      </h4>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Subtle Preorder Tie-In Footer inside Latest Card */}
            <div className="mt-3 pt-3 border-t border-[#EDEDE8] flex items-center justify-between gap-2 text-xs">
              <span className="text-[#666666] font-sans truncate">
                เจอคู่ที่ใช่ในข่าว? ส่งลิงก์เช็คราคาเหมาจ่ายได้ฟรี
              </span>
              <Link
                href="/#inquiry"
                className="font-bold text-[#111111] hover:text-[#059669] inline-flex items-center gap-1 shrink-0 font-heading transition-colors"
              >
                <span>ฝากหาของ</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#059669]" />
              </Link>
            </div>
          </aside>
        )}
      </div>

      {/* ================================================================= */}
      {/* BOTTOM MIXED GRID: 3-COL DESKTOP (OVERLAY + COMPACT CARD)         */}
      {/* ON MOBILE (< sm): COMPACT HORIZONTAL ROWS FOR ONE-HANDED READING  */}
      {/* ================================================================= */}
      {mixedGridArticles.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-[#E5E5E0] pb-2.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#059669]">
                MORE STORIES
              </span>
              <span className="text-[#CCCCCC]" aria-hidden="true">
                /
              </span>
              <h3 className="text-sm sm:text-base font-bold text-[#111111] font-heading">
                {moreHeading}
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[#666666]">
              {mixedGridArticles.length} บทความ
            </span>
          </div>

          {/* Mobile: Compact divided list | Tablet: 2-col grid | Desktop: 3-col Mixed Grid */}
          <div className="flex flex-col divide-y divide-[#E5E5E0] bg-white sm:bg-transparent border border-[#E5E5E0] sm:border-0 rounded-2xl sm:rounded-none px-3.5 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4 lg:gap-5 sm:divide-y-0">
            {mixedGridArticles.map((article, idx) => {
              // Checkerboard rhythm on 3-column desktop:
              // Row 1: Overlay, Card, Overlay | Row 2: Card, Overlay, Card
              const isOverlayCard = idx % 2 === 0;
              const category = normalizeCategoryTag(article.category);
              const dateLabel = formatThaiArticleDate(article.created_at, article.date);

              if (isOverlayCard) {
                return (
                  <Link
                    key={article.id}
                    href={`/journal/${article.slug}`}
                    className="group block min-w-0 text-left py-3 sm:py-0"
                  >
                    {/* Mobile (< sm): Compact Horizontal Row */}
                    <div className="flex sm:hidden items-center gap-3 min-w-0">
                      <div className="w-[88px] h-[66px] rounded-lg overflow-hidden bg-[#F4F4F0] border border-[#E5E5E0] shrink-0">
                        <SafeImage
                          src={article.img_url}
                          alt={article.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <span className="font-mono font-bold uppercase tracking-wider text-[#059669]">
                            {category}
                          </span>
                          <span className="text-[#CCCCCC]">•</span>
                          <span className="text-[#666666] font-sans">{dateLabel}</span>
                        </div>
                        <h4 className="text-[13px] font-bold text-[#111111] group-hover:text-[#059669] leading-[1.38] line-clamp-2 font-heading break-words">
                          {article.title}
                        </h4>
                      </div>
                    </div>

                    {/* Tablet & Desktop (sm+): Editorial Overlay Card */}
                    <div className="hidden sm:block relative h-full min-h-[248px] rounded-xl overflow-hidden bg-[#111111] border border-[#E5E5E0] hover:border-[#111111]/40 transition-all">
                      <SafeImage
                        src={article.img_url}
                        alt={article.title}
                        loading="lazy"
                        draggable={false}
                        onContextMenu={(e) => e.preventDefault()}
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/5"
                      />
                      <CoverWatermark />

                      <div className="relative z-10 h-full min-h-[248px] p-4 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded bg-[#059669] text-white text-[10px] font-mono font-bold uppercase tracking-wider">
                            {category}
                          </span>
                          <span className="w-7 h-7 rounded-full bg-black/45 backdrop-blur-xs border border-white/20 text-white group-hover:bg-[#059669] group-hover:border-[#059669] flex items-center justify-center transition-colors">
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 text-[11px] text-white/80 font-sans">
                            <span>{dateLabel}</span>
                            <span className="text-white/40">•</span>
                            <span>{article.read_time || '4 min read'}</span>
                          </div>
                          <h4 className="text-base font-bold !text-white leading-[1.35] line-clamp-2 font-heading break-words">
                            {article.title}
                          </h4>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              }

              // Compact Standard Card (2-line headline below image, NO long excerpt)
              return (
                <Link
                  key={article.id}
                  href={`/journal/${article.slug}`}
                  className="group block min-w-0 text-left py-3 sm:py-0"
                >
                  {/* Mobile (< sm): Compact Horizontal Row */}
                  <div className="flex sm:hidden items-center gap-3 min-w-0">
                    <div className="w-[88px] h-[66px] rounded-lg overflow-hidden bg-[#F4F4F0] border border-[#E5E5E0] shrink-0">
                      <SafeImage
                        src={article.img_url}
                        alt={article.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span className="font-mono font-bold uppercase tracking-wider text-[#059669]">
                          {category}
                        </span>
                        <span className="text-[#CCCCCC]">•</span>
                        <span className="text-[#666666] font-sans">{dateLabel}</span>
                      </div>
                      <h4 className="text-[13px] font-bold text-[#111111] group-hover:text-[#059669] leading-[1.38] line-clamp-2 font-heading break-words">
                        {article.title}
                      </h4>
                    </div>
                  </div>

                  {/* Tablet & Desktop (sm+): Compact Image + 2-Line Title Card */}
                  <div className="hidden sm:flex flex-col h-full bg-white border border-[#E5E5E0] hover:border-[#111111]/35 rounded-xl overflow-hidden transition-colors">
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F4F4F0] border-b border-[#EDEDE8]">
                      <SafeImage
                        src={article.img_url}
                        alt={article.title}
                        loading="lazy"
                        draggable={false}
                        onContextMenu={(e) => e.preventDefault()}
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                      <CoverWatermark />
                    </div>

                    <div className="p-3.5 sm:p-4 flex flex-col justify-between flex-1 gap-2.5 min-w-0">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 text-[10px] sm:text-[11px]">
                          <span className="font-mono font-bold uppercase tracking-wider text-[#059669]">
                            {category}
                          </span>
                          <span className="text-[#CCCCCC]" aria-hidden="true">
                            /
                          </span>
                          <span className="text-[#666666] font-sans">
                            {article.read_time || '4 min read'}
                          </span>
                        </div>

                        <h4 className="text-[15px] font-bold text-[#111111] group-hover:text-[#059669] transition-colors leading-[1.38] line-clamp-2 font-heading break-words">
                          {article.title}
                        </h4>
                      </div>

                      <div className="pt-2 border-t border-[#F0F0EB] flex items-center justify-between text-[11px] text-[#666666]">
                        <span className="font-sans">{dateLabel}</span>
                        <span className="inline-flex items-center gap-0.5 font-bold text-[#111111] group-hover:text-[#059669] font-heading">
                          <span>อ่านต่อ</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#059669]" />
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
