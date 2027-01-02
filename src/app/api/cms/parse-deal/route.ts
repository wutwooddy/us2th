import { NextRequest, NextResponse } from 'next/server';
import { detectBrandSizeChartUrlWithLiveCheck } from '@/lib/sizeCharts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_POST_TEXT_LENGTH = 10_000;

const SHIPPING_PREORDER_LONG = '✈️ พรีออเดอร์ 20-30 วัน';
const SHIPPING_PREORDER_SHORT = '✈️ พรีออเดอร์ 15-20 วัน';
const SHIPPING_READY_TH = '📦 พร้อมส่งในไทย 2-5 วัน';

const ALLOWED_SHIPPING_VALUES = new Set([
  SHIPPING_PREORDER_LONG,
  SHIPPING_PREORDER_SHORT,
  SHIPPING_READY_TH,
]);

export interface ParsedDealFields {
  title: string;
  deal_price: string;
  original_price: string;
  description: string;
  sizes: string;
  shipping_type: string;
  size_chart_url: string;
}

interface GeminiAttemptError {
  model: string;
  status?: number;
  code?: string;
  message: string;
}

function isAuthorized(request: NextRequest): boolean {
  const adminPassword = process.env.ADMIN_PASSWORD || 'us2thAdmin123!';
  const providedPassword = request.headers.get('x-admin-password');
  return Boolean(providedPassword && providedPassword === adminPassword);
}

function extractGeminiText(geminiData: unknown): string {
  const data = geminiData as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .map((part) => (typeof part?.text === 'string' ? part.text : ''))
    .join('\n')
    .trim();
}

function parseGeminiJson(rawText: string): { data: Record<string, unknown> | null; error?: string } {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const tryParse = (str: string): Record<string, unknown> | null => {
    const parsed = JSON.parse(str);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  };

  try {
    return { data: tryParse(cleaned) };
  } catch (firstErr) {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return { data: tryParse(cleaned.slice(start, end + 1)) };
      } catch (secondErr) {
        return {
          data: null,
          error: secondErr instanceof Error ? secondErr.message : String(secondErr),
        };
      }
    }
    return {
      data: null,
      error: firstErr instanceof Error ? firstErr.message : String(firstErr),
    };
  }
}

function normalizePriceNumber(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return String(Math.round(value));
  }
  if (typeof value !== 'string') return '';
  const digitsOnly = value.replace(/[^0-9.]/g, '').trim();
  if (!digitsOnly) return '';
  const num = Number(digitsOnly);
  if (!Number.isFinite(num) || num <= 0) return '';
  return String(Math.round(num));
}

function normalizeCleanString(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim();
}

function normalizeShippingType(rawShipping: unknown, rawPostText: string): string {
  const candidate = typeof rawShipping === 'string' ? rawShipping.trim() : '';
  if (ALLOWED_SHIPPING_VALUES.has(candidate)) {
    return candidate;
  }

  const combined = `${candidate} ${rawPostText}`.toLowerCase();
  if (
    /พร้อมส่ง|ส่งไว|ส่งด่วน|สต็อกไทย|สต๊อกไทย|อยู่ไทย|ready\s*to\s*ship|in\s*stock\s*th|2-5\s*วัน|1-2\s*วัน|1-3\s*วัน/.test(
      combined
    )
  ) {
    return SHIPPING_READY_TH;
  }

  if (
    /15-20|ญี่ปุ่น|เกาหลี|จีน|japan|korea|china|\bjp\b|\bkr\b|\bcn\b/.test(combined)
  ) {
    return SHIPPING_PREORDER_SHORT;
  }

  return SHIPPING_PREORDER_LONG;
}

