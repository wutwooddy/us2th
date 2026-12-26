import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { normalizeCategoryTag, toBasicSlug } from '@/lib/articleUtils';

export const dynamic = 'force-dynamic';

interface FeedItem {
  title: string;
  link: string;
  pubDate?: string;
  description?: string;
  imgUrl?: string;
}

function unescapeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&#0*38;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#0*39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function normalizeSourceUrl(url: string): string {
  try {
    const parsed = new URL(unescapeHtmlEntities(url.trim()));
    parsed.hash = '';
    // Strip common tracking query params so identical articles hash identically
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach((k) =>
      parsed.searchParams.delete(k)
    );
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return url.trim();
  }
}

function computeSourceHash(sourceUrl: string, rawTitle: string): string {
  const basis = sourceUrl ? normalizeSourceUrl(sourceUrl) : rawTitle.trim().toLowerCase();
  return createHash('sha256').update(basis).digest('hex').slice(0, 8);
}

// Helper to fetch and parse RSS from Sneaker News and Hypebeast
async function fetchNewsFromRSS(): Promise<FeedItem[]> {
  const feeds = [
    'https://sneakernews.com/feed/',
    'https://hypebeast.com/footwear/feed',
    'https://hypebeast.com/feed',
  ];

  const items: FeedItem[] = [];

  for (const url of feeds) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      });

      if (!res.ok) continue;
      const text = await res.text();

      const rawItems = text.match(/<item>([\s\S]*?)<\/item>/g) || [];
      for (const raw of rawItems.slice(0, 5)) {
        const titleMatch =
          raw.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/) ||
          raw.match(/<title>([\s\S]*?)<\/title>/);
        const linkMatch =
          raw.match(/<link><!\[CDATA\[([\s\S]*?)\]\]><\/link>/) ||
          raw.match(/<link>([\s\S]*?)<\/link>/);
        const descMatch =
          raw.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/) ||
          raw.match(/<description>([\s\S]*?)<\/description>/);
        const imgMatch =
          raw.match(/url="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i) ||
          raw.match(/src="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i);

        const rawDesc = descMatch?.[1] || '';
        const cleanDesc = unescapeHtmlEntities(rawDesc)
          .replace(/<[^>]+>/g, ' ')
          .replace(/&#\d+;/g, '')
          .replace(/The post[\s\S]*appeared first on Sneaker News\.?/gi, '')
          .replace(/© Sneaker News[\s\S]*Add to\s*del\.icio\.us/gi, '')
          .replace(/Permalink\s*\|\s*No comment[\s\S]*/gi, '')
          .replace(/\s+/g, ' ')
          .trim();

        const title = titleMatch?.[1]
          ? unescapeHtmlEntities(titleMatch[1]).replace(/&#\d+;/g, '').trim()
          : '';
        const link = linkMatch?.[1] ? normalizeSourceUrl(linkMatch[1]) : '';
        const rawImgUrl = imgMatch?.[1] ? unescapeHtmlEntities(imgMatch[1]).trim() : '';

        if (title && link) {
          items.push({
            title,
            link,
            description: cleanDesc,
            imgUrl: rawImgUrl || '/images/us2th-placeholder.svg',
          });
        }
      }
    } catch (e) {
      console.warn(`Error fetching RSS feed ${url}:`, e);
    }
  }

  return items;
}

function parseGeminiJson(rawText: string): Record<string, unknown> | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

