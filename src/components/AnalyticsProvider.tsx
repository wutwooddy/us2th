'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { GoogleAnalytics } from '@next/third-parties/google';

interface AnalyticsProviderProps {
  gaId?: string;
}

const EXCLUDED_PREFIXES = ['/cms', '/us2th-admin'];

export default function AnalyticsProvider({ gaId }: AnalyticsProviderProps) {
  const pathname = usePathname();
  const trimmedGaId = gaId?.trim();

  if (!trimmedGaId) return null;
  if (pathname && EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  return <GoogleAnalytics gaId={trimmedGaId} />;
}
