'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Clock } from 'lucide-react';
import { Article } from '@/lib/mockArticles';
import {
  JOURNAL_CATEGORIES,
  formatThaiArticleDate,
  normalizeCategoryTag,
} from '@/lib/articleUtils';
import SafeImage from '@/components/SafeImage';

interface JournalArchiveClientProps {
  articles: Article[];
}

export default function JournalArchiveClient({ articles }: JournalArchiveClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const availableCategories = useMemo(() => {
    const present = new Set(articles.map((a) => normalizeCategoryTag(a.category)));
    const ordered = JOURNAL_CATEGORIES.filter((cat) => present.has(cat));
    const extras = Array.from(present).filter(
      (cat) => !(JOURNAL_CATEGORIES as readonly string[]).includes(cat)
    );
    return ['ALL', ...ordered, ...extras];
  }, [articles]);

  const filteredArticles = useMemo(() => {
    if (selectedCategory === 'ALL') return articles;
    return articles.filter(
      (article) => normalizeCategoryTag(article.category) === selectedCategory
    );
  }, [articles, selectedCategory]);

  const featuredArticle = filteredArticles[0];
  const restArticles = filteredArticles.slice(1);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Category Filter Pills (wraps cleanly on 360px mobile, 44px touch targets) */}
      <div
        role="tablist"
        aria-label="หมวดหมู่บทความ US2TH Journal"
        className="flex flex-wrap items-center gap-2 pb-4 border-b border-[#E5E5E0]"
      >
        {availableCategories.map((cat) => {
          const isActive = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#555555] border border-[#D4D4CE] hover:border-[#111111] hover:text-[#111111]'
              }`}
            >
              {cat === 'ALL' ? `ALL (${articles.length})` : cat}
            </button>
          );
        })}
      </div>

      {filteredArticles.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#666666] bg-white border border-[#E5E5E0] rounded-2xl">
          ยังไม่มีบทความในหมวดหมู่นี้
        </div>
      ) : (
        <>
          {/* Lead Featured Story */}
          {featuredArticle && (
            <Link
              href={`/journal/${featuredArticle.slug}`}
              className="group block bg-white border border-[#E5E5E0] hover:border-[#C8C8C0] rounded-2xl overflow-hidden transition-colors"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[380px] relative overflow-hidden bg-[#F4F4F0]">
                  <SafeImage
                    src={featuredArticle.img_url}
                    alt={featuredArticle.title}
                    fetchPriority="high"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700 ease-out"
                  />
                </div>

                <div className="lg:col-span-5 p-5 sm:p-8 flex flex-col justify-between bg-white text-left min-w-0">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5 mb-3">
                      <span className="bg-[#111111] text-white px-2.5 py-1 rounded text-[11px] font-mono font-semibold uppercase tracking-widest">
                        {normalizeCategoryTag(featuredArticle.category)}
                      </span>
                      <span className="text-xs text-[#666666] inline-flex items-center gap-1 font-sans">
                        <Clock className="w-3.5 h-3.5" />
                        {featuredArticle.read_time || '4 min read'}
                      </span>
                    </div>

                    <h2 className="text-xl sm:text-2xl lg:text-[26px] font-bold text-[#111111] group-hover:text-[#059669] transition-colors leading-[1.35] font-heading mb-3 break-words">
                      {featuredArticle.title}
                    </h2>

                    {featuredArticle.excerpt && (
                      <p className="text-sm sm:text-[15px] text-[#555555] leading-[1.75] line-clamp-3 font-sans mb-6 break-words">
                        {featuredArticle.excerpt}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E5E5E0] pt-4 text-xs sm:text-sm">
                    <span className="text-[#666666] font-sans">
                      {formatThaiArticleDate(featuredArticle.created_at, featuredArticle.date)}
                    </span>
                    <span className="min-h-[44px] inline-flex items-center gap-1 font-bold text-[#111111] group-hover:text-[#059669] font-heading">
                      อ่านต่อ <ArrowUpRight className="w-4 h-4 text-[#059669]" />
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          )}

          {/* Archive Grid: 1 col mobile -> 2 cols tablet -> 3 cols desktop */}
          {restArticles.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 lg:gap-x-8 gap-y-8 lg:gap-y-10">
              {restArticles.map((article) => (
                <Link
                  key={article.id}
                  href={`/journal/${article.slug}`}
                  className="group flex flex-col justify-between text-left min-w-0 border-b border-[#E5E5E0] pb-6 hover:border-[#111111]/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="aspect-[16/10] w-full relative overflow-hidden rounded-xl bg-[#F4F4F0] mb-4 border border-[#E5E5E0]">
                      <SafeImage
                        src={article.img_url}
                        alt={article.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mb-2.5">
                      <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#059669]">
                        {normalizeCategoryTag(article.category)}
                      </span>
                      <span className="text-[#CCCCCC]" aria-hidden="true">
                        /
                      </span>
                      <span className="text-xs text-[#666666] font-sans">
                        {article.read_time || '4 min read'}
                      </span>
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-[#111111] mb-2 group-hover:text-[#059669] transition-colors leading-[1.4] font-heading line-clamp-2 break-words">
                      {article.title}
                    </h3>

                    {article.excerpt && (
                      <p className="text-[#555555] text-sm leading-[1.7] line-clamp-2 font-sans break-words">
                        {article.excerpt}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs text-[#666666]">
                    <span className="font-sans">
                      {formatThaiArticleDate(article.created_at, article.date)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#111111] group-hover:text-[#059669] font-heading">
                      อ่านต่อ <ArrowUpRight className="w-3.5 h-3.5 text-[#059669]" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
