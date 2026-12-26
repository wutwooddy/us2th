import React from 'react';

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

/**
 * Shared safe Markdown block renderer used by both /journal/[slug] and /cms Live Preview.
 * Supports: ## H2, ### H3, **bold**, unordered/ordered lists, [links](url), ![alt](imgUrl), and paragraphs.
 */
export function renderMarkdownBlocks(content: string): React.ReactNode[] {
  if (!content || !content.trim()) return [];

  const blocks = content
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    // Standalone Markdown image: ![alt](url)
    const imgMatch = block.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      const [, alt, src] = imgMatch;
      if (isSafeHref(src)) {
        return (
          <figure key={index} className="my-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src.trim()}
              alt={alt || 'US2TH article image'}
              loading="lazy"
              className="w-full max-h-[480px] object-cover rounded-xl border border-[#E5E5E0] bg-[#F4F4F0]"
            />
            {alt && (
              <figcaption className="text-xs text-[#666666] mt-2 text-center font-sans">
                {alt}
              </figcaption>
            )}
          </figure>
        );
      }
    }

    // H3 heading
    if (block.startsWith('### ')) {
      return (
        <h3
          key={index}
          className="text-lg sm:text-xl font-bold text-[#111111] font-heading leading-[1.4] pt-2 break-words"
        >
          {renderInlineMarkdown(block.replace(/^###\s+/, ''), `h3-${index}`)}
        </h3>
      );
    }

    // H2 heading
    if (block.startsWith('## ')) {
      return (
        <h2
          key={index}
          className="text-xl sm:text-2xl font-bold text-[#111111] font-heading leading-[1.4] pt-3 break-words"
        >
          {renderInlineMarkdown(block.replace(/^##\s+/, ''), `h2-${index}`)}
        </h2>
      );
    }

    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);

    // Unordered list (- , * , • )
    if (lines.length > 0 && lines.every((line) => /^([-*•])\s+/.test(line))) {
      return (
        <ul
          key={index}
          className="list-disc pl-5 space-y-2 text-[#333333] text-[15px] sm:text-base lg:text-[17px] leading-[1.75] font-sans"
        >
          {lines.map((line, liIdx) => (
            <li key={liIdx} className="break-words">
              {renderInlineMarkdown(line.replace(/^([-*•])\s+/, ''), `ul-${index}-${liIdx}`)}
            </li>
          ))}
        </ul>
      );
    }

    // Ordered list (1. , 2. , ...)
    if (lines.length > 0 && lines.every((line) => /^\d+\.\s+/.test(line))) {
      return (
        <ol
          key={index}
          className="list-decimal pl-5 space-y-2 text-[#333333] text-[15px] sm:text-base lg:text-[17px] leading-[1.75] font-sans"
        >
          {lines.map((line, liIdx) => (
            <li key={liIdx} className="break-words">
              {renderInlineMarkdown(line.replace(/^\d+\.\s+/, ''), `ol-${index}-${liIdx}`)}
            </li>
          ))}
        </ol>
      );
    }

    // Standard paragraph with line breaks + inline markdown
    return (
      <p
        key={index}
        className="text-[#333333] text-[15px] sm:text-base lg:text-[17px] leading-[1.75] font-sans break-words"
      >
        {lines.map((line, lineIdx) => (
          <React.Fragment key={lineIdx}>
            {lineIdx > 0 && <br />}
            {renderInlineMarkdown(line, `p-${index}-${lineIdx}`)}
          </React.Fragment>
        ))}
      </p>
    );
  });
}
