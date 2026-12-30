'use client';

import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function SafetyBanner() {
  return (
    <aside
      aria-label="Official verification advisory"
      className="w-full bg-[#ECE9E1] border-b border-[var(--border-warm)] text-[var(--ink-muted)] py-2.5 px-4 select-none text-xs md:text-sm relative z-50"
    >
      <div className="max-w-[1400px] mx-auto flex items-center justify-center gap-2 text-center font-sans font-medium flex-wrap">
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <ShieldCheck className="w-4 h-4 text-[var(--brand-olive)]" />
          <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-[var(--brand-olive-soft)] border border-[var(--border-warm)] text-[var(--brand-olive)] text-[11px] font-semibold tracking-wider uppercase font-heading">
            ช่องทางทางการ
          </span>
        </div>
        <span className="leading-relaxed text-[var(--ink-muted)]">
          โปรดระวังมิจฉาชีพแอบอ้าง ติดต่อและสั่งซื้อผ่าน{' '}
          <a
            href="https://lin.ee/ByS27YW"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--ink-primary)] font-bold underline underline-offset-4 decoration-[var(--brand-olive)] hover:text-[var(--brand-olive)] transition-colors"
          >
            LINE OA
          </a>{' '}
          และ{' '}
          <a
            href="https://www.facebook.com/us2th"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--ink-primary)] font-bold underline underline-offset-4 decoration-[var(--brand-olive)] hover:text-[var(--brand-olive)] transition-colors"
          >
            Facebook Messenger US2TH
          </a>{' '}
          เท่านั้น
        </span>
      </div>
    </aside>
  );
}
