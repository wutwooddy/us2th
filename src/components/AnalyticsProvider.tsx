'use client';

import React, { useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { GoogleAnalytics } from '@next/third-parties/google';
import {
  getCookieConsentServerSnapshot,
  getCookieConsentSnapshot,
  parseCookieConsent,
  subscribeCookieConsent,
} from '@/lib/cookieConsent';

interface AnalyticsProviderProps {
  gaId?: string;
}

const EXCLUDED_PREFIXES = ['/cms', '/us2th-admin'];

export default function AnalyticsProvider({ gaId }: AnalyticsProviderProps) {
  const pathname = usePathname();
  const rawConsent = useSyncExternalStore(
    subscribeCookieConsent,
    getCookieConsentSnapshot,
    getCookieConsentServerSnapshot
  );

  const trimmedGaId = gaId?.trim();
  const consent = parseCookieConsent(rawConsent);

  if (!trimmedGaId) return null;
  if (pathname && EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }
  // PDPA: Load analytics scripts only after explicit user consent for analytics cookies
  if (!consent?.analytics) return null;

  return <GoogleAnalytics gaId={trimmedGaId} />;
}
