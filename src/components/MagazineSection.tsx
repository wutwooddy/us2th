'use client';

import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { mockArticles, Article } from '@/lib/mockArticles';
import {
  isArticlePublished,
  isMissingScheduleColumnError,
  sortArticlesByEffectiveDate,
} from '@/lib/articleUtils';
import EditorialNewsFeed from '@/components/EditorialNewsFeed';
import type { ReviewItem } from '@/components/TestimonialsSection';
import type { DeliveryItem } from '@/components/DeliveredGallery';

interface MagazineSectionProps {
  initialArticles?: Article[];
  initialReviews?: ReviewItem[];
  initialDeliveries?: DeliveryItem[];
}

export default function MagazineSection({
  initialArticles,
  initialReviews,
  initialDeliveries,
}: MagazineSectionProps) {
  const hasInitial = Boolean(initialArticles && initialArticles.length > 0);
  const [articles, setArticles] = useState<Article[]>(
    hasInitial ? initialArticles! : mockArticles
  );

  useEffect(() => {
    if (hasInitial) return;

    async function fetchArticles() {
      try {
        const now = new Date();
        const nowIso = now.toISOString();
        const nowMs = now.getTime();

        let res = await supabase
          .from('articles')
          .select('*')
          .eq('status', 'published')
          .or(`published_at.is.null,published_at.lte.${nowIso}`)
          .order('created_at', { ascending: false })
          .limit(20);

        if (res.error && isMissingScheduleColumnError(res.error)) {
          res = await supabase
            .from('articles')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(20);
        }

        if (res.error) throw res.error;
        if (res.data && res.data.length > 0) {
          const published = sortArticlesByEffectiveDate(
            (res.data as Article[]).filter((article) =>
              isArticlePublished(article, nowMs)
            )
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

  if (articles.length === 0) return null;

  return (
    <section
      id="magazine"
      className="w-full bg-[var(--surface-cream)] py-14 sm:py-16 lg:py-20 px-4 sm:px-6 lg:px-8 border-b border-[var(--border-warm)] text-[var(--ink-primary)] overflow-x-hidden"
    >
      <div className="max-w-[1400px] mx-auto space-y-8 sm:space-y-10">
        {/* Crisp Editorial Masthead */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--ink-primary)]/15 pb-5">
          <div className="min-w-0 text-left">
            <span className="block text-[13px] sm:text-sm font-mono font-bold text-[var(--brand-olive)] uppercase tracking-[0.08em] mb-1.5">
              US2TH EDITORIAL
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)] font-heading">
              US2TH Journal
            </h2>
            <p className="text-sm sm:text-[15px] text-[#4A4A4A] mt-1.5 max-w-xl leading-relaxed font-sans">
              อัปเดตข่าวสนีกเกอร์ รุ่นเปิดตัวใหม่ เทรนด์สตรีทแวร์ และคู่มือเลือกไซส์สำหรับนักสะสม
            </p>
          </div>

          <Link
            href="/journal"
            className="min-h-[44px] px-4 py-2 inline-flex items-center justify-center sm:justify-start gap-1.5 whitespace-nowrap text-sm font-bold text-[var(--ink-primary)] bg-[#FAF9F6] hover:bg-[var(--brand-olive)] hover:text-white rounded-sm transition-colors font-heading shrink-0 self-start sm:self-auto group"
          >
            <span>ดูบทความทั้งหมด</span>
            <ArrowRight className="w-4 h-4 text-[var(--brand-olive)] group-hover:text-white transition-colors" />
          </Link>
        </div>

        {/* Hero Carousel + Compact LATEST + Full-Width Dark Band + Asymmetric Magazine Grid */}
        <EditorialNewsFeed
          articles={articles.slice(0, 17)}
          reviews={initialReviews}
          deliveries={initialDeliveries}
          tieInSeed={1}
          showViewAllInLatest
          moreHeading="ข่าวสนีกเกอร์และสตรีทแวร์ที่น่าสนใจ"
        />

        {/* Compact Footer Action Bar */}
        <div className="pt-4 border-t border-[var(--border-warm)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <Link
            href="/journal"
            className="min-h-[46px] px-5 bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-sm font-bold rounded-sm inline-flex items-center justify-center gap-2 transition-colors font-heading tactile-btn"
          >
            <span>อ่านบทความทั้งหมดใน US2TH Journal</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <Link
            href="/#inquiry"
            className="min-h-[46px] px-4 bg-[#FDFCF9] hover:bg-[var(--brand-olive-soft)] border border-[var(--border-warm)] hover:border-[var(--brand-olive)] text-[var(--ink-primary)] text-sm font-semibold rounded-sm inline-flex items-center justify-center gap-2 transition-colors font-sans"
          >
            <span>เจอคู่ที่ใช่ในข่าว? ส่งลิงก์ฝากหาของ / เช็คราคาฟรี</span>
            <ArrowRight className="w-4 h-4 text-[var(--brand-olive)] shrink-0" />
          </Link>
        </div>
      </div>
    </section>
  );
}