async function runFetchNews() {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    // 1. Fetch recent articles from RSS feeds
    const newsItems = await fetchNewsFromRSS();
    if (newsItems.length === 0) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรายการข่าวจาก RSS Feeds ในขณะนี้' },
        { status: 500 }
      );
    }

    // 2. Query existing articles from Supabase (supports both source_url column & slug hash fallback)
    let hasSourceUrlColumn = true;
    let existingRows: Array<{ title?: string | null; slug?: string | null; source_url?: string | null }> = [];

    const withSourceRes = await supabaseAdmin
      .from('articles')
      .select('title, slug, source_url')
      .order('created_at', { ascending: false })
      .limit(100);

    if (withSourceRes.error) {
      const errMsg = `${withSourceRes.error.code || ''} ${withSourceRes.error.message || ''}`;
      if (errMsg.includes('source_url') || withSourceRes.error.code === '42703') {
        hasSourceUrlColumn = false;
        const fallbackRes = await supabaseAdmin
          .from('articles')
          .select('title, slug')
          .order('created_at', { ascending: false })
          .limit(100);
        existingRows = fallbackRes.data || [];
      } else {
        console.warn('Supabase duplicate-check query error:', withSourceRes.error.message);
      }
    } else {
      existingRows = withSourceRes.data || [];
    }

    const existingSourceUrls = new Set<string>();
    const existingSlugHashes = new Set<string>();
    const existingSlugPrefixes = new Set<string>();
    const existingTitles = new Set<string>();

    for (const row of existingRows) {
      if (row.source_url) {
        existingSourceUrls.add(normalizeSourceUrl(row.source_url));
      }
      if (row.title) {
        existingTitles.add(row.title.trim().toLowerCase());
      }
      if (row.slug) {
        const lowerSlug = row.slug.trim().toLowerCase();
        const parts = lowerSlug.split('-');
        const tail = parts[parts.length - 1];
        if (tail && /^[a-f0-9]{8}$/.test(tail)) {
          existingSlugHashes.add(tail);
        }
        existingSlugPrefixes.add(lowerSlug.replace(/-[a-f0-9]{4,8}$/, ''));
      }
    }

    // Pick first RSS item that has NOT been published yet (before calling Gemini API)
    const candidate = newsItems.find((item) => {
      const normalizedLink = normalizeSourceUrl(item.link);
      const sourceHash = computeSourceHash(normalizedLink, item.title);
      const basicSlug = toBasicSlug(item.title, 48);

      if (existingSourceUrls.has(normalizedLink)) return false;
      if (existingSlugHashes.has(sourceHash)) return false;
      if (basicSlug && existingSlugPrefixes.has(basicSlug)) return false;
      if (existingTitles.has(item.title.trim().toLowerCase())) return false;
      return true;
    });

    if (!candidate) {
      return NextResponse.json({
        success: true,
        skipped: true,
        message: 'ข่าวทั้งหมดจาก RSS ถูกเผยแพร่แล้ว ยังไม่มีข่าวใหม่ที่ต้องแปล',
      });
    }

    // 3. Strictly translate & rewrite using Gemini API into US2TH Editorial Thai
    if (!apiKey) {
      console.warn('GEMINI_API_KEY is not set. Aborting news fetch.');
      return NextResponse.json(
        {
          success: false,
          error: 'ไม่ได้ตั้งค่า GEMINI_API_KEY กรุณาตั้งค่าใน Environment Variables เพื่อแปลข่าวภาษาไทย',
        },
        { status: 500 }
      );
    }

    const prompt = `คุณคือบรรณาธิการข่าวสตรีทแวร์และสนีกเกอร์ของร้าน "US2TH" (สไตล์ Hypebeast Editorial แบบกระชับ คมชัด น่าเชื่อถือ)
หน้าที่ของคุณคือ: นำข่าวภาษาอังกฤษด้านล่าง มาเรียบเรียงใหม่เป็นบทความภาษาไทยที่เหมาะกับ SEO และอ่านสบายบนมือถือ สำหรับกลุ่มนักสะสมและคนรักสตรีทแวร์ชาวไทย (รวมถึงคนที่ตามหารองเท้าไซส์ใหญ่ US 11-15 และเสื้อผ้าไซส์ใหญ่ XL-4XL)

แนวทางการเขียนสำคัญ:
- เล่าข้อเท็จจริงให้ครบ: ชื่อรุ่นเต็ม, คู่สี/วัสดุ, ดีไซน์/สตอรี, ราคาป้ายหรือวันวางจำหน่าย (ถ้ามีในต้นฉบับ ห้ามแต่งข้อมูลเท็จ)
- แบ่งเนื้อหาเป็นย่อหน้าสั้นๆ อ่านง่ายบนมือถือ และใช้หัวข้อย่อยขึ้นต้นด้วย "## " เช่น "## จุดเด่นของรุ่นนี้" และ "## วันวางจำหน่ายและคำแนะนำสำหรับนักสะสม"
- กฎสำคัญ: ห้ามใช้อีโมจิ, ห้ามใช้เครื่องหมาย em-dash (—), และ **ห้ามพูดถึงเรื่องภาษี หรือเคลียร์ภาษีศุลกากรเด็ดขาด** ให้ใช้คำว่า "ราคาเหมาจ่ายเบ็ดเสร็จ จบที่หน้าบ้าน ไม่มีบวกเพิ่ม" แทน
- ปิดท้ายเนื้อหาสั้นๆ 1 ประโยคแบบเป็นธรรมชาติ ชวนให้ส่งลิงก์หรือชื่อรุ่นมาเช็คราคาเหมาจ่ายกับ US2TH (ไม่ต้องใส่โค้ดปุ่มเพราะหน้าเว็บจะแสดงบล็อก CTA อัตโนมัติท้ายบทความอยู่แล้ว)

ข้อมูลข่าวต้นฉบับ:
หัวข้อข่าว: ${candidate.title}
เนื้อหาข่าวเบื้องต้น: ${candidate.description || 'ไม่มีคำอธิบายเพิ่มเติม'}
ลิงก์ต้นฉบับ: ${candidate.link}

ตอบกลับเป็น JSON เท่านั้น (Strict JSON) ตามโครงสร้างนี้:
{
  "title": "พาดหัวข่าวภาษาไทยที่กระชับ มีคีย์เวิร์ดชื่อรุ่นครบ ไม่เกิน 65 ตัวอักษร",
  "slug": "url-slug-english-lowercase-with-hyphens-max-48-chars",
  "excerpt": "บทนำสรุปสั้นๆ 2 บรรทัด กระตุ้นให้อยากอ่านต่อและสรุปจุดเด่นของรุ่นนี้",
  "content": "เนื้อหาบทความภาษาไทย 3-4 ย่อหน้า พร้อมหัวข้อย่อยขึ้นต้นด้วย ## ",
  "category": "เลือกเพียง 1 ค่าจาก: FOOTWEAR, DROP, STREETWEAR, SIZE GUIDE, COLLECTIBLES",
  "read_time": "เช่น 3 min read หรือ 4 min read"
}`;

    let parsedResult: Record<string, unknown> | null = null;
    const modelsToTry = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];

    for (const modelName of modelsToTry) {
      try {
        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.65,
                responseMimeType: 'application/json',
              },
            }),
            signal: AbortSignal.timeout(25000),
          }
        );

        if (geminiRes.ok) {
          const geminiData = await geminiRes.json();
          const rawJsonText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
          if (typeof rawJsonText === 'string' && rawJsonText.trim()) {
            const parsed = parseGeminiJson(rawJsonText);
            if (
              parsed &&
              typeof parsed.title === 'string' &&
              typeof parsed.content === 'string' &&
              /[ก-๙]/.test(parsed.title)
            ) {
              parsedResult = parsed;
              break;
            }
          }
        } else {
          console.warn(`Gemini model ${modelName} returned status ${geminiRes.status}`);
        }
      } catch (err) {
        console.warn(`Gemini model ${modelName} request failed:`, err);
      }
    }

    if (
      !parsedResult ||
      typeof parsedResult.title !== 'string' ||
      typeof parsedResult.content !== 'string' ||
      !/[ก-๙]/.test(parsedResult.title)
    ) {
      console.error('Gemini synthesis failed or returned non-Thai content. Skipping article creation.');
      return NextResponse.json(
        {
          success: false,
          error:
            'การแปลบทความเป็นภาษาไทยไม่สำเร็จ ขอยกเลิกการบันทึกเพื่อป้องกันบทความภาษาอังกฤษหลุดไปหน้าเว็บ',
        },
        { status: 500 }
      );
    }

    const sourceHash = computeSourceHash(candidate.link, candidate.title);
    const cleanSlugBase = toBasicSlug(
      (typeof parsedResult.slug === 'string' && parsedResult.slug) || candidate.title,
      44
    );
    const finalSlug = `${cleanSlugBase || 'us2th-news'}-${sourceHash}`;

    const articlePayload = {
      title: parsedResult.title.trim(),
      slug: finalSlug,
      excerpt:
        typeof parsedResult.excerpt === 'string' && parsedResult.excerpt.trim()
          ? parsedResult.excerpt.trim()
          : 'อัปเดตข่าวสารสนีกเกอร์และสตรีทแวร์รุ่นใหม่ล่าสุดจากต่างประเทศ พร้อมบริการรับสั่งซื้อราคาเหมาจ่ายจบหน้าบ้านกับ US2TH',
      content: parsedResult.content.trim(),
      category: normalizeCategoryTag(
        typeof parsedResult.category === 'string' ? parsedResult.category : 'FOOTWEAR'
      ),
      read_time:
        typeof parsedResult.read_time === 'string' && parsedResult.read_time.trim()
          ? parsedResult.read_time.trim()
          : '4 min read',
      img_url: candidate.imgUrl || '/images/us2th-placeholder.svg',
      featured: false,
    };

    // 4. Insert into Supabase (gracefully include source_url when column exists)
    let insertResult = hasSourceUrlColumn
      ? await supabaseAdmin
          .from('articles')
          .insert([{ ...articlePayload, source_url: candidate.link }])
          .select()
      : await supabaseAdmin.from('articles').insert([articlePayload]).select();

    if (
      insertResult.error &&
      hasSourceUrlColumn &&
      (insertResult.error.code === '42703' || insertResult.error.message?.includes('source_url'))
    ) {
      insertResult = await supabaseAdmin.from('articles').insert([articlePayload]).select();
    }

    if (insertResult.error) {
      console.error('Error saving article to Supabase:', insertResult.error);
      return NextResponse.json(
        {
          success: false,
          error: insertResult.error.message,
          preview: articlePayload,
        },
        { status: 500 }
      );
    }

    // 5. Revalidate homepage, journal archive, new article page, and sitemap
    revalidatePath('/');
    revalidatePath('/journal');
    revalidatePath(`/journal/${articlePayload.slug}`);
    revalidatePath('/sitemap.xml');

    return NextResponse.json({
      success: true,
      message: 'สร้างและเผยแพร่บทความข่าวสารสตรีทแวร์ใหม่เรียบร้อยแล้ว',
      article: insertResult.data?.[0] || articlePayload,
    });
  } catch (error: unknown) {
    console.error('Fetch news error:', error);
    const message = error instanceof Error ? error.message : 'เกิดข้อผิดพลาดในการดึงข่าว';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// Vercel Cron entry point (protected with CRON_SECRET)
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  return runFetchNews();
}

// Admin Panel manual trigger (protected with server-side ADMIN_PASSWORD via x-admin-password header)
export async function POST(request: NextRequest) {
  const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
  const providedPassword = request.headers.get('x-admin-password');

  if (!providedPassword || providedPassword !== adminPassword) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  return runFetchNews();
}
