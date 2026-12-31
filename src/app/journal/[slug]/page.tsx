import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { ArrowLeft, Clock, Calendar } from 'lucide-react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import SafetyBanner from '@/components/SafetyBanner';
import StickyMobileBottomBar from '@/components/StickyMobileBottomBar';
import ArticleGalleryLightbox from '@/components/ArticleGalleryLightbox';
import ArticleCtaBlock from '@/components/ArticleCtaBlock';
import ArticleReadTracker from '@/components/ArticleReadTracker';
import NewsletterSignup from '@/components/NewsletterSignup';
import { mockArticles } from '@/lib/mockArticles';
import {
  formatThaiArticleDate,
  getArticleEffectiveDate,
  isArticlePublished,
  isMissingScheduleColumnError,
  normalizeCategoryTag,
} from '@/lib/articleUtils';
import { renderMarkdownBlocks } from '@/lib/markdownRenderer';

export const revalidate = 60;

const SITE_URL = 'https://www.us2th.com';

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

async function fetchPublishedArticleBySlug(slug: string) {
  const now = new Date();
  const nowIso = now.toISOString();
  const nowMs = now.getTime();

  const primaryRes = await supabase
    .from('articles')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'published')
    .or(`published_at.is.null,published_at.lte.${nowIso}`)
    .maybeSingle();

  if (!primaryRes.error) {
    if (primaryRes.data && isArticlePublished(primaryRes.data, nowMs)) {
      return primaryRes.data;
    }
    return null;
  }

  if (isMissingScheduleColumnError(primaryRes.error)) {
    const fallbackRes = await supabase
      .from('articles')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();
    if (!fallbackRes.error && fallbackRes.data && isArticlePublished(fallbackRes.data, nowMs)) {
      return fallbackRes.data;
    }
  }

  return null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;

  let article = null;
  try {
    article = await fetchPublishedArticleBySlug(slug);
  } catch {
    // Ignore query error, will try fallback
  }

  if (!article) {
    article = mockArticles.find((a) => a.slug === slug);
  }

  if (!article) {
    return {
      title: 'ไม่พบบทความ | US2TH',
    };
  }

  const pageUrl = `${SITE_URL}/journal/${slug}`;
  const description =
    article.excerpt ||
    'อ่านบทความและข่าวสารสตรีทแวร์ สนีกเกอร์ และการสั่งซื้อของแท้จากต่างประเทศกับ US2TH Journal';

  return {
    title: `${article.title} | US2TH Journal`,
    description,
    alternates: {
      canonical: pageUrl,
    },
    openGraph: {
      title: `${article.title} | US2TH Journal`,
      description,
      url: pageUrl,
      siteName: 'US2TH',
      images: article.img_url ? [{ url: article.img_url }] : [],
      locale: 'th_TH',
      type: 'article',
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description,
      images: article.img_url ? [article.img_url] : [],
    },
  };
}

