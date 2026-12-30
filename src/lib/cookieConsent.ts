export interface CookieConsentState {
  version: 1;
  necessary: true;
  analytics: boolean;
  updatedAt: string;
}

export const COOKIE_CONSENT_KEY = 'us2th_cookie_consent_v1';
export const COOKIE_CONSENT_UPDATED_EVENT = 'us2th:cookie-consent-updated';
export const OPEN_COOKIE_SETTINGS_EVENT = 'us2th:open-cookie-settings';
export const SSR_CONSENT_SENTINEL = '__ssr__';

export function getCookieConsentServerSnapshot(): string {
  return SSR_CONSENT_SENTINEL;
}

export function getCookieConsentSnapshot(): string | null {
  if (typeof window === 'undefined') return SSR_CONSENT_SENTINEL;
  try {
    return window.localStorage.getItem(COOKIE_CONSENT_KEY);
  } catch {
    return null;
  }
}

export function subscribeCookieConsent(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === COOKIE_CONSENT_KEY) {
      callback();
    }
  };
  const handleCustom = () => callback();

  window.addEventListener('storage', handleStorage);
  window.addEventListener(COOKIE_CONSENT_UPDATED_EVENT, handleCustom);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(COOKIE_CONSENT_UPDATED_EVENT, handleCustom);
  };
}

export function parseCookieConsent(raw: string | null): CookieConsentState | null {
  if (!raw || raw === SSR_CONSENT_SENTINEL) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (typeof parsed.analytics === 'boolean') {
      return {
        version: 1,
        necessary: true,
        analytics: parsed.analytics,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCookieConsent(analytics: boolean): CookieConsentState {
  const next: CookieConsentState = {
    version: 1,
    necessary: true,
    analytics,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or private mode restrictions
    }
    window.dispatchEvent(new Event(COOKIE_CONSENT_UPDATED_EVENT));
  }

  return next;
}

export function openCookieSettings(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
  }
}
