'use client';

import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';

export default function Footer() {
  return (
    <footer className="w-full bg-[#F4F4F0] border-t border-[#E5E5E0] pt-8 pb-24 lg:py-9 px-4 sm:px-6 lg:px-8 text-[#555555] font-sans overflow-x-hidden">
      <div className="max-w-[1400px] mx-auto">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-5">
          <div className="text-left space-y-1">
            <div className="flex items-baseline gap-2.5">
              <span className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111] font-heading">
                US2TH
              </span>
              <span className="text-[11px] tracking-[0.18em] text-[#777777] font-mono font-semibold uppercase">
                GLOBAL SOURCING
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#666666] leading-relaxed font-sans">
              &copy; {new Date().getFullYear()} US2TH · บริการสั่งซื้อและนำเข้าสินค้าทั่วโลก สตรีทแวร์ สนีกเกอร์ และของสะสม
            </p>
          </div>

          {/* Direct Social Links */}
          <div className="flex flex-wrap gap-2.5 text-xs sm:text-sm font-sans">
            <a
              href="https://lin.ee/ByS27YW"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackEvent('click_social_contact', {
                  channel: 'line_oa',
                  location: 'footer',
                })
              }
              className="min-h-[42px] text-[#059669] hover:text-[#047857] inline-flex items-center gap-1.5 transition-colors bg-white border border-[#D4D4CE] hover:border-[#111111] px-4 py-2 rounded-full tactile-btn font-semibold shadow-2xs"
            >
              LINE OA <ArrowUpRight className="w-4 h-4" />
            </a>
            <a
              href="https://www.facebook.com/us2th"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackEvent('click_social_contact', {
                  channel: 'facebook_page',
                  location: 'footer',
                })
              }
              className="min-h-[42px] text-[#111111] hover:text-[#059669] inline-flex items-center gap-1.5 transition-colors bg-white border border-[#D4D4CE] hover:border-[#111111] px-4 py-2 rounded-full tactile-btn font-semibold shadow-2xs"
            >
              Facebook US2TH <ArrowUpRight className="w-4 h-4" />
            </a>
            <a
              href="https://bit.ly/3FFICJz"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackEvent('click_social_contact', {
                  channel: 'line_openchat',
                  location: 'footer',
                })
              }
              className="min-h-[42px] text-[#555555] hover:text-[#111111] inline-flex items-center gap-1.5 transition-colors bg-white border border-[#D4D4CE] hover:border-[#111111] px-4 py-2 rounded-full tactile-btn font-semibold shadow-2xs"
            >
              LINE OpenChat <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
