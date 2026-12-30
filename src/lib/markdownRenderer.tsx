import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import {
  formatImageCredit,
  hasImageCreditPrefix,
  splitCaptionAndCredit,
} from '@/lib/articleUtils';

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
        <strong key={key} className="font-bold text-[var(--ink-primary)]">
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
            className="text-[var(--brand-olive)] hover:text-[var(--brand-olive-hover)] underline underline-offset-2 font-semibold break-words"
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
  caption: string;
  credit: string;
  src: string;
}

type EditorialBlock =
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | {
      type: 'image';
      caption: string;
      credit: string;
      src: string;
      align: ImageAlign;
      size: ImageSize;
    }
  | { type: 'grid'; cols: 2 | 3; images: GridImageItem[]; credit?: string }
  | { type: 'credit'; text: string }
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

function isStandaloneCreditLine(trimmed: string): boolean {
  return trimmed.length > 0 && trimmed.length <= 140 && hasImageCreditPrefix(trimmed);
}

/**
 * Parses image alt + optional credit + optional layout spec after '|':
 * Examples:
 * - ![image|full](url)                              -> align: 'center', size: 'full'
 * - ![image|left](url)                              -> align: 'left',   size: 'md'
 * - ![image|left-sm](url)                           -> align: 'left',   size: 'sm'
 * - ![image|right-md](url)                          -> align: 'right',  size: 'md'
 * - ![Caption | Photo: @username|left-md](url)      -> caption, credit, align: 'left', size: 'md'
 * - ![Caption (Cr. Hypebeast)|full](url)            -> caption, credit: 'Image: Hypebeast', size: 'full'
 * - ![Photo: @username|full](url)                   -> caption: '', credit: 'Photo: @username', size: 'full'
 */
function parseImageMeta(rawAlt: string): {
  caption: string;
  credit: string;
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

      const { caption, credit } = splitCaptionAndCredit(parts.slice(0, -1).join(' | '));
      return {
        caption,
        credit,
        align,
        size: resolvedSize,
      };
    }
  }

  const { caption, credit } = splitCaptionAndCredit(rawAlt);
  return {
    caption,
    credit,
    align: 'center',
    size: 'full',
  };
}

function getSingleImageClasses(align: ImageAlign, size: ImageSize): {
  figureClass: string;
  frameClass: string;
  imgClass: string;
} {
  const baseFrame =
    'w-full overflow-hidden rounded-none bg-neutral-50 border border-neutral-200/80';

  if (size === 'full') {
    return {
      figureClass: 'clear-both my-6 w-full',
      frameClass: baseFrame,
      imgClass: 'block w-full max-h-[560px] object-cover',
    };
  }

  if (align === 'left') {
    const widthClass = size === 'sm' ? 'md:w-[36%]' : 'md:w-[46%]';
    return {
      figureClass: `w-full my-5 md:my-1.5 md:float-left md:clear-left ${widthClass} md:mr-6 md:mb-4`,
      frameClass: baseFrame,
      imgClass: 'block w-full max-h-[440px] md:max-h-[360px] object-cover',
    };
  }

  if (align === 'right') {
    const widthClass = size === 'sm' ? 'md:w-[36%]' : 'md:w-[46%]';
    return {
      figureClass: `w-full my-5 md:my-1.5 md:float-right md:clear-right ${widthClass} md:ml-6 md:mb-4`,
      frameClass: baseFrame,
      imgClass: 'block w-full max-h-[440px] md:max-h-[360px] object-cover',
    };
  }

  // Center aligned (sm or md) — full width on mobile, centered editorial column on desktop
  const centerWidthClass = size === 'sm' ? 'md:w-[50%]' : 'md:w-[74%]';
  return {
    figureClass: `clear-both my-6 w-full ${centerWidthClass} md:mx-auto`,
    frameClass: baseFrame,
    imgClass: 'block w-full max-h-[480px] object-cover',
  };
}

