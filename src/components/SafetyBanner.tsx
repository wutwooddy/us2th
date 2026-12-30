'use client';

import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function SafetyBanner() {
  return (
    <aside
      aria-label="Official verification advisory"
      className="w-full bg-[#F5F3EC] border-b border-[#E5E2DA] text-[#57544C] py-1.5 px-4 select-none text-[11px] sm:text-xs relative z-50"
    >
      <div className="max-w-[1400px] mx-auto flex items-center justify-center gap-1.5 text-center font-sans font-normal tracking-wide flex-wrap">
        <span className="inline-flex items-center gap-1 shrink-0 text-[#1A3A2B] font-medium">
          <ShieldCheck className="w-3.5 h-3.5 stroke-[1.75]" />
          <span>ช่องทางทางการ:</span>
        </span>
        <span className="leading-snug text-[#57544C]">
          โปรดระวังมิจฉาชีพแอบอ้าง ติดต่อและสั่งซื้อผ่าน{' '}
          <a
            href="https://lin.ee/ByS27YW"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#111111] font-medium underline underline-offset-4 decoration-[#1A3A2B]/60 hover:text-[#1A3A2B] transition-colors"
          >
            LINE OA
          </a>{' '}
          และ{' '}
          <a
            href="https://www.facebook.com/us2th"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#111111] font-medium underline underline-offset-4 decoration-[#1A3A2B]/60 hover:text-[#1A3A2B] transition-colors"
          >
            Facebook Messenger US2TH
          </a>{' '}
          เท่านั้น
        </span>
      </div>
    </aside>
  );
}
