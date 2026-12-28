'use client';

import React from 'react';
import { MessageCircle, Bell, Sparkles, ArrowUpRight } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';

export default function OpenChatBanner() {
  return (
    <section
      id="openchat"
      className="w-full bg-[#FBFBFA] py-8 sm:py-10 px-4 sm:px-6 lg:px-8 text-[#111111] relative"
    >
      <div className="max-w-[1400px] mx-auto">
        {/* Sleek Dark Charcoal Streetwear Community Banner */}
        <div className="relative overflow-hidden bg-zinc-950 text-white border border-zinc-800 px-5 py-6 sm:px-8 sm:py-7 lg:px-10 lg:py-8 rounded-2xl shadow-sm">
          {/* Subtle Ambient Glow Accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#06C755]/15 blur-3xl"
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-left">
            <div className="max-w-2xl space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#06C755]/15 border border-[#06C755]/35 text-[#4ADE80] text-[11px] font-mono font-bold uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#06C755]" />
                  6,200+ MEMBERS · FREE
                </span>
                <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-400">
                  STREETWEAR &amp; SNEAKER HUB
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold !text-white tracking-tight font-heading leading-snug">
                US2TH LINE OpenChat
              </h3>

              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed font-sans">
                เข้ากลุ่มคุยสายสนีกเกอร์และสตรีทแวร์ รับแจ้งเตือนดีลลดราคาก่อนใคร เช็คดรอปรุ่นหายาก และสอบถามราคาพรีออเดอร์ได้ฟรี
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-medium text-zinc-200 font-sans">
                  <Bell className="w-3.5 h-3.5 text-[#06C755] shrink-0" />
                  <span>แจ้งเตือนดีลลดราคาก่อนใคร</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-medium text-zinc-200 font-sans">
                  <Sparkles className="w-3.5 h-3.5 text-[#06C755] shrink-0" />
                  <span>อัปเดตวันวางจำหน่ายรุ่นหายาก</span>
                </span>
              </div>
            </div>

            {/* Right: Crisp LINE Green CTA */}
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
                className="w-full min-h-[48px] px-6 bg-[#06C755] hover:bg-[#05B34C] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm font-heading tracking-wide tactile-btn"
              >
                <MessageCircle className="w-5 h-5 shrink-0" />
                <span>เข้าร่วมกลุ่มคุยฟรี</span>
                <ArrowUpRight className="w-4 h-4 shrink-0" />
              </a>

              <span className="text-[11px] text-zinc-400 font-sans text-center lg:text-right">
                กดเข้ากลุ่มได้ทันที ไม่ต้องแอดเพื่อน
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
