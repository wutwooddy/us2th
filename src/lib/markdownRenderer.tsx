import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

function isSafeHref(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  );
}

/**
 * Renders inline Markdown tokens (**bold**, [label](url)) safely without dangerouslySetInnerHTML.
 */
function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-bold text-[#111111]">
          {part.slice(2, -2)}
        </strong>
      );
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (isSafeHref(href)) {
        const external = href.startsWith('http://') || href.startsWith('https://');
        return (
          <a
            key={key}
            href={href.trim()}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            className="text-[#059669] hover:text-[#047857] underline underline-offset-2 font-semibold break-words"
          >
            {label}
          </a>
        );
      }
      return <React.Fragment key={key}>{label}</React.Fragment>;
    }

    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

export type ImageAlign = 'center' | 'left' | 'right';
export type ImageSize = 'sm' | 'md' | 'full';

interface GridImageItem {
  alt: string;
  src: string;
}

type EditorialBlock =
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'image'; alt: string; src: string; align: ImageAlign; size: ImageSize }
  | { type: 'grid'; cols: 2 | 3; images: GridImageItem[] }
  | { type: 'quote'; lines: string[] }
  | { type: 'note'; title: string; lines: string[] }
  | { type: 'cta'; title: string; lines: string[] }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'paragraph'; lines: string[] };

const STANDALONE_IMG_REGEX = /^!\[([^\]]*)\]\(([^)]+)\)$/;
const FENCE_OPEN_REGEX = /^:::(note|cta|grid)(?:\s+(.*))?$/i;
const FENCE_CLOSE_REGEX = /^:::\s*$/;
const UL_LINE_REGEX = /^([-*•])\s+(.*)$/;
const OL_LINE_REGEX = /^\d+\.\s+(.*)$/;

function cleanCaption(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.toLowerCase() === 'image' ? '' : trimmed;
}

/**
 * Parses image alt + optional layout spec after '|':
 * Examples:
 * - ![image|full](url)        -> align: 'center', size: 'full'
 * - ![image|left](url)        -> align: 'left',   size: 'md'
 * - ![image|left-sm](url)     -> align: 'left',   size: 'sm'
 * - ![image|right-md](url)    -> align: 'right',  size: 'md'
 * - ![image|center-sm](url)   -> align: 'center', size: 'sm'
 * - ![image|center-md](url)   -> align: 'center', size: 'md'
 * - ![caption|sm](url)        -> align: 'center', size: 'sm'
 */
function parseImageMeta(rawAlt: string): {
  alt: string;
  align: ImageAlign;
  size: ImageSize;
} {
  const parts = rawAlt.split('|').map((p) => p.trim());
  if (parts.length >= 2) {
    const rawSpec = (parts[parts.length - 1] || '').toLowerCase();
    const tokens = rawSpec.split(/[-_\s]+/).filter(Boolean);
    const recognizedTokens = new Set(['full', 'lg', 'md', 'sm', 'left', 'right', 'center']);

    if (tokens.length > 0 && tokens.every((t) => recognizedTokens.has(t))) {
      let align: ImageAlign = 'center';
      let size: ImageSize | null = null;

      for (const token of tokens) {
        if (token === 'left' || token === 'right' || token === 'center') {
          align = token;
        } else if (token === 'sm') {
          size = 'sm';
        } else if (token === 'md') {
          size = 'md';
        } else if (token === 'full' || token === 'lg') {
          size = 'full';
        }
      }

      const resolvedSize: ImageSize =
        size ?? (align === 'left' || align === 'right' ? 'md' : 'full');

      return {
        alt: cleanCaption(parts.slice(0, -1).join(' | ')),
        align,
        size: resolvedSize,
      };
    }
  }

  return {
    alt: cleanCaption(rawAlt),
    align: 'center',
    size: 'full',
  };
}

