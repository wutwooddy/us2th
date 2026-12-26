import { MetadataRoute } from 'next';
import { supabase } from '@/lib/supabaseClient';
import { isArticlePublished } from '@/lib/articleUtils';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://www.us2th.com';

  // 1. Base Static URLs
  const staticUrls: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/journal`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
  ];

  // 2. Fetch dynamic published articles from Supabase
  try {
    const { data: articles } = await supabase
      .from('articles')
      .select('*')
      .order('created_at', { ascending: false });

    const publishedArticles = (articles || []).filter((article) =>
      isArticlePublished(article)
    );

    if (publishedArticles.length > 0) {
      const articleUrls: MetadataRoute.Sitemap = publishedArticles.map((article) => ({
        url: `${baseUrl}/journal/${article.slug}`,
        lastModified: article.created_at ? new Date(article.created_at) : new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      }));

      return [...staticUrls, ...articleUrls];
    }
  } catch (error) {
    console.error('Error generating dynamic sitemap: ', error);
  }

  return staticUrls;
}
