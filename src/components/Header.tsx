'use client';

import React from 'react';
import Link from 'next/link';
import { MessageCircle, Send } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';

export default function Header() {
  return (
    <header className="sticky top-0 z-40 w-full bg-[var(--surface-cream)]/95 backdrop-blur-md border-b border-[var(--border-warm)]">
      <div className="max-w-[1400px] mx-auto flex items-center justify-between min-h-16 py-2 px-4 sm:px-6 lg:px-8 gap-2">
        {/* Logo Section */}
        <div className="flex items-center min-w-0">
          <Link
            href="/"
            aria-label="หน้าแรก US2TH"
            className="min-h-[44px] flex items-center gap-2.5 sm:gap-3 pr-3 sm:pr-6 lg:pr-8 lg:border-r border-[var(--border-warm)] select-none group shrink-0"
          >
            <div className="w-8 h-8 rounded-sm bg-[var(--surface-dark-olive)] text-[var(--surface-cream)] flex items-center justify-center font-heading font-black text-xs tracking-tighter transition-transform group-hover:scale-105 shrink-0">
              2TH
            </div>
            <div className="flex flex-col">
              <span className="text-lg md:text-xl font-bold tracking-tight text-[var(--ink-primary)] font-heading leading-none">
                US2TH
              </span>
              <span className="text-[9px] tracking-[0.18em] text-[var(--ink-muted)] font-semibold mt-1 font-heading uppercase">
                GLOBAL SOURCING
              </span>
            </div>
          </Link>

          {/* Navigation */}
          <nav className="hidden lg:flex items-center px-6 gap-7 text-sm font-medium tracking-normal text-[var(--ink-muted)] font-sans">
            <Link
              href="/#flashsale"
              className="min-h-[44px] inline-flex items-center hover:text-[var(--ink-primary)] transition-colors"
            >
              ดีลพิเศษวันนี้
            </Link>
            <Link
              href="/journal"
              className="min-h-[44px] inline-flex items-center hover:text-[var(--ink-primary)] transition-colors"
            >
              US2TH Journal
            </Link>
            <Link
              href="/#showcase"
              className="min-h-[44px] inline-flex items-center hover:text-[var(--ink-primary)] transition-colors"
            >
              ผลงานจัดส่ง
            </Link>
            <Link
              href="/#inquiry"
              className="min-h-[44px] inline-flex items-center gap-2 text-[var(--ink-primary)] bg-[#FDFCF9] border border-[var(--border-warm)] hover:border-[var(--brand-olive)] hover:bg-[var(--brand-olive-soft)] px-4 py-2 rounded-full transition-all text-sm font-medium shadow-2xs"
            >
              <span className="w-2 h-2 rounded-full bg-[var(--brand-olive)]" />
              <span>ฝากหาของ / เช็คราคา</span>
            </Link>
          </nav>
        </div>

        {/* Action CTAs Column */}
        <div className="flex items-center gap-2 sm:gap-3 text-sm shrink-0">
          {/* LINE Button */}
          <a
            href="https://lin.ee/ByS27YW"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackEvent('click_social_contact', {
                channel: 'line_oa',
                location: 'header',
              })
            }
            className="min-h-[44px] flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-xs sm:text-sm font-bold rounded-lg transition-all tracking-wide shadow-2xs font-heading cursor-pointer tactile-btn"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>LINE OA</span>
          </a>

          {/* FB Button */}
          <a
            href="https://www.facebook.com/us2th"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackEvent('click_social_contact', {
                channel: 'facebook_page',
                location: 'header',
              })
            }
            className="hidden sm:flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 bg-[#FDFCF9] hover:bg-[var(--brand-olive-soft)] border border-[var(--border-warm)] hover:border-[var(--brand-olive)] text-[var(--ink-primary)] text-xs sm:text-sm font-semibold rounded-lg transition-all tracking-wide font-heading cursor-pointer tactile-btn shadow-2xs"
          >
            <Send className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
            <span>Facebook</span>
          </a>
        </div>
      </div>
    </header>
  );
}
