'use client';

import React from 'react';
import Link from 'next/link';
import { MessageCircle, Send } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';

export default function Header() {
  return (
    <header className="sticky top-0 z-40 w-full bg-[#FFFFFF] border-b border-[#E5E2DA]">
      <div className="max-w-[1480px] mx-auto flex items-center justify-between min-h-[68px] py-2.5 px-4 sm:px-5 lg:px-6 gap-3">
        {/* Logo Section */}
        <div className="flex items-center min-w-0">
          <Link
            href="/"
            aria-label="หน้าแรก US2TH"
            className="min-h-[44px] flex items-center pr-4 sm:pr-7 lg:pr-8 lg:border-r border-[#E5E2DA] select-none group shrink-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/us2th-logo-horizontal.png"
              alt="US2TH"
              className="h-7 md:h-8 w-auto object-contain transition-opacity group-hover:opacity-85"
            />
          </Link>

          {/* Navigation */}
          <nav className="hidden lg:flex items-center px-6 xl:px-7 gap-5 xl:gap-8 text-[15px] font-medium tracking-normal text-[#333333] font-sans">
            <Link
              href="/#flashsale"
              className="min-h-[44px] inline-flex items-center whitespace-nowrap hover:text-[#111111] transition-colors"
            >
              ดีลพิเศษวันนี้
            </Link>
            <Link
              href="/journal"
              className="min-h-[44px] inline-flex items-center whitespace-nowrap hover:text-[#111111] transition-colors"
            >
              US2TH Journal
            </Link>
            <Link
              href="/#showcase"
              className="min-h-[44px] inline-flex items-center whitespace-nowrap hover:text-[#111111] transition-colors"
            >
              ผลงานจัดส่ง
            </Link>
            <Link
              href="/#inquiry"
              className="min-h-[44px] inline-flex items-center gap-2 whitespace-nowrap text-[#111111] bg-[#FAFAFA] border border-[#E5E2DA] hover:border-[#1A3A2B] hover:bg-[#F5F4EF] px-4 py-1.5 rounded-full transition-all text-sm xl:text-[15px] font-medium"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#1A3A2B] shrink-0" />
              <span>ฝากหาของ / เช็คราคา</span>
            </Link>
          </nav>
        </div>

        {/* Action CTAs Column */}
        <div className="flex items-center gap-2.5 text-sm shrink-0">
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
            className="min-h-[42px] flex items-center justify-center gap-1.5 whitespace-nowrap px-4 sm:px-4.5 py-2 bg-[#1A3A2B] hover:bg-[#132B20] text-white text-sm font-semibold rounded-md transition-all tracking-[0.04em] font-heading cursor-pointer tactile-btn"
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
            className="hidden sm:flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap px-4 py-2 bg-transparent hover:bg-[#F5F4EF] border border-[#D8D4CA] hover:border-[#111111] text-[#111111] text-sm font-medium rounded-md transition-all tracking-[0.04em] font-heading cursor-pointer tactile-btn"
          >
            <Send className="w-3.5 h-3.5 text-[#4A4A4A] shrink-0" />
            <span>Facebook</span>
          </a>
        </div>
      </div>
    </header>
  );
}