function getSingleImageClasses(align: ImageAlign, size: ImageSize): {
  figureClass: string;
  imgClass: string;
} {
  if (size === 'full') {
    return {
      figureClass: 'clear-both my-5 w-full',
      imgClass:
        'w-full max-h-[540px] object-cover rounded-xl border border-[#E5E5E0] bg-[#F4F4F0]',
    };
  }

  if (align === 'left') {
    const widthClass = size === 'sm' ? 'md:w-[34%]' : 'md:w-[46%]';
    return {
      figureClass: `my-4 md:my-1.5 md:float-left ${widthClass} md:mr-6 md:mb-4`,
      imgClass:
        'w-full max-h-[420px] md:max-h-[340px] object-cover rounded-xl border border-[#E5E5E0] bg-[#F4F4F0] shadow-2xs',
    };
  }

  if (align === 'right') {
    const widthClass = size === 'sm' ? 'md:w-[34%]' : 'md:w-[46%]';
    return {
      figureClass: `my-4 md:my-1.5 md:float-right ${widthClass} md:ml-6 md:mb-4`,
      imgClass:
        'w-full max-h-[420px] md:max-h-[340px] object-cover rounded-xl border border-[#E5E5E0] bg-[#F4F4F0] shadow-2xs',
    };
  }

  // Center aligned (sm or md)
  const centerWidthClass = size === 'sm' ? 'md:w-[48%]' : 'md:w-[72%]';
  return {
    figureClass: `clear-both my-5 w-full ${centerWidthClass} mx-auto`,
    imgClass:
      'w-full max-h-[460px] object-cover rounded-xl border border-[#E5E5E0] bg-[#F4F4F0] shadow-2xs',
  };
}

function isSpecialLineStart(trimmed: string): boolean {
  return (
    trimmed.length === 0 ||
    STANDALONE_IMG_REGEX.test(trimmed) ||
    FENCE_OPEN_REGEX.test(trimmed) ||
    trimmed.startsWith('## ') ||
    trimmed.startsWith('### ') ||
    trimmed.startsWith('>') ||
    UL_LINE_REGEX.test(trimmed) ||
    OL_LINE_REGEX.test(trimmed)
  );
}

