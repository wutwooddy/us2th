import { formatThaiArticleDate, normalizeCategoryTag } from '@/lib/articleUtils';

export interface NewsletterArticleItem {
  id: number;
  title: string;
  slug: string;
  category: string | null;
  excerpt: string | null;
  img_url: string | null;
  published_at?: string | null;
  created_at: string | null;
  read_time?: string | null;
}

export interface NewsletterTemplateInput {
  subject: string;
  introNote?: string;
  articles: NewsletterArticleItem[];
  unsubscribeUrl: string;
  issueDate?: Date;
}

const SITE_URL = 'https://www.us2th.com';
const JOURNAL_URL = `${SITE_URL}/journal`;
const LINE_OA_URL = 'https://lin.ee/ByS27YW';
const LOGO_URL = `${SITE_URL}/us2th-logo-horizontal.png`;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHttpUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `${SITE_URL}${trimmed}`;
  }
  return null;
}

function formatIssueThaiDate(date: Date): string {
  try {
    return new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/**
 * Generates a responsive, table-based Luxury Editorial HTML email (#FAFAFA / #FFFFFF / #111111 / #1A3A2B)
 * compatible with Gmail, Apple Mail, Outlook, and mobile mail clients, with mandatory PDPA unsubscribe footer.
 */
export function buildNewsletterEmailHtml({
  subject,
  introNote,
  articles,
  unsubscribeUrl,
  issueDate = new Date(),
}: NewsletterTemplateInput): string {
  const safeSubject = escapeHtml(subject.trim() || 'US2TH Weekly Digest');
  const safeIntro = (introNote || '').trim();
  const safeUnsubscribeUrl = escapeHtml(unsubscribeUrl);
  const issueDateLabel = escapeHtml(formatIssueThaiDate(issueDate));

  const introBlockHtml = safeIntro
    ? `
      <tr>
        <td style="padding: 0 28px 24px 28px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F5F4EF; border-left: 3px solid #1A3A2B;">
            <tr>
              <td style="padding: 16px 18px; font-family: 'Sarabun', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; font-size: 14px; line-height: 1.75; color: #333333;">
                ${escapeHtml(safeIntro).replace(/\r?\n/g, '<br />')}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    `
    : '';

  const articlesHtml =
    articles.length > 0
      ? articles
          .map((article, idx) => {
            const articleUrl = `${JOURNAL_URL}/${encodeURIComponent(article.slug)}`;
            const safeUrl = escapeHtml(articleUrl);
            const safeTitle = escapeHtml((article.title || '').trim());
            const safeCategory = escapeHtml(normalizeCategoryTag(article.category));
            const safeDate = escapeHtml(
              formatThaiArticleDate(article.published_at || article.created_at) || ''
            );
            const safeExcerpt = escapeHtml((article.excerpt || '').trim());
            const coverUrl = safeHttpUrl(article.img_url);
            const isLead = idx === 0;

            const imageRow = coverUrl
              ? `
                <tr>
                  <td style="padding: 0;">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display: block; text-decoration: none;">
                      <img
                        src="${escapeHtml(coverUrl)}"
                        alt="${safeTitle}"
                        width="544"
                        style="display: block; width: 100%; max-width: 100%; height: auto; border: 0; outline: none; text-decoration: none; background-color: #F5F4EF;"
                      />
                    </a>
                  </td>
                </tr>
              `
              : '';

            const excerptHtml = safeExcerpt
              ? `<p style="margin: 0 0 16px 0; font-family: 'Sarabun', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; font-size: 14px; line-height: 1.7; color: #555555;">${safeExcerpt}</p>`
              : '';

            return `
              <tr>
                <td style="padding: 0 28px 24px 28px;">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #FFFFFF; border: 1px solid #E5E2DA;">
                    ${imageRow}
                    <tr>
                      <td style="padding: 20px 20px 22px 20px;">
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                          <tr>
                            <td style="padding-bottom: 8px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #1A3A2B;">
                              ${isLead ? 'FEATURED STORY • ' : ''}${safeCategory}${safeDate ? `<span style="color: #999999; font-weight: 500; letter-spacing: 0;"> &nbsp;·&nbsp; ${safeDate}</span>` : ''}
                            </td>
                          </tr>
                          <tr>
                            <td style="padding-bottom: 10px;">
                              <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="font-family: 'Kanit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; font-size: ${isLead ? '21px' : '18px'}; font-weight: 700; line-height: 1.35; color: #111111; text-decoration: none; display: block;">
                                ${safeTitle}
                              </a>
                            </td>
                          </tr>
                          <tr>
                            <td>
                              ${excerptHtml}
                              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                <tr>
                                  <td style="background-color: #1A3A2B; border-radius: 4px;">
                                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 10px 18px; font-family: 'Kanit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; font-size: 13px; font-weight: 600; color: #FFFFFF; text-decoration: none; letter-spacing: 0.03em;">
                                      อ่านบทความต่อ &rarr;
                                    </a>
                                  </td>
                                </tr>
                              </table>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            `;
          })
          .join('')
      : `
        <tr>
          <td style="padding: 0 28px 24px 28px; font-family: 'Sarabun', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; font-size: 14px; color: #666666;">
            ยังไม่ได้เลือกบทความสำหรับฉบับนี้
          </td>
        </tr>
      `;

  return `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>${safeSubject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #FAFAFA; color: #111111; -webkit-font-smoothing: antialiased;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; mso-hide: all;">
    ${safeSubject} — สรุปข่าวสนีกเกอร์ สตรีทแวร์ และดีลของแรร์จาก US2TH
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #FAFAFA; width: 100%;">
    <tr>
      <td align="center" style="padding: 24px 12px 36px 12px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width: 100%; max-width: 600px; background-color: #FFFFFF; border: 1px solid #E5E2DA;">
          <!-- Masthead -->
          <tr>
            <td style="padding: 24px 28px 18px 28px; border-bottom: 1px solid #E5E2DA; background-color: #FFFFFF;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <a href="${SITE_URL}" target="_blank" rel="noopener noreferrer" style="text-decoration: none; display: inline-block;">
                      <img src="${LOGO_URL}" alt="US2TH" height="28" style="display: block; height: 28px; width: auto; border: 0;" />
                    </a>
                  </td>
                  <td align="right" valign="middle" style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #1A3A2B;">
                    WEEKLY DIGEST
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Issue Header -->
          <tr>
            <td style="padding: 26px 28px 18px 28px;">
              <p style="margin: 0 0 8px 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #1A3A2B;">
                US2TH JOURNAL &nbsp;•&nbsp; ${issueDateLabel}
              </p>
              <h1 style="margin: 0; font-family: 'Kanit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; font-size: 24px; font-weight: 700; line-height: 1.3; color: #111111;">
                ${safeSubject}
              </h1>
            </td>
          </tr>

          ${introBlockHtml}

          <!-- Curated Articles -->
          ${articlesHtml}

          <!-- Sourcing Concierge Strip -->
          <tr>
            <td style="padding: 4px 28px 28px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #111111;">
                <tr>
                  <td style="padding: 22px 22px;">
                    <p style="margin: 0 0 6px 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #C5D1AB;">
                      US2TH GLOBAL SOURCING
                    </p>
                    <p style="margin: 0 0 14px 0; font-family: 'Sarabun', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; font-size: 14px; line-height: 1.65; color: #E5E5E5;">
                      เจอคู่ที่ใช่หรือหาไซส์ใหญ่ไม่เจอ? ส่งชื่อรุ่นหรือลิงก์ให้ทีมงาน US2TH ช่วยเช็คราคาเหมาจ่ายจบหน้าบ้านได้ฟรี การันตีของแท้ 100%
                    </p>
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="background-color: #1A3A2B; border-radius: 4px;">
                          <a href="${LINE_OA_URL}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 10px 18px; font-family: 'Kanit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; font-size: 13px; font-weight: 600; color: #FFFFFF; text-decoration: none;">
                            ทักแชท LINE OA
                          </a>
                        </td>
                        <td width="10">&nbsp;</td>
                        <td style="border: 1px solid #444444; border-radius: 4px;">
                          <a href="${JOURNAL_URL}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 9px 16px; font-family: 'Kanit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; font-size: 13px; font-weight: 500; color: #FFFFFF; text-decoration: none;">
                            อ่านข่าวทั้งหมด
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- PDPA Footer -->
          <tr>
            <td style="padding: 20px 28px 24px 28px; background-color: #F5F4EF; border-top: 1px solid #E5E2DA; font-family: 'Sarabun', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; font-size: 12px; line-height: 1.65; color: #666666;">
              <p style="margin: 0 0 8px 0;">
                คุณได้รับอีเมลนี้เนื่องจากได้สมัครรับข่าวสาร <strong>US2TH Weekly Digest</strong> ผ่านเว็บไซต์ <a href="${SITE_URL}" style="color: #111111; text-decoration: underline;">www.us2th.com</a>
              </p>
              <p style="margin: 0;">
                หากไม่ต้องการรับอีเมลสรุปข่าวอีกต่อไป สามารถกด
                <a href="${safeUnsubscribeUrl}" target="_blank" rel="noopener noreferrer" style="color: #1A3A2B; font-weight: 700; text-decoration: underline;">ยกเลิกการรับข่าวสาร</a>
                ได้ทันทีทุกเมื่อ
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Generates clean plain-text fallback for multipart email deliverability.
 */
export function buildNewsletterPlainText({
  subject,
  introNote,
  articles,
  unsubscribeUrl,
}: NewsletterTemplateInput): string {
  const lines: string[] = [
    `US2TH WEEKLY DIGEST`,
    subject.trim(),
    '----------------------------------------',
  ];

  if (introNote?.trim()) {
    lines.push('', introNote.trim(), '');
  }

  articles.forEach((article, idx) => {
    const url = `${JOURNAL_URL}/${encodeURIComponent(article.slug)}`;
    lines.push(`${idx + 1}. ${article.title.trim()}`);
    if (article.excerpt?.trim()) {
      lines.push(`   ${article.excerpt.trim()}`);
    }
    lines.push(`   อ่านต่อ: ${url}`, '');
  });

  lines.push(
    '----------------------------------------',
    `ฝากหาของ / ทักแชท LINE OA: ${LINE_OA_URL}`,
    `อ่านบทความทั้งหมด: ${JOURNAL_URL}`,
    '',
    `ยกเลิกการรับข่าวสาร (PDPA): ${unsubscribeUrl}`
  );

  return lines.join('\n');
}
