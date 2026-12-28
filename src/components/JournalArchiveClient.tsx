'use client';

import React, { useMemo, useState } from 'react';
import type { Article } from '@/lib/mockArticles';
import { JOURNAL_CATEGORIES, normalizeCategoryTag } from '@/lib/articleUtils';
import EditorialNewsFeed from '@/components/EditorialNewsFeed';
import type { ReviewItem } from '@/components/TestimonialsSection';
import type { DeliveryItem } from '@/components/DeliveredGallery';

interface JournalArchiveClientProps {
  articles: Article[];
  reviews?: ReviewItem[];
  deliveries?: DeliveryItem[];
}

export default function JournalArchiveClient({
  articles,
  reviews,
  deliveries,
}: JournalArchiveClientProps) {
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

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Compact Category Filter Pills (wraps cleanly on mobile, 44px touch targets) */}
      <div
        role="tablist"
        aria-label="หมวดหมู่บทความ US2TH Journal"
        className="flex flex-wrap items-center gap-2 pb-3.5 border-b border-[#E5E5E0]"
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
              className={`min-h-[42px] px-3.5 py-1.5 rounded-full text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer ${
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
        <div className="py-12 text-center text-sm text-[#666666] bg-white border border-[#E5E5E0] rounded-2xl">
          ยังไม่มีบทความในหมวดหมู่นี้
        </div>
      ) : (
        <EditorialNewsFeed
          articles={filteredArticles}
          reviews={reviews}
          deliveries={deliveries}
          tieInSeed={2}
          heroPriority
          moreHeading={
            selectedCategory === 'ALL'
              ? 'ข่าวและบทความทั้งหมด'
              : `บทความทั้งหมดในหมวด ${selectedCategory}`
          }
        />
      )}
    </div>
  );
}
