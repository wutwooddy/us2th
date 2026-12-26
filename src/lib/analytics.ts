declare global {
  interface Window {
    gtag?: (
      command: 'event' | 'config' | 'js' | 'set',
      targetOrEventName: string | Date,
      params?: Record<string, string | number | boolean>
    ) => void;
  }
}

export type AnalyticsEventParams = Record<
  string,
  string | number | boolean | null | undefined
>;

/**
 * Safely sends a GA4 custom event via window.gtag.
 * No-ops gracefully on SSR, when AdBlock blocks gtag, or when GA Measurement ID is unset.
 */
export function trackEvent(
  name: string,
  params?: AnalyticsEventParams
): void {
  if (typeof window === 'undefined') return;
  if (typeof window.gtag !== 'function') return;

  try {
    const cleanParams: Record<string, string | number | boolean> = {};
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') {
          cleanParams[key] = value;
        }
      }
    }
    window.gtag('event', name, cleanParams);
  } catch {
    // Never break UI interactions if analytics is blocked
  }
}
