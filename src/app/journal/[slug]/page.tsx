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
import SafeImage from '@/components/SafeImage';
import ArticleCtaBlock from '@/components/ArticleCtaBlock';
import { mockArticles } from '@/lib/mockArticles';
import { formatThaiArticleDate, normalizeCategoryTag } from '@/lib/articleUtils';

export const revalidate = 60;

const SITE_URL = 'https://www.us2th.com';

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;

  let article = null;
  try {
    const { data } = await supabase
      .from('articles')
      .select('title, excerpt, img_url, created_at')
      .eq('slug', slug)
      .single();
    if (data) {
      article = data;
    }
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

function renderArticleBlocks(content: string) {
  const blocks = content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    if (block.startsWith('### ')) {
      return (
        <h3
          key={index}
          className="text-lg sm:text-xl font-bold text-[#111111] font-heading leading-[1.4] pt-2 break-words"
        >
          {block.replace(/^###\s+/, '')}
        </h3>
      );
    }

    if (block.startsWith('## ')) {
      return (
        <h2
          key={index}
          className="text-xl sm:text-2xl font-bold text-[#111111] font-heading leading-[1.4] pt-3 break-words"
        >
          {block.replace(/^##\s+/, '')}
        </h2>
      );
    }

    return (
      <p
        key={index}
        className="text-[#333333] text-[15px] sm:text-base lg:text-[17px] leading-[1.75] whitespace-pre-line font-sans break-words"
      >
        {block}
      </p>
    );
  });
}

export default async function ArticlePage({ params }: PageProps) {
  const { slug } = await params;

  let article = null;
  try {
    const { data } = await supabase
      .from('articles')
      .select('*')
      .eq('slug', slug)
      .single();
    if (data) {
      article = data;
    }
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

  const formattedDate = formatThaiArticleDate(article.created_at);
  const normalizedCategory = normalizeCategoryTag(article.category);
  const pageUrl = `${SITE_URL}/journal/${slug}`;

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.excerpt || '',
    image: article.img_url ? [article.img_url] : [],
    datePublished: article.created_at,
    dateModified: article.created_at,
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
    <div className="flex flex-col min-h-screen bg-[#FBFBFA] text-[#111111] font-sans antialiased overflow-x-hidden selection:bg-[#111111] selection:text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />

      <SafetyBanner />
      <Header />

      <main className="flex-grow max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-24 lg:pb-16 text-left">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <Link
            href="/journal"
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-[#555555] hover:text-[#111111] transition-colors font-heading"
          >
            <ArrowLeft className="w-4 h-4 text-[#059669]" />
            <span>บทความทั้งหมด</span>
          </Link>

          <Link
            href="/#flashsale"
            className="min-h-[44px] inline-flex items-center text-xs sm:text-sm font-bold text-[#059669] hover:text-[#047857] transition-colors font-heading"
          >
            ดูดีลพิเศษวันนี้ →
          </Link>
        </div>

        <article className="bg-white border border-[#E5E5E0] p-5 sm:p-8 lg:p-10 rounded-2xl min-w-0">
          {/* Article Header Metadata */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm mb-5">
            <span className="bg-[#111111] text-white px-2.5 py-1 rounded text-[11px] font-mono font-semibold uppercase tracking-widest">
              {normalizedCategory}
            </span>
            {formattedDate && (
              <span className="text-[#666666] inline-flex items-center gap-1.5 font-sans">
                <Calendar className="w-3.5 h-3.5 text-[#666666]" />
                {formattedDate}
              </span>
            )}
            <span className="text-[#666666] inline-flex items-center gap-1.5 font-sans">
              <Clock className="w-3.5 h-3.5 text-[#666666]" />
              {article.read_time || '4 min read'}
            </span>
          </div>

          {/* Article Title */}
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#111111] leading-[1.35] mb-6 font-heading break-words">
            {article.title}
          </h1>

          {/* Featured Image */}
          <div className="w-full aspect-[16/10] relative rounded-xl overflow-hidden mb-7 bg-[#F4F4F0] border border-[#E5E5E0]">
            <SafeImage
              src={article.img_url}
              alt={article.title}
              fetchPriority="high"
              className="w-full h-full object-cover"
            />
          </div>

          {/* Excerpt Lead */}
          {article.excerpt && (
            <div className="border-l-2 border-[#059669] bg-[#FBFBFA] px-4 sm:px-5 py-3.5 rounded-r-xl text-[#444444] text-[15px] sm:text-base leading-[1.75] mb-7 font-sans break-words">
              {article.excerpt}
            </div>
          )}

          {/* Content Body */}
          <div className="space-y-5">
            {renderArticleBlocks(article.content || '')}
          </div>

          {/* Automatic US2TH Conversion CTA Block */}
          <ArticleCtaBlock articleTitle={article.title} />
        </article>
      </main>

      <Footer />
      <StickyMobileBottomBar />
    </div>
  );
}
