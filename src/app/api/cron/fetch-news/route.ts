import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { normalizeCategoryTag, toBasicSlug } from '@/lib/articleUtils';
import { downloadAndUploadImageToR2, getYearMonthPrefix } from '@/lib/r2';

export const runtime = 'nodejs';
export const maxDuration = 60;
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

interface GeminiAttemptError {
  model: string;
  status?: number;
  code?: string;
  message: string;
}

interface GeminiPart {
  text?: unknown;
  thought?: boolean;
}

interface ParsedGeminiResult {
  data: Record<string, unknown> | null;
  parseError?: string;
}

function sanitizeErrorMessage(message: string): string {
  return message.replace(/([?&]key=)[^&\s"']+/gi, '$1***');
}

function extractGeminiText(geminiData: {
  candidates?: Array<{
    content?: { parts?: GeminiPart[] };
  }>;
}): string {
  const parts = geminiData.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';

  const nonThoughtText = parts
    .filter((part) => !part?.thought && typeof part?.text === 'string')
    .map((part) => part.text as string)
    .join('');

  if (nonThoughtText.trim()) return nonThoughtText;

  return parts
    .filter((part) => typeof part?.text === 'string')
    .map((part) => part.text as string)
    .join('');
}

function parseGeminiJson(rawText: string): ParsedGeminiResult {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const cleaned = (fencedMatch ? fencedMatch[1] : trimmed)
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const tryParseObject = (candidateText: string): Record<string, unknown> | null => {
    const parsed: unknown = JSON.parse(candidateText);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  };

  try {
    const obj = tryParseObject(cleaned);
    if (obj) return { data: obj };
    return { data: null, parseError: 'JSON root is not an object' };
  } catch (firstErr) {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        const obj = tryParseObject(cleaned.slice(firstBrace, lastBrace + 1));
        if (obj) return { data: obj };
      } catch {
        // Fall through to report the initial JSON.parse error
      }
    }
    const errMsg = firstErr instanceof Error ? firstErr.message : String(firstErr);
    return { data: null, parseError: errMsg };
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
    const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
    const geminiErrors: GeminiAttemptError[] = [];

    for (const modelName of modelsToTry) {
      try {
        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`,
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
          const rawJsonText = extractGeminiText(geminiData);

          if (!rawJsonText.trim()) {
            const finishReason = geminiData?.candidates?.[0]?.finishReason;
            const blockReason = geminiData?.promptFeedback?.blockReason;
            const reason = String(blockReason || finishReason || 'EMPTY_RESPONSE');
            const detail = `Gemini returned empty text (reason: ${reason})`;
            console.error(`Gemini model ${modelName}: ${detail}`);
            geminiErrors.push({
              model: modelName,
              status: geminiRes.status,
              code: reason,
              message: detail,
            });
            continue;
          }

          const { data: parsed, parseError } = parseGeminiJson(rawJsonText);
          if (!parsed) {
            const snippet = rawJsonText.trim().slice(0, 180).replace(/\s+/g, ' ');
            const detail = `JSON parse failed (${parseError || 'unknown error'}): ${snippet}`;
            console.error(`Gemini model ${modelName}: ${detail}`);
            geminiErrors.push({
              model: modelName,
              status: geminiRes.status,
              code: 'JSON_PARSE_ERROR',
              message: detail,
            });
            continue;
          }

          if (
            typeof parsed.title === 'string' &&
            typeof parsed.content === 'string' &&
            /[ก-๙]/.test(parsed.title)
          ) {
            parsedResult = parsed;
            break;
          }

          const detail = 'Gemini JSON missing Thai title or content field';
          console.error(`Gemini model ${modelName}: ${detail}`, {
            hasTitle: typeof parsed.title === 'string',
            hasContent: typeof parsed.content === 'string',
          });
          geminiErrors.push({
            model: modelName,
            status: geminiRes.status,
            code: 'INVALID_TRANSLATION_PAYLOAD',
            message: detail,
          });
        } else {
          const errorBodyText = await geminiRes.text();
          let apiCode: string | undefined;
          let apiMessage = errorBodyText.trim().slice(0, 300);

          try {
            const errorJson = JSON.parse(errorBodyText) as {
              error?: { status?: string; message?: string };
            };
            if (errorJson?.error?.status) {
              apiCode = errorJson.error.status;
            }
            if (errorJson?.error?.message) {
              apiMessage = errorJson.error.message;
            }
          } catch {
            // Keep raw text snippet when error body is not JSON
          }

          const safeMessage = sanitizeErrorMessage(apiMessage || `HTTP ${geminiRes.status}`);
          console.error(
            `Gemini model ${modelName} returned HTTP ${geminiRes.status}${apiCode ? ` (${apiCode})` : ''}:`,
            safeMessage
          );
          geminiErrors.push({
            model: modelName,
            status: geminiRes.status,
            code: apiCode,
            message: safeMessage,
          });
        }
      } catch (err) {
        const rawErrMsg = err instanceof Error ? err.message : String(err);
        const safeErrMsg = sanitizeErrorMessage(rawErrMsg);
        console.error(`Gemini model ${modelName} request failed:`, safeErrMsg);
        geminiErrors.push({
          model: modelName,
          code: 'REQUEST_ERROR',
          message: safeErrMsg,
        });
      }
    }

    if (
      !parsedResult ||
      typeof parsedResult.title !== 'string' ||
      typeof parsedResult.content !== 'string' ||
      !/[ก-๙]/.test(parsedResult.title)
    ) {
      const errorSummary = geminiErrors
        .map(
          (e) =>
            `[${e.model}${e.status ? ` HTTP ${e.status}` : ''}${e.code ? ` ${e.code}` : ''}] ${e.message}`
        )
        .join(' | ');

      console.error(
        'Gemini synthesis failed or returned non-Thai content. Skipping article creation.',
        geminiErrors
      );
      return NextResponse.json(
        {
          success: false,
          error: errorSummary
            ? `การแปลบทความเป็นภาษาไทยไม่สำเร็จ ขอยกเลิกการบันทึกเพื่อป้องกันบทความภาษาอังกฤษหลุดไปหน้าเว็บ (${errorSummary})`
            : 'การแปลบทความเป็นภาษาไทยไม่สำเร็จ ขอยกเลิกการบันทึกเพื่อป้องกันบทความภาษาอังกฤษหลุดไปหน้าเว็บ',
          details: geminiErrors,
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

    // 4. Mirror source image to Cloudflare R2 as optimized WebP (<=1200px, quality 80)
    // Falls back gracefully to original image URL or placeholder so cron never breaks.
    const rawCandidateImg = (candidate.imgUrl || '').trim();
    const isRemoteCandidateImg = /^https?:\/\//i.test(rawCandidateImg);
    let finalImgUrl = isRemoteCandidateImg ? rawCandidateImg : '/images/us2th-placeholder.svg';
    let imageMirroredToR2 = false;

    if (isRemoteCandidateImg) {
      const yearMonth = getYearMonthPrefix();
      const mirrored = await downloadAndUploadImageToR2(rawCandidateImg, {
        prefix: `auto-news/${yearMonth}`,
        filenameBase: cleanSlugBase || 'news-cover',
        maxWidth: 1200,
        quality: 80,
      });

      if (mirrored?.url) {
        finalImgUrl = mirrored.url;
        imageMirroredToR2 = true;
      } else {
        console.warn(
          `Cron fetch-news: R2 image mirror failed for "${rawCandidateImg}", falling back to source/placeholder.`
        );
      }
    }

    const baseArticlePayload = {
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
      img_url: finalImgUrl,
      featured: false,
    };

    const optionalFields: Record<string, unknown> = {
      status: 'published',
      ...(finalImgUrl && finalImgUrl !== '/images/us2th-placeholder.svg'
        ? { gallery_images: [finalImgUrl] }
        : {}),
      ...(hasSourceUrlColumn ? { source_url: candidate.link } : {}),
    };

    // 5. Insert into Supabase (gracefully strips optional columns if not yet migrated in DB)
    const mutablePayload: Record<string, unknown> = {
      ...baseArticlePayload,
      ...optionalFields,
    };

    let insertResult = await supabaseAdmin.from('articles').insert([mutablePayload]).select();

    for (let attempt = 0; attempt < 3 && insertResult.error; attempt++) {
      const errCode = insertResult.error.code || '';
      const errMsg = insertResult.error.message || '';
      if (errCode !== '42703' && errCode !== 'PGRST204' && !/column|schema cache/i.test(errMsg)) {
        break;
      }

      let removedAny = false;
      for (const optKey of ['gallery_images', 'status', 'source_url']) {
        if (optKey in mutablePayload && errMsg.includes(optKey)) {
          delete mutablePayload[optKey];
          removedAny = true;
        }
      }

      if (!removedAny) {
        // Fallback directly to base payload if an unrecognized optional column triggered the error
        insertResult = await supabaseAdmin.from('articles').insert([baseArticlePayload]).select();
        break;
      }

      insertResult = await supabaseAdmin.from('articles').insert([mutablePayload]).select();
    }

    if (insertResult.error) {
      console.error('Error saving article to Supabase:', insertResult.error);
      return NextResponse.json(
        {
          success: false,
          error: insertResult.error.message,
          preview: baseArticlePayload,
        },
        { status: 500 }
      );
    }

    // 6. Revalidate homepage, journal archive, new article page, and sitemap immediately
    revalidatePath('/');
    revalidatePath('/journal');
    revalidatePath(`/journal/${baseArticlePayload.slug}`);
    revalidatePath('/sitemap.xml');

    return NextResponse.json({
      success: true,
      message: 'สร้างและเผยแพร่บทความข่าวสารสตรีทแวร์ใหม่เรียบร้อยแล้ว',
      imageMirroredToR2,
      article: insertResult.data?.[0] || mutablePayload,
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
