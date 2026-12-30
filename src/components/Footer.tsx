'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';
import { openCookieSettings } from '@/lib/cookieConsent';

export default function Footer() {
  return (
    <footer className="w-full bg-[#ECE9E1] border-t border-[var(--border-warm)] pt-8 pb-24 lg:py-10 px-4 sm:px-6 lg:px-8 text-[var(--ink-muted)] font-sans overflow-x-hidden">
      <div className="max-w-[1400px] mx-auto">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-5">
          <div className="text-left space-y-1.5">
            <div className="flex items-baseline gap-2.5">
              <span className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--ink-primary)] font-heading">
                US2TH
              </span>
              <span className="text-xs tracking-[0.18em] text-[var(--ink-muted)] font-mono font-semibold uppercase">
                GLOBAL SOURCING
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed font-sans">
              &copy; {new Date().getFullYear()} US2TH · บริการสั่งซื้อและนำเข้าสินค้าทั่วโลก สตรีทแวร์ สนีกเกอร์ และของสะสม
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs sm:text-[13px]">
              <Link
                href="/privacy"
                className="text-[var(--ink-muted)] hover:text-[var(--brand-olive)] underline underline-offset-4 transition-colors font-medium"
              >
                นโยบายความเป็นส่วนตัว
              </Link>
              <span className="text-[var(--border-warm)]" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => openCookieSettings()}
                className="text-[var(--ink-muted)] hover:text-[var(--brand-olive)] underline underline-offset-4 transition-colors font-medium cursor-pointer"
              >
                ตั้งค่าคุกกี้
              </button>
            </div>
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
              className="min-h-[42px] text-[var(--brand-olive)] hover:text-[var(--brand-olive-hover)] inline-flex items-center gap-1.5 transition-colors bg-[#FDFCF9] border border-[var(--border-warm)] hover:border-[var(--brand-olive)] hover:bg-[var(--brand-olive-soft)] px-4 py-2 rounded-full tactile-btn font-semibold shadow-2xs"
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
              className="min-h-[42px] text-[var(--ink-primary)] hover:text-[var(--brand-olive)] inline-flex items-center gap-1.5 transition-colors bg-[#FDFCF9] border border-[var(--border-warm)] hover:border-[var(--brand-olive)] px-4 py-2 rounded-full tactile-btn font-semibold shadow-2xs"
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
              className="min-h-[42px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] inline-flex items-center gap-1.5 transition-colors bg-[#FDFCF9] border border-[var(--border-warm)] hover:border-[var(--ink-primary)] px-4 py-2 rounded-full tactile-btn font-semibold shadow-2xs"
            >
              LINE OpenChat <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
