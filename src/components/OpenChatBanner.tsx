'use client';

import React from 'react';
import { MessageCircle, Bell, Sparkles, ArrowUpRight } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';

export default function OpenChatBanner() {
  return (
    <section
      id="openchat"
      className="w-full bg-[var(--surface-cream)] pt-4 sm:pt-5 pb-3 sm:pb-3.5 px-4 sm:px-5 lg:px-6 text-[var(--ink-primary)] relative"
    >
      <div className="max-w-[1480px] mx-auto">
        {/* Sleek Dark Olive Streetwear Community Banner */}
        <div className="relative overflow-hidden bg-[var(--surface-dark-olive)] text-[#F5F3EE] border border-[#2C3226] px-5 py-6 sm:px-8 sm:py-7 lg:px-10 lg:py-8 rounded-2xl shadow-sm">
          {/* Subtle Ambient Glow Accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#4A5335]/25 blur-3xl"
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-left">
            <div className="max-w-2xl space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--brand-olive)]/45 border border-[#8F9E6E]/45 text-[#E8EAE2] text-[11px] font-mono font-bold uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C5D1AB]" />
                  6,200+ MEMBERS · FREE
                </span>
                <span className="text-[11px] font-mono uppercase tracking-widest text-[#A4A89B]">
                  STREETWEAR &amp; SNEAKER HUB
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold !text-[#F5F3EE] tracking-tight font-heading leading-snug">
                US2TH LINE OpenChat
              </h3>

              <p className="text-xs sm:text-sm text-[#D2D5CA] leading-relaxed font-sans">
                เข้ากลุ่มคุยสายสนีกเกอร์และสตรีทแวร์ รับแจ้งเตือนดีลลดราคาก่อนใคร เช็คดรอปรุ่นหายาก และสอบถามราคาพรีออเดอร์ได้ฟรี
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--surface-dark-card)] border border-[#2C3226] text-xs font-medium text-[#E8EAE2] font-sans">
                  <Bell className="w-3.5 h-3.5 text-[#C5D1AB] shrink-0" />
                  <span>แจ้งเตือนดีลลดราคาก่อนใคร</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--surface-dark-card)] border border-[#2C3226] text-xs font-medium text-[#E8EAE2] font-sans">
                  <Sparkles className="w-3.5 h-3.5 text-[#C5D1AB] shrink-0" />
                  <span>อัปเดตวันวางจำหน่ายรุ่นหายาก</span>
                </span>
              </div>
            </div>

            {/* Right: Crisp Brand Olive CTA */}
            <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0 lg:min-w-[240px]">
              <a
                href="https://bit.ly/3FFICJz"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackEvent('click_social_contact', {
                    channel: 'line_openchat',
                    location: 'openchat_banner',
                  })
                }
                className="w-full min-h-[48px] px-6 bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm font-heading tracking-wide tactile-btn"
              >
                <MessageCircle className="w-5 h-5 shrink-0" />
                <span>เข้าร่วมกลุ่มคุยฟรี</span>
                <ArrowUpRight className="w-4 h-4 shrink-0" />
              </a>

              <span className="text-[11px] text-[#A4A89B] font-sans text-center lg:text-right">
                กดเข้ากลุ่มได้ทันที ไม่ต้องแอดเพื่อน
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