function sanitizeErrorSnippet(raw: string): string {
  return raw
    .replace(/key=[^&\s]+/gi, 'key=[REDACTED]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error:
            'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Environment Variables ของเซิร์ฟเวอร์ (กรุณาเพิ่มใน .env.local หรือ Vercel Settings)',
        },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as { postText?: unknown };
    const postText = typeof body.postText === 'string' ? body.postText.trim() : '';

    if (!postText) {
      return NextResponse.json(
        { success: false, error: 'กรุณาวางข้อความแคปชั่นจากโพสต์ Facebook ก่อนเริ่มวิเคราะห์' },
        { status: 400 }
      );
    }

    if (postText.length > MAX_POST_TEXT_LENGTH) {
      return NextResponse.json(
        {
          success: false,
          error: `ข้อความแคปชั่นยาวเกินไป (สูงสุด ${MAX_POST_TEXT_LENGTH.toLocaleString('th-TH')} ตัวอักษร)`,
        },
        { status: 400 }
      );
    }

    const prompt = `คุณคือผู้ช่วย AI ของร้าน "US2TH" (ร้านรับพรีออเดอร์และจัดหาสนีกเกอร์ สตรีทแวร์ แบรนด์เนม และของสะสมจากต่างประเทศ)
หน้าที่ของคุณคือสกัดข้อมูลจากแคปชั่นโพสต์ Facebook ด้านล่าง เพื่อนำมาเติมลงฟอร์ม "ดีล Flash Sale" ในระบบ CMS ให้ครบถ้วนและแม่นยำ

กฎสำคัญ:
1. ตอบกลับเป็น Strict JSON Object เท่านั้น ห้ามมีคำอธิบายนอก JSON
2. ห้ามเอ่ยถึงคำว่า "ภาษี", "ศุลกากร", "เสียภาษี", "เคลียร์ภาษี" โดยเด็ดขาด หากแคปชั่นมีให้ปรับเป็น "ราคาเน็ตเบ็ดเสร็จ ส่งตรงถึงหน้าบ้าน ไม่มีบวกเพิ่ม"
3. ห้ามเดาหรือแต่งข้อมูลราคา/ไซส์ที่ไม่มีในแคปชั่น หากไม่มีข้อมูลให้ใส่ค่าว่าง "" หรือ null
4. สำหรับฟิลด์ "shipping_type" ต้องเลือกตอบให้ตรงตัวอักษรเป๊ะกับ 1 ใน 3 ค่านี้เท่านั้น:
   - "${SHIPPING_READY_TH}" (เมื่อเป็นสินค้าพร้อมส่งในไทย / สต็อกไทย / จัดส่งใน 1-5 วัน)
   - "${SHIPPING_PREORDER_SHORT}" (เมื่อเป็นพรีออเดอร์จาก ญี่ปุ่น/JP, เกาหลี/KR, จีน/CN หรือระบุ 15-20 วัน)
   - "${SHIPPING_PREORDER_LONG}" (เมื่อเป็นพรีออเดอร์จาก USA/UK/EU หรือไม่ได้ระบุประเทศ/ระยะเวลาชัดเจน)

ข้อความแคปชั่นโพสต์ Facebook:
---
${postText}
---

โครงสร้าง JSON ที่ต้องส่งกลับ:
{
  "title": "ชื่อแบรนด์และชื่อรุ่นสินค้าที่กระชับ ชัดเจน เช่น 'Nike Air Jordan 1 Retro High OG Chicago'",
  "deal_price": "เฉพาะตัวเลขราคาดีลพิเศษ (THB) ไม่มี ฿ ไม่มีคอมม่า เช่น '5990' (ถ้าไม่มีให้ใส่ '')",
  "original_price": "เฉพาะตัวเลขราคาปกติก่อนลด (THB) ไม่มี ฿ ไม่มีคอมม่า เช่น '12900' (ถ้าไม่มีให้ใส่ '')",
  "description": "คำอธิบายดีลสั้นๆ 1-2 บรรทัด กระชับ ระบุสี วัสดุ หรือจุดเด่นสำคัญของดีลนี้ (ไม่ใส่ราคาซ้ำ)",
  "sizes": "ขนาดไซส์ที่มีตามแคปชั่น เช่น 'US 9.5', 'US 7-13', 'XL-4XL', 'One Size' (ถ้าไม่มีให้ใส่ '')",
  "shipping_type": "เลือก 1 ค่าจาก: '${SHIPPING_PREORDER_LONG}' | '${SHIPPING_PREORDER_SHORT}' | '${SHIPPING_READY_TH}'"
}`;

    const modelsToTry = [
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-3.8-flash',
      'gemini-2.5-flash',
    ];

    let parsedObj: Record<string, unknown> | null = null;
    let usedModel = '';
    const errors: GeminiAttemptError[] = [];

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
                temperature: 0.2,
                responseMimeType: 'application/json',
              },
            }),
            signal: AbortSignal.timeout(25_000),
          }
        );

        if (!geminiRes.ok) {
          const errBody = await geminiRes.text();
          let apiCode: string | undefined;
          let apiMsg = errBody;
          try {
            const errJson = JSON.parse(errBody) as {
              error?: { status?: string; message?: string };
            };
            apiCode = errJson?.error?.status;
            if (errJson?.error?.message) apiMsg = errJson.error.message;
          } catch {
            // Keep raw snippet
          }
          errors.push({
            model: modelName,
            status: geminiRes.status,
            code: apiCode,
            message: sanitizeErrorSnippet(apiMsg || `HTTP ${geminiRes.status}`),
          });
          continue;
        }

        const geminiData = await geminiRes.json();
        const rawText = extractGeminiText(geminiData);
        if (!rawText) {
          errors.push({
            model: modelName,
            status: geminiRes.status,
            code: 'EMPTY_RESPONSE',
            message: 'Gemini returned empty text',
          });
          continue;
        }

        const { data, error: parseErr } = parseGeminiJson(rawText);
        if (!data) {
          errors.push({
            model: modelName,
            status: geminiRes.status,
            code: 'JSON_PARSE_ERROR',
            message: sanitizeErrorSnippet(parseErr || 'Invalid JSON response'),
          });
          continue;
        }

        parsedObj = data;
        usedModel = modelName;
        break;
      } catch (err) {
        errors.push({
          model: modelName,
          message: sanitizeErrorSnippet(err instanceof Error ? err.message : String(err)),
        });
      }
    }

    if (!parsedObj) {
      console.error('CMS parse-deal Gemini failure:', errors);
      const lastErr = errors[errors.length - 1];
      return NextResponse.json(
        {
          success: false,
          error:
            'ไม่สามารถวิเคราะห์แคปชั่นด้วย Gemini AI ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
          details: lastErr ? `${lastErr.model}: ${lastErr.message}` : undefined,
        },
        { status: 502 }
      );
    }

    const normalizedTitle = normalizeCleanString(parsedObj.title);
    const detectedSizeChartUrl =
      (await detectBrandSizeChartUrlWithLiveCheck(normalizedTitle)) || '';

    const result: ParsedDealFields = {
      title: normalizedTitle,
      deal_price: normalizePriceNumber(parsedObj.deal_price),
      original_price: normalizePriceNumber(parsedObj.original_price),
      description: normalizeCleanString(parsedObj.description),
      sizes: normalizeCleanString(parsedObj.sizes),
      shipping_type: normalizeShippingType(parsedObj.shipping_type, postText),
      size_chart_url: detectedSizeChartUrl,
    };

    return NextResponse.json({
      success: true,
      model: usedModel,
      data: result,
    });
  } catch (err) {
    console.error('CMS parse-deal unexpected error:', err);
    const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการวิเคราะห์แคปชั่น';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