function isSpecialLineStart(trimmed: string): boolean {
  return (
    trimmed.length === 0 ||
    STANDALONE_IMG_REGEX.test(trimmed) ||
    FENCE_OPEN_REGEX.test(trimmed) ||
    isStandaloneCreditLine(trimmed) ||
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
        let gridCredit = '';

        for (const rawLine of bodyLines) {
          const line = rawLine.trim();
          if (!line) continue;
          const imgMatch = line.match(STANDALONE_IMG_REGEX);
          if (imgMatch) {
            const { caption, credit } = parseImageMeta(imgMatch[1]);
            const src = imgMatch[2].trim();
            if (isSafeHref(src)) {
              images.push({ caption, credit, src });
            }
          } else if (isSafeHref(line)) {
            images.push({ caption: '', credit: '', src: line });
          } else if (isStandaloneCreditLine(line)) {
            gridCredit = formatImageCredit(line);
          }
        }

        if (images.length > 0) {
          const effectiveCols: 2 | 3 =
            headerArg ? parsedCols : images.length >= 3 ? 3 : 2;
          blocks.push({
            type: 'grid',
            cols: effectiveCols,
            images,
            ...(gridCredit ? { credit: gridCredit } : {}),
          });
        }
        continue;
      }

      blocks.push({ type: kind, title: headerArg, lines: bodyLines });
      continue;
    }

    // 2. Standalone image (supports ![Caption | Photo: @user|left-md](url), ![image|full](url), etc.)
    const imgMatch = trimmed.match(STANDALONE_IMG_REGEX);
    if (imgMatch) {
      const { caption, credit, align, size } = parseImageMeta(imgMatch[1]);
      blocks.push({
        type: 'image',
        caption,
        credit,
        src: imgMatch[2].trim(),
        align,
        size,
      });
      i += 1;
      continue;
    }

    // 2b. Standalone credit line (e.g. legacy "Cr. Hypebeast" or "Photo: @username" right below an image)
    if (isStandaloneCreditLine(trimmed)) {
      const formattedCredit = formatImageCredit(trimmed);
      if (formattedCredit) {
        const prevBlock = blocks[blocks.length - 1];
        if (prevBlock && prevBlock.type === 'image' && !prevBlock.credit) {
          prevBlock.credit = formattedCredit;
        } else if (prevBlock && prevBlock.type === 'grid' && !prevBlock.credit) {
          prevBlock.credit = formattedCredit;
        } else {
          blocks.push({ type: 'credit', text: formattedCredit });
        }
      }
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
 * - Crisp editorial images with size (sm/md/full), alignment (center/left/right), distinct Caption & Credit
 *   e.g. ![Caption | Photo: @username|left-md](url), ![Image: Brand|full](url)
 * - Automatic legacy `Cr.` conversion to clean magazine `Photo:` / `Image:` credits
 * - Multi-image responsive grid blocks (:::grid 2 -> aspect-[4/3], :::grid 3 -> aspect-square)
 * - SafeImage fallback to us2th-placeholder.svg on missing/broken image URLs
 * - Pull Quotes (> text), Note boxes (:::note), Inline CTA blocks (:::cta), H2/H3, lists, bold & links
 */
export function renderMarkdownBlocks(content: string): React.ReactNode[] {
  if (!content || !content.trim()) return [];

  const blocks = parseEditorialBlocks(content);
  let seenFirstParagraph = false;
  let hasFloatedImage = false;

  const rendered = blocks.map((block, index) => {
    switch (block.type) {
      case 'image': {
        const { figureClass, frameClass, imgClass } = getSingleImageClasses(
          block.align,
          block.size
        );
        if (block.size !== 'full' && (block.align === 'left' || block.align === 'right')) {
          hasFloatedImage = true;
        }
        const safeSrc = isSafeHref(block.src) ? block.src : null;

        return (
          <figure key={index} className={figureClass}>
            <div className={frameClass}>
              <SafeImage
                src={safeSrc}
                alt={block.caption || block.credit || 'US2TH editorial photo'}
                loading="lazy"
                className={imgClass}
              />
            </div>
            {(block.caption || block.credit) && (
              <figcaption className="mt-2.5 flex flex-col gap-0.5 text-left">
                {block.caption && (
                  <span className="text-[13px] leading-snug font-medium text-neutral-700 font-sans break-words">
                    {block.caption}
                  </span>
                )}
                {block.credit && (
                  <span className="text-[11px] leading-normal text-neutral-400 tracking-wide font-sans break-words">
                    {block.credit}
                  </span>
                )}
              </figcaption>
            )}
          </figure>
        );
      }

      case 'grid': {
        const gridColsClass =
          block.cols === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2';
        const aspectClass = block.cols === 3 ? 'aspect-square' : 'aspect-[4/3]';

        return (
          <div key={index} className="clear-both flow-root my-6 w-full">
            <div className={`grid ${gridColsClass} gap-3 sm:gap-3.5 items-start w-full`}>
              {block.images.map((item, imgIdx) => {
                const safeSrc = isSafeHref(item.src) ? item.src : null;
                return (
                  <figure key={imgIdx} className="m-0 min-w-0 w-full">
                    <div
                      className={`relative ${aspectClass} w-full overflow-hidden rounded-none bg-neutral-50 border border-neutral-200/80`}
                    >
                      <SafeImage
                        src={safeSrc}
                        alt={
                          item.caption ||
                          item.credit ||
                          `US2TH editorial grid photo ${imgIdx + 1}`
                        }
                        loading="lazy"
                        className="block w-full h-full object-cover"
                      />
                    </div>
                    {(item.caption || item.credit) && (
                      <figcaption className="mt-2 flex flex-col gap-0.5 text-left">
                        {item.caption && (
                          <span className="text-xs leading-snug font-medium text-neutral-700 font-sans break-words">
                            {item.caption}
                          </span>
                        )}
                        {item.credit && (
                          <span className="text-[11px] leading-normal text-neutral-400 tracking-wide font-sans break-words">
                            {item.credit}
                          </span>
                        )}
                      </figcaption>
                    )}
                  </figure>
                );
              })}
            </div>
            {block.credit && (
              <p className="mt-2 text-[11px] leading-normal text-neutral-400 tracking-wide font-sans text-left break-words">
                {block.credit}
              </p>
            )}
          </div>
        );
      }

      case 'credit':
        return (
          <p
            key={index}
            className="clear-both text-[11px] leading-normal text-neutral-400 tracking-wide font-sans -mt-2 break-words"
          >
            {block.text}
          </p>
        );

      case 'h2':
        return (
          <h2
            key={index}
            className="clear-both flow-root text-xl sm:text-2xl font-bold text-[var(--ink-primary)] font-heading leading-[1.35] pt-5 pb-0.5 break-words"
          >
            {renderInlineMarkdown(block.text, `h2-${index}`)}
          </h2>
        );

      case 'h3':
        return (
          <h3
            key={index}
            className="clear-both flow-root text-lg sm:text-xl font-bold text-[var(--ink-primary)] font-heading leading-[1.4] pt-3 break-words"
          >
            {renderInlineMarkdown(block.text, `h3-${index}`)}
          </h3>
        );

      case 'quote':
        return (
          <blockquote
            key={index}
            className="clear-both flow-root my-6 border-l-[3px] border-[var(--brand-olive)] bg-[var(--surface-cream)] pl-5 pr-4 py-4 rounded-none text-lg sm:text-xl italic font-medium text-[var(--ink-primary)] leading-relaxed font-heading break-words"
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
            className="clear-both flow-root relative my-7 rounded-sm bg-[#FFFDF5] border border-[#EAE3C8] px-5 pt-6 pb-4 shadow-[0_3px_10px_rgba(17,17,17,0.05)] text-left"
          >
            <span
              aria-hidden="true"
              className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 rounded-[2px] bg-[#F3E8C8]/80 border border-[#E2D4AA]/60 backdrop-blur-[1px] -rotate-2 pointer-events-none"
            />
            <span className="block text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-[#8C7B48] mb-2">
              {noteHeading}
            </span>
            <div className="space-y-1.5 text-sm sm:text-[15px] text-[var(--ink-primary)] leading-relaxed font-sans break-words">
              {nonEmptyLines.length > 0 ? (
                nonEmptyLines.map((line, lIdx) => {
                  const bulletMatch = line.match(UL_LINE_REGEX);
                  if (bulletMatch) {
                    return (
                      <div key={lIdx} className="flex items-start gap-2">
                        <span className="text-[var(--brand-olive)] font-bold mt-0.5" aria-hidden="true">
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
                <p className="text-[var(--ink-muted)] italic">รายละเอียดเพิ่มเติม...</p>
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
            className="clear-both flow-root my-6 rounded-sm bg-[var(--surface-dark-olive)] text-[#F5F3EE] border border-[#2C3226] px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left"
          >
            <div className="space-y-1 min-w-0">
              <span className="block text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#C5D1AB]">
                US2TH CONCIERGE
              </span>
              <p className="text-sm sm:text-[15px] font-semibold text-[#F5F3EE] leading-relaxed font-sans break-words">
                {renderInlineMarkdown(ctaText, `cta-${index}`)}
              </p>
            </div>

            <Link
              href="/#inquiry"
              className="min-h-[44px] px-5 py-2.5 rounded-sm bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors font-heading shrink-0 shadow-xs"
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
            className="flow-root list-disc pl-5 space-y-2 text-[#353930] text-[15px] sm:text-base lg:text-[17px] leading-relaxed font-sans"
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
            className="flow-root list-decimal pl-5 space-y-2 text-[#353930] text-[15px] sm:text-base lg:text-[17px] leading-relaxed font-sans"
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
                ? 'text-[var(--ink-primary)] text-[17px] sm:text-[18px] lg:text-[19px] leading-relaxed font-normal font-sans break-words'
                : 'text-[#353930] text-[15px] sm:text-base lg:text-[17px] leading-relaxed font-sans break-words'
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

  if (hasFloatedImage) {
    rendered.push(
      <div key="editorial-float-clear" className="clear-both" aria-hidden="true" />
    );
  }

  return rendered;
}
