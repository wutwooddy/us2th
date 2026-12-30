'use client';

import React from 'react';
import { Settings2 } from 'lucide-react';
import { openCookieSettings } from '@/lib/cookieConsent';

interface CookieSettingsTriggerProps {
  className?: string;
  label?: string;
  showIcon?: boolean;
}

export default function CookieSettingsTrigger({
  className = 'inline-flex items-center gap-1.5 text-sm font-semibold text-[#1A3A2B] hover:text-[#111111] underline underline-offset-2 transition-colors cursor-pointer',
  label = 'ตั้งค่าคุกกี้ของคุณ',
  showIcon = true,
}: CookieSettingsTriggerProps) {
  return (
    <button
      type="button"
      onClick={() => openCookieSettings()}
      className={className}
    >
      {showIcon && <Settings2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </button>
  );
}
