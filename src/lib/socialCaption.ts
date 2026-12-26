const SITE_URL = 'https://www.us2th.com';
const LINE_OA_URL = 'https://lin.ee/ByS27YW';

function formatPriceDisplay(price?: string | null): string {
  if (!price) return '';
  const digits = price.replace(/[^0-9]/g, '');
  if (!digits) return price.trim();
  return `฿${Number(digits).toLocaleString('th-TH')}`;
}

export interface DealCaptionInput {
  title: string;
  deal_price: string;
  original_price?: string | null;
  sizes?: string | null;
  shipping_time?: string | null;
  description?: string | null;
}

export function buildDealFacebookCaption(deal: DealCaptionInput): string {
  const formattedPrice = formatPriceDisplay(deal.deal_price);
  const formattedOrig = deal.original_price ? formatPriceDisplay(deal.original_price) : '';

  const lines: string[] = [
    `[FLASH DEAL] ${deal.title}`,
    '',
  ];

  if (deal.description?.trim()) {
    lines.push(deal.description.trim(), '');
  }

  lines.push(
    `ราคาพิเศษ: ${formattedPrice}${formattedOrig ? ` (จากปกติ ${formattedOrig})` : ''}`
  );
  lines.push('ราคาเหมาจ่ายเบ็ดเสร็จ จบที่หน้าบ้าน ไม่มีบวกเพิ่ม');

  if (deal.sizes?.trim()) {
    lines.push(`ไซส์ที่เปิดรับ: ${deal.sizes.trim()}`);
  }

  if (deal.shipping_time?.trim()) {
    lines.push(`ระยะเวลาจัดส่ง: ${deal.shipping_time.trim()}`);
  }

  lines.push(
    '',
    `ดูรายละเอียดดีลทั้งหมด: ${SITE_URL}/#flashsale`,
    `สั่งซื้อหรือเช็คไซส์ด่วนทาง LINE OA: ${LINE_OA_URL}`,
    '',
    '#US2TH #US2THDeal #พรีออเดอร์อเมริกา #สนีกเกอร์ของแท้ #สตรีทแวร์ #รองเท้าไซส์ใหญ่'
  );

  return lines.join('\n');
}

export interface ArticleCaptionInput {
  title: string;
  slug: string;
  excerpt?: string | null;
  category?: string | null;
}

export function buildArticleFacebookCaption(article: ArticleCaptionInput): string {
  const categoryTag = (article.category || 'FOOTWEAR').trim().toUpperCase();
  const articleUrl = `${SITE_URL}/journal/${article.slug}`;

  const extraHashtags: Record<string, string> = {
    FOOTWEAR: '#สนีกเกอร์ #SneakerNewsThailand #รองเท้าผ้าใบของแท้',
    DROP: '#SneakerDrop #รุ่นลิมิเต็ด #สนีกเกอร์รุ่นใหม่',
    STREETWEAR: '#สตรีทแวร์ #StreetwearThailand #แฟชั่นสตรีท',
    'SIZE GUIDE': '#ตารางไซส์รองเท้า #รองเท้าไซส์ใหญ่ #US11 #US12 #US13',
    COLLECTIBLES: '#ของสะสม #ArtToyThailand #Collectibles',
  };

  const lines: string[] = [
    `[${categoryTag}] ${article.title}`,
    '',
  ];

  if (article.excerpt?.trim()) {
    lines.push(article.excerpt.trim(), '');
  }

  lines.push(
    `อ่านบทความฉบับเต็มได้ที่: ${articleUrl}`,
    `สนใจฝากสั่งซื้อหรือส่งลิงก์เช็คราคาเหมาจ่ายจบหน้าบ้าน: ${LINE_OA_URL}`,
    '',
    `#US2TH #US2THJournal ${extraHashtags[categoryTag] || '#สนีกเกอร์ #สตรีทแวร์'}`
  );

  return lines.join('\n');
}
