'use client';

import { useEffect } from 'react';
import { trackEvent } from '@/lib/analytics';

interface ArticleReadTrackerProps {
  title: string;
  slug: string;
  category: string;
}

export default function ArticleReadTracker({
  title,
  slug,
  category,
}: ArticleReadTrackerProps) {
  useEffect(() => {
    trackEvent('read_article', {
      article_title: title,
      article_slug: slug,
      article_category: category,
    });
  }, [title, slug, category]);

  return null;
}