export default async function ArticlePage({ params }: PageProps) {
  const { slug } = await params;

  let article = null;
  try {
    article = await fetchPublishedArticleBySlug(slug);
  } catch (err) {
    console.error('Supabase query error, fallback to mockup: ', err);
  }

  if (!article) {
    const mock = mockArticles.find((a) => a.slug === slug);
    if (mock) {
      article = mock;
    }
  }

  if (!article) {
    notFound();
  }

  const effectiveDate = getArticleEffectiveDate(article);
  const formattedDate = formatThaiArticleDate(effectiveDate);
  const normalizedCategory = normalizeCategoryTag(article.category);
  const pageUrl = `${SITE_URL}/journal/${slug}`;

  const galleryImages: string[] = [];
  if (Array.isArray(article.gallery_images)) {
    for (const url of article.gallery_images) {
      if (typeof url === 'string' && url.trim() && !galleryImages.includes(url.trim())) {
        galleryImages.push(url.trim());
      }
    }
  }
  if (article.img_url?.trim() && !galleryImages.includes(article.img_url.trim())) {
    galleryImages.unshift(article.img_url.trim());
  }

  const articleTags: string[] = Array.isArray(article.tags)
    ? Array.from(
        new Set(
          article.tags
            .map((t: unknown) =>
              typeof t === 'string' ? t.trim().replace(/^#+/, '') : ''
            )
            .filter(Boolean)
        )
      )
    : [];

  const specRows = [
    { label: 'ชื่อรุ่น (Model)', value: article.model_name?.trim() || '', mono: false },
    { label: 'รหัสสินค้า (Style Code)', value: article.style_code?.trim() || '', mono: true },
    { label: 'วันวางจำหน่าย (Release Date)', value: article.release_date?.trim() || '', mono: false },
    { label: 'ราคาป้ายต่างประเทศ (Retail Price)', value: article.retail_price?.trim() || '', mono: true },
  ].filter((row) => Boolean(row.value));

  const shouldShowReleaseSpecs = Boolean(article.show_release_specs) && specRows.length > 0;

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.excerpt || '',
    image: galleryImages.length > 0 ? galleryImages : article.img_url ? [article.img_url] : [],
    datePublished: effectiveDate || article.created_at,
    dateModified: article.updated_at || effectiveDate || article.created_at,
    author: {
      '@type': 'Organization',
      name: 'US2TH',
      url: SITE_URL,
    },
    publisher: {
      '@type': 'Organization',
      name: 'US2TH',
      url: SITE_URL,
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': pageUrl,
    },
    inLanguage: 'th-TH',
  };

  return (
    <div className="flex flex-col min-h-screen bg-[var(--surface-cream)] text-[var(--ink-primary)] font-sans antialiased overflow-x-hidden selection:bg-[var(--brand-olive)] selection:text-[var(--surface-cream)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <ArticleReadTracker
        title={article.title}
        slug={slug}
        category={normalizedCategory}
      />

      <SafetyBanner />
      <Header />

      <main className="flex-grow max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-24 lg:pb-16 text-left">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <Link
            href="/journal"
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors font-heading"
          >
            <ArrowLeft className="w-4 h-4 text-[var(--brand-olive)]" />
            <span>บทความทั้งหมด</span>
          </Link>

          <Link
            href="/#flashsale"
            className="min-h-[44px] inline-flex items-center text-xs sm:text-sm font-bold text-[var(--brand-olive)] hover:text-[var(--brand-olive-hover)] transition-colors font-heading"
          >
            ดูดีลพิเศษวันนี้ →
          </Link>
        </div>

        <article className="bg-[#FFFFFF] sm:bg-[#FAF9F6] p-5 sm:p-9 lg:p-12 rounded-sm min-w-0">
          {/* Article Header Metadata */}
          <div className="max-w-[70ch] mx-auto">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm mb-5">
              <span className="bg-[var(--brand-olive)] text-white px-2.5 py-1 rounded-none text-xs font-mono font-semibold uppercase tracking-widest">
                {normalizedCategory}
              </span>
              {formattedDate && (
                <span className="text-[var(--ink-muted)] inline-flex items-center gap-1.5 font-sans">
                  <Calendar className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                  {formattedDate}
                </span>
              )}
              <span className="text-[var(--ink-muted)] inline-flex items-center gap-1.5 font-sans">
                <Clock className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                {article.read_time || '4 min read'}
              </span>
            </div>

            {/* Article Title */}
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--ink-primary)] leading-[1.38] mb-7 font-heading break-words">
              {article.title}
            </h1>
          </div>

          {/* Featured Image / Facebook-Style Multi-Image Gallery + Lightbox */}
          <ArticleGalleryLightbox
            images={galleryImages}
            title={article.title}
            showImageCredit={Boolean(article.show_image_credit)}
            imageCredit={article.image_credit || null}
          />

          {/* Optimal Editorial Reading Measure (max-w-[70ch]) */}
          <div className="max-w-[70ch] mx-auto">
            {/* Excerpt Lead */}
            {article.excerpt && (
              <div className="border-l-2 border-[var(--brand-olive)] bg-[var(--surface-cream)] px-5 py-4 rounded-none text-[#3D4138] text-base sm:text-[17px] leading-[1.8] mb-8 font-sans break-words">
                {article.excerpt}
              </div>
            )}

            {/* Content Body (flow-root ensures floated left/right images clear cleanly) */}
            <div className="flow-root space-y-6 text-base sm:text-[17px] leading-[1.8]">
              {renderMarkdownBlocks(article.content || '')}
            </div>

            {/* Article Hashtags (if present) */}
            {articleTags.length > 0 && (
              <div className="mt-8 pt-6 border-t border-[var(--border-warm)] flex flex-wrap gap-2">
                {articleTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1 rounded-full bg-[var(--brand-olive-soft)] text-xs font-semibold text-[var(--brand-olive)] font-sans"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Optional Toggleable Release Specs Table */}
            {shouldShowReleaseSpecs && (
              <section
                aria-label="ข้อมูลรุ่นสินค้า"
                className="mt-8 sm:mt-10 rounded-sm border border-[var(--border-warm)] bg-[var(--surface-cream)] overflow-hidden"
              >
                <div className="px-4 sm:px-6 py-3.5 bg-[var(--surface-dark-olive)] text-[#F5F3EE] flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-bold font-heading tracking-wide">
                    ข้อมูลรุ่นสินค้า (Release Specs)
                  </span>
                  <span className="text-xs font-mono uppercase tracking-widest text-[#C5D1AB]">
                    SPEC SHEET
                  </span>
                </div>
                <dl className="divide-y divide-[var(--border-warm)]">
                  {specRows.map((row) => (
                    <div
                      key={row.label}
                      className="px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4"
                    >
                      <dt className="text-xs sm:text-sm font-semibold text-[var(--ink-muted)] font-heading">
                        {row.label}
                      </dt>
                      <dd
                        className={`text-sm sm:text-[15px] font-bold text-[var(--ink-primary)] break-words sm:text-right ${
                          row.mono ? 'font-mono' : 'font-sans'
                        }`}
                      >
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {/* Automatic US2TH Conversion CTA Block */}
            <ArticleCtaBlock
              articleTitle={article.title}
              modelName={article.model_name}
            />
          </div>
        </article>

        {/* US2TH Weekly Digest Newsletter Opt-in (PDPA Compliant) */}
        <NewsletterSignup className="mt-8 sm:mt-10" />
      </main>

      <Footer />
      <StickyMobileBottomBar />
    </div>
  );
}