function parseEditorialBlocks(content: string): EditorialBlock[] {
  const rawLines = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const blocks: EditorialBlock[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const trimmed = rawLines[i].trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // 1. Fenced :::note, :::cta, or :::grid block
    const fenceMatch = trimmed.match(FENCE_OPEN_REGEX);
    if (fenceMatch) {
      const kind = fenceMatch[1].toLowerCase() as 'note' | 'cta' | 'grid';
      const headerArg = (fenceMatch[2] || '').trim();
      const bodyLines: string[] = [];
      i += 1;

      while (i < rawLines.length && !FENCE_CLOSE_REGEX.test(rawLines[i].trim())) {
        bodyLines.push(rawLines[i].trimEnd());
        i += 1;
      }
      if (i < rawLines.length && FENCE_CLOSE_REGEX.test(rawLines[i].trim())) {
        i += 1;
      }

      while (bodyLines.length > 0 && bodyLines[0].trim() === '') bodyLines.shift();
      while (bodyLines.length > 0 && bodyLines[bodyLines.length - 1].trim() === '') {
        bodyLines.pop();
      }

      if (kind === 'grid') {
        const parsedCols: 2 | 3 = /3/.test(headerArg) ? 3 : 2;
        const images: GridImageItem[] = [];

        for (const rawLine of bodyLines) {
          const line = rawLine.trim();
          if (!line) continue;
          const imgMatch = line.match(STANDALONE_IMG_REGEX);
          if (imgMatch) {
            const { alt } = parseImageMeta(imgMatch[1]);
            const src = imgMatch[2].trim();
            if (isSafeHref(src)) {
              images.push({ alt, src });
            }
          } else if (isSafeHref(line)) {
            images.push({ alt: '', src: line });
          }
        }

        if (images.length > 0) {
          const effectiveCols: 2 | 3 =
            headerArg ? parsedCols : images.length >= 3 ? 3 : 2;
          blocks.push({ type: 'grid', cols: effectiveCols, images });
        }
        continue;
      }

      blocks.push({ type: kind, title: headerArg, lines: bodyLines });
      continue;
    }

    // 2. Standalone image (supports ![image|left-md](url), ![image|right-sm](url), ![image|full](url), etc.)
    const imgMatch = trimmed.match(STANDALONE_IMG_REGEX);
    if (imgMatch) {
      const { alt, align, size } = parseImageMeta(imgMatch[1]);
      blocks.push({ type: 'image', alt, src: imgMatch[2].trim(), align, size });
      i += 1;
      continue;
    }

    // 3. Headings
    if (trimmed.startsWith('### ')) {
      blocks.push({ type: 'h3', text: trimmed.replace(/^###\s+/, '') });
      i += 1;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      blocks.push({ type: 'h2', text: trimmed.replace(/^##\s+/, '') });
      i += 1;
      continue;
    }

    // 4. Pull Quote (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith('>')) {
        const cleaned = rawLines[i].trim().replace(/^>\s?/, '').trim();
        if (cleaned) quoteLines.push(cleaned);
        i += 1;
      }
      if (quoteLines.length > 0) {
        blocks.push({ type: 'quote', lines: quoteLines });
      }
      continue;
    }

    // 5. Unordered List
    if (UL_LINE_REGEX.test(trimmed)) {
      const items: string[] = [];
      while (i < rawLines.length) {
        const match = rawLines[i].trim().match(UL_LINE_REGEX);
        if (!match) break;
        items.push(match[2].trim());
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // 6. Ordered List
    if (OL_LINE_REGEX.test(trimmed)) {
      const items: string[] = [];
      while (i < rawLines.length) {
        const match = rawLines[i].trim().match(OL_LINE_REGEX);
        if (!match) break;
        items.push(match[1].trim());
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // 7. Standard Paragraph (keeps intentional single line breaks)
    const paraLines: string[] = [];
    while (i < rawLines.length) {
      const curTrimmed = rawLines[i].trim();
      if (isSpecialLineStart(curTrimmed)) break;
      paraLines.push(curTrimmed);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', lines: paraLines });
    }
  }

  return blocks;
}

/**
 * Shared magazine-grade Markdown block renderer used identically by BOTH /journal/[slug] and /cms Live Preview.
 * Supports:
 * - Lead first paragraph + airy reading rhythm
 * - Single images with size (sm/md/full) & alignment (center/left/right):
 *   e.g. ![image|left-md](url), ![image|right-sm](url), ![image|center-md](url), ![image|full](url)
 * - Multi-image responsive grid blocks (:::grid 2 ... ::: or :::grid 3 ... :::)
 * - Pull Quotes (> text)
 * - Notepad / Spec callout boxes (:::note ... :::)
 * - Inline Shop CTA blocks (:::cta ... :::)
 * - ## H2, ### H3, **bold**, unordered/ordered lists, and [links](url)
 */
export function renderMarkdownBlocks(content: string): React.ReactNode[] {
  if (!content || !content.trim()) return [];

  const blocks = parseEditorialBlocks(content);
  let seenFirstParagraph = false;

  return blocks.map((block, index) => {
    switch (block.type) {
      case 'image': {
        if (!isSafeHref(block.src)) return null;
        const { figureClass, imgClass } = getSingleImageClasses(block.align, block.size);

        return (
          <figure key={index} className={figureClass}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={block.src}
              alt={block.alt || 'US2TH editorial photo'}
              loading="lazy"
              className={imgClass}
            />
            {block.alt && (
              <figcaption className="text-xs text-[#777777] mt-2 text-center font-sans">
                {block.alt}
              </figcaption>
            )}
          </figure>
        );
      }

      case 'grid': {
        const gridColsClass =
          block.cols === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2';

        return (
          <div
            key={index}
            className={`clear-both my-6 grid ${gridColsClass} gap-3`}
          >
            {block.images.map((item, imgIdx) => (
              <figure key={imgIdx} className="m-0 min-w-0">
                <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#E5E5E0] bg-[#F4F4F0]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.src}
                    alt={item.alt || `US2TH editorial grid photo ${imgIdx + 1}`}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
                {item.alt && (
                  <figcaption className="text-[11px] text-[#777777] mt-1.5 text-center font-sans">
                    {item.alt}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        );
      }

      case 'h2':
        return (
          <h2
            key={index}
            className="clear-both text-xl sm:text-2xl font-bold text-[#111111] font-heading leading-[1.35] pt-4 pb-0.5 break-words"
          >
            {renderInlineMarkdown(block.text, `h2-${index}`)}
          </h2>
        );

      case 'h3':
        return (
          <h3
            key={index}
            className="clear-both text-lg sm:text-xl font-bold text-[#111111] font-heading leading-[1.4] pt-2.5 break-words"
          >
            {renderInlineMarkdown(block.text, `h3-${index}`)}
          </h3>
        );

      case 'quote':
        return (
          <blockquote
            key={index}
            className="clear-both my-6 border-l-[3px] border-[#059669] bg-[#FBFBFA] pl-5 pr-4 py-4 rounded-r-xl text-lg sm:text-xl italic font-medium text-[#111111] leading-relaxed font-heading break-words"
          >
            {block.lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderInlineMarkdown(line, `q-${index}-${lIdx}`)}
              </React.Fragment>
            ))}
          </blockquote>
        );

      case 'note': {
        const noteHeading = block.title || 'NOTE / SPEC';
        const nonEmptyLines = block.lines.map((l) => l.trim()).filter(Boolean);
        return (
          <aside
            key={index}
            className="clear-both relative my-7 rounded-xl bg-[#FFFDF5] border border-[#EAE3C8] px-5 pt-6 pb-4 shadow-[0_3px_10px_rgba(17,17,17,0.05)] text-left"
          >
            <span
              aria-hidden="true"
              className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 rounded-[2px] bg-[#F3E8C8]/80 border border-[#E2D4AA]/60 backdrop-blur-[1px] -rotate-2 pointer-events-none"
            />
            <span className="block text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-[#8C7B48] mb-2">
              {noteHeading}
            </span>
            <div className="space-y-1.5 text-sm sm:text-[15px] text-[#2A2A2A] leading-relaxed font-sans break-words">
              {nonEmptyLines.length > 0 ? (
                nonEmptyLines.map((line, lIdx) => {
                  const bulletMatch = line.match(UL_LINE_REGEX);
                  if (bulletMatch) {
                    return (
                      <div key={lIdx} className="flex items-start gap-2">
                        <span className="text-[#059669] font-bold mt-0.5" aria-hidden="true">
                          •
                        </span>
                        <span className="flex-1 min-w-0">
                          {renderInlineMarkdown(bulletMatch[2], `note-li-${index}-${lIdx}`)}
                        </span>
                      </div>
                    );
                  }
                  return (
                    <p key={lIdx}>
                      {renderInlineMarkdown(line, `note-p-${index}-${lIdx}`)}
                    </p>
                  );
                })
              ) : (
                <p className="text-[#777777] italic">รายละเอียดเพิ่มเติม...</p>
              )}
            </div>
          </aside>
        );
      }

      case 'cta': {
        const ctaText =
          block.lines
            .map((l) => l.trim())
            .filter(Boolean)
            .join(' ') ||
          'สนใจคู่นี้หรือหาไซส์ใหญ่ไม่เจอ? ส่งชื่อรุ่นให้ US2TH ช่วยเช็คราคาเหมาจ่ายจบหน้าบ้านได้ฟรี';
        const ctaLabel = block.title || 'ฝากกด / เช็คราคาคู่นี้';

        return (
          <div
            key={index}
            className="clear-both my-6 rounded-2xl bg-zinc-950 text-white border border-zinc-800 px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left"
          >
            <div className="space-y-1 min-w-0">
              <span className="block text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-emerald-400">
                US2TH CONCIERGE
              </span>
              <p className="text-sm sm:text-[15px] font-semibold text-white leading-relaxed font-sans break-words">
                {renderInlineMarkdown(ctaText, `cta-${index}`)}
              </p>
            </div>

            <Link
              href="/#inquiry"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors font-heading shrink-0 shadow-xs"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
          </div>
        );
      }

      case 'ul':
        return (
          <ul
            key={index}
            className="list-disc pl-5 space-y-2 text-[#333333] text-[15px] sm:text-base lg:text-[17px] leading-relaxed font-sans"
          >
            {block.items.map((item, liIdx) => (
              <li key={liIdx} className="break-words">
                {renderInlineMarkdown(item, `ul-${index}-${liIdx}`)}
              </li>
            ))}
          </ul>
        );

      case 'ol':
        return (
          <ol
            key={index}
            className="list-decimal pl-5 space-y-2 text-[#333333] text-[15px] sm:text-base lg:text-[17px] leading-relaxed font-sans"
          >
            {block.items.map((item, liIdx) => (
              <li key={liIdx} className="break-words">
                {renderInlineMarkdown(item, `ol-${index}-${liIdx}`)}
              </li>
            ))}
          </ol>
        );

      case 'paragraph': {
        const isLead = !seenFirstParagraph;
        seenFirstParagraph = true;

        return (
          <p
            key={index}
            className={
              isLead
                ? 'text-[#1F1F1F] text-[17px] sm:text-[18px] lg:text-[19px] leading-relaxed font-normal font-sans break-words'
                : 'text-[#333333] text-[15px] sm:text-base lg:text-[17px] leading-relaxed font-sans break-words'
            }
          >
            {block.lines.map((line, lineIdx) => (
              <React.Fragment key={lineIdx}>
                {lineIdx > 0 && <br />}
                {renderInlineMarkdown(line, `p-${index}-${lineIdx}`)}
              </React.Fragment>
            ))}
          </p>
        );
      }
    }
  });
}
