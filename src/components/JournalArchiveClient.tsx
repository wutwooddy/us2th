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
      {/* Crisp Editorial Category Filter Bar (wraps cleanly on mobile, 44px touch targets) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b-2 border-[var(--ink-primary)]">
        <div
          role="tablist"
          aria-label="หมวดหมู่บทความ US2TH Journal"
          className="flex flex-wrap items-center gap-1.5"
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
                className={`min-h-[42px] px-3.5 py-1.5 rounded-sm text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--brand-olive)] text-white border border-[var(--brand-olive)]'
                    : 'bg-[#FDFCF9] text-[var(--ink-muted)] border border-[var(--border-warm)] hover:border-[var(--brand-olive)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {cat === 'ALL' ? `ALL (${articles.length})` : cat}
              </button>
            );
          })}
        </div>

        <span className="text-[11px] font-mono uppercase tracking-widest text-[var(--ink-muted)]">
          {filteredArticles.length} STORIES
        </span>
      </div>

      {filteredArticles.length === 0 ? (
        <div className="py-12 text-center text-sm text-[var(--ink-muted)] bg-[#FDFCF9] border border-[var(--border-warm)] rounded-sm">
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
