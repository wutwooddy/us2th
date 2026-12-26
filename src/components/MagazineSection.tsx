'use client';

import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { ArrowRight, ArrowUpRight, Clock } from 'lucide-react';
import Link from 'next/link';
import { mockArticles, Article } from '@/lib/mockArticles';
import {
  formatThaiArticleDate,
  isArticlePublished,
  normalizeCategoryTag,
} from '@/lib/articleUtils';
import SafeImage from '@/components/SafeImage';

interface MagazineSectionProps {
  initialArticles?: Article[];
}

export default function MagazineSection({ initialArticles }: MagazineSectionProps) {
  const hasInitial = Boolean(initialArticles && initialArticles.length > 0);
  const [articles, setArticles] = useState<Article[]>(
    hasInitial ? initialArticles! : mockArticles
  );

  useEffect(() => {
    if (hasInitial) return;

    async function fetchArticles() {
      try {
        const { data, error } = await supabase
          .from('articles')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(7);

        if (error) throw error;
        if (data && data.length > 0) {
          const published = (data as Article[]).filter((article) =>
            isArticlePublished(article)
          );
          if (published.length > 0) {
            setArticles(published);
          }
        }
      } catch (err) {
        console.error('Error fetching articles from Supabase: ', err);
      }
    }

    fetchArticles();
  }, [hasInitial]);

  const featuredArticle = articles.find((a) => a.featured) || articles[0];
  const subArticles = articles
    .filter((a) => a.id !== featuredArticle?.id)
    .slice(0, 6);

  if (!featuredArticle) return null;

  return (
    <section
      id="magazine"
      className="w-full bg-[#FBFBFA] py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8 border-b border-[#E5E5E0] text-[#111111] overflow-x-hidden"
    >
      <div className="max-w-[1400px] mx-auto">
        {/* Minimal Editorial Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#111111]/15 pb-5 mb-8 sm:mb-10">
          <div className="min-w-0">
            <span className="block text-[11px] font-mono font-semibold text-[#059669] uppercase tracking-[0.18em] mb-1.5">
              US2TH EDITORIAL
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#111111] font-heading">
              US2TH Journal
            </h2>
            <p className="text-sm sm:text-base text-[#555555] mt-1.5 max-w-xl leading-relaxed font-sans">
              อัปเดตข่าวสนีกเกอร์ รุ่นเปิดตัวใหม่ เทรนด์สตรีทแวร์ และคู่มือเลือกไซส์สำหรับนักสะสม
            </p>
          </div>

          <Link
            href="/journal"
            className="min-h-[44px] px-4 py-2.5 inline-flex items-center justify-center sm:justify-start gap-1.5 text-sm font-bold text-[#111111] bg-white hover:bg-[#F4F4F0] border border-[#D4D4CE] rounded-xl transition-colors font-heading shrink-0 self-start sm:self-auto"
          >
            <span>ดูบทความทั้งหมด</span>
            <ArrowRight className="w-4 h-4 text-[#059669]" />
          </Link>
        </div>

        {/* 1. Featured Story */}
        <Link
          href={`/journal/${featuredArticle.slug}`}
          className="group block mb-10 sm:mb-12 bg-white border border-[#E5E5E0] hover:border-[#C8C8C0] rounded-2xl overflow-hidden transition-colors"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Large Hero Image */}
            <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[400px] relative overflow-hidden bg-[#F4F4F0]">
              <SafeImage
                src={featuredArticle.img_url}
                alt={featuredArticle.title}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700 ease-out"
              />
            </div>

            {/* Clean Editorial Copy */}
            <div className="lg:col-span-5 p-5 sm:p-8 lg:p-10 flex flex-col justify-between bg-white text-left min-w-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono uppercase tracking-widest mb-4">
                  <span className="bg-[#111111] text-white px-2.5 py-1 rounded font-semibold">
                    {normalizeCategoryTag(featuredArticle.category)}
                  </span>
                  <span className="text-[#666666] inline-flex items-center gap-1 font-sans normal-case tracking-normal text-xs">
                    <Clock className="w-3.5 h-3.5" />
                    {featuredArticle.read_time || '4 min read'}
                  </span>
                </div>

                <h3 className="text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-[#111111] mb-3 group-hover:text-[#059669] transition-colors leading-[1.35] font-heading break-words">
                  {featuredArticle.title}
                </h3>

                {featuredArticle.excerpt && (
                  <p className="text-[#555555] text-sm sm:text-[15px] leading-[1.75] mb-6 font-sans line-clamp-3 break-words">
                    {featuredArticle.excerpt}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#E5E5E0] pt-4">
                <span className="text-xs sm:text-sm text-[#666666] font-sans">
                  {formatThaiArticleDate(featuredArticle.created_at, featuredArticle.date)}
                </span>
                <span className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-bold text-[#111111] group-hover:text-[#059669] transition-colors font-heading">
                  <span>อ่านต่อ</span>
                  <ArrowUpRight className="w-4 h-4 text-[#059669] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </span>
              </div>
            </div>
          </div>
        </Link>

        {/* 2. Sub-Stories Grid (1 col mobile / 2 cols tablet / 3 cols desktop, max 6 items) */}
        {subArticles.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 lg:gap-x-8 gap-y-8 lg:gap-y-10">
            {subArticles.map((article) => (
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

                  <h4 className="text-base sm:text-lg font-bold text-[#111111] mb-2 group-hover:text-[#059669] transition-colors leading-[1.4] font-heading line-clamp-2 break-words">
                    {article.title}
                  </h4>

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

        {/* 3. Clean Footer Bar: Archive Link + Subtle Storefront Conversion Tie-in */}
        <div className="mt-10 sm:mt-12 pt-6 border-t border-[#E5E5E0] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <Link
            href="/journal"
            className="min-h-[48px] px-6 py-3 bg-[#111111] hover:bg-[#222222] text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-colors font-heading tactile-btn"
          >
            <span>ดูบทความทั้งหมด</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <Link
            href="/#inquiry"
            className="min-h-[48px] px-5 py-3 bg-white hover:bg-[#ECFDF5] border border-[#D4D4CE] hover:border-[#A7F3D0] text-[#111111] text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors font-sans"
          >
            <span>เจอคู่ที่ใช่ในข่าว? ส่งลิงก์ฝากหาของ / เช็คราคาฟรี</span>
            <ArrowRight className="w-4 h-4 text-[#059669] shrink-0" />
          </Link>
        </div>
      </div>
    </section>
  );
}
