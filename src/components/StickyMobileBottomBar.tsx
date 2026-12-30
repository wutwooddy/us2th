'use client';

import React from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';

export default function StickyMobileBottomBar() {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-[var(--surface-cream)]/95 backdrop-blur-md border-t border-[var(--border-warm)] p-3 flex gap-3 font-heading shadow-lg">
      {/* LINE OA Button */}
      <a
        href="https://lin.ee/ByS27YW"
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          trackEvent('click_social_contact', {
            channel: 'line_oa',
            location: 'sticky_mobile_bar',
          })
        }
        className="flex-1 h-12 bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 tactile-btn shadow-2xs tracking-wide"
      >
        <MessageCircle className="w-4 h-4" />
        <span>LINE OA</span>
      </a>

      {/* FB Messenger Button */}
      <a
        href="https://m.me/us2th"
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          trackEvent('click_social_contact', {
            channel: 'facebook_messenger',
            location: 'sticky_mobile_bar',
          })
        }
        className="flex-1 h-12 bg-[#FDFCF9] hover:bg-[var(--brand-olive-soft)] border border-[var(--border-warm)] text-[var(--ink-primary)] text-sm font-bold rounded-xl flex items-center justify-center gap-2 tactile-btn tracking-wide"
      >
        <Send className="w-4 h-4 text-[var(--ink-muted)]" />
        <span>Messenger</span>
      </a>
    </div>
  );
}
