'use client';

import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Cookie, Settings2, ShieldCheck, X } from 'lucide-react';
import {
  getCookieConsentServerSnapshot,
  getCookieConsentSnapshot,
  OPEN_COOKIE_SETTINGS_EVENT,
  parseCookieConsent,
  saveCookieConsent,
  SSR_CONSENT_SENTINEL,
  subscribeCookieConsent,
} from '@/lib/cookieConsent';

const EXCLUDED_PREFIXES = ['/cms', '/us2th-admin'];

export default function CookieConsentBanner() {
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const dialogTitleId = useId();
  const analyticsSwitchId = useId();

  const rawSnapshot = useSyncExternalStore(
    subscribeCookieConsent,
    getCookieConsentSnapshot,
    getCookieConsentServerSnapshot
  );

  const isClientHydrated = rawSnapshot !== SSR_CONSENT_SENTINEL;
  const savedConsent = parseCookieConsent(rawSnapshot);
  const [analyticsEnabled, setAnalyticsEnabled] = useState<boolean>(true);
  const isExcludedRoute = Boolean(
    pathname && EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );

  // Light-dismiss fallback for browsers without native <dialog closedby="any"> support (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [isExcludedRoute]);

  // Allow reopening Cookie Settings from /privacy or Footer anytime
  useEffect(() => {
    if (isExcludedRoute) return;

    const handleOpenRequest = () => {
      const current = parseCookieConsent(getCookieConsentSnapshot());
      setAnalyticsEnabled(current ? current.analytics : true);
      const dialog = dialogRef.current;
      if (dialog && !dialog.open) {
        dialog.showModal();
      }
    };

    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenRequest);
    return () => {
      window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenRequest);
    };
  }, [isExcludedRoute]);

  if (isExcludedRoute) return null;

  const openSettingsDialog = () => {
    setAnalyticsEnabled(savedConsent ? savedConsent.analytics : true);
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  const closeSettingsDialog = () => {
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
  };

  const handleAcceptAll = () => {
    saveCookieConsent(true);
    closeSettingsDialog();
  };

  const handleSavePreferences = () => {
    saveCookieConsent(analyticsEnabled);
    closeSettingsDialog();
  };

  const showBanner = isClientHydrated && savedConsent === null;

  return (
    <>
      {showBanner && (
        <section
          aria-label="การแจ้งเตือนการใช้คุกกี้"
          className="fixed bottom-0 inset-x-0 z-[60] bg-[#FFFFFF]/98 backdrop-blur-md border-t border-[#E5E2DA] shadow-[0_-8px_28px_rgba(17,17,17,0.08)]"
        >
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-6">
            <div className="flex items-start gap-2.5 min-w-0 text-left">
              <Cookie
                className="w-4 h-4 text-[#1A3A2B] shrink-0 mt-1 hidden sm:block"
                aria-hidden="true"
              />
              <p className="text-xs sm:text-[13px] text-[#333333] leading-relaxed font-sans">
                US2TH ใช้คุกกี้เพื่อวิเคราะห์และปรับปรุงประสบการณ์การใช้งานเว็บไซต์
                คุณสามารถศึกษารายละเอียดได้ที่{' '}
                <Link
                  href="/privacy"
                  className="font-semibold text-[#1A3A2B] hover:text-[#111111] underline underline-offset-2 transition-colors"
                >
                  นโยบายความเป็นส่วนตัว
                </Link>
              </p>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={openSettingsDialog}
                className="flex-1 md:flex-initial min-h-[40px] px-4 rounded-sm bg-[#FAF9F6] hover:bg-[#EFECE4] border border-[#E5E2DA] text-[#111111] text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
              >
                <Settings2 className="w-3.5 h-3.5 text-[#555555]" aria-hidden="true" />
                <span>ตั้งค่า</span>
              </button>

              <button
                type="button"
                onClick={handleAcceptAll}
                className="flex-1 md:flex-initial min-h-[40px] px-5 rounded-sm bg-[#1A3A2B] hover:bg-[#132B20] text-white text-xs sm:text-[13px] font-bold inline-flex items-center justify-center transition-colors cursor-pointer font-heading tactile-btn"
              >
                อนุญาตทั้งหมด
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Native <dialog> Cookie Preferences Modal (Top-layer, Esc & light-dismiss supported) */}
      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        {...({ closedby: 'any' } as Record<string, string>)}
        className="cookie-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-md bg-[#FFFFFF] border border-[#E5E2DA] p-0 text-left text-[#111111] shadow-2xl overflow-hidden"
      >
        <div className="p-5 sm:p-6 space-y-5 font-sans">
          <div className="flex items-start justify-between gap-3 border-b border-[#E5E2DA] pb-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1A3A2B]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                PDPA COOKIE SETTINGS
              </span>
              <h1
                id={dialogTitleId}
                className="text-lg sm:text-xl font-bold text-[#111111] font-heading leading-snug"
              >
                ตั้งค่าความเป็นส่วนตัวและคุกกี้
              </h1>
            </div>

            <button
              type="button"
              onClick={closeSettingsDialog}
              aria-label="ปิดหน้าต่างตั้งค่าคุกกี้"
              className="min-w-[36px] min-h-[36px] -mt-1 -mr-1 rounded-sm text-[#666666] hover:text-[#111111] hover:bg-[#FAF9F6] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[13px] sm:text-sm text-[#555555] leading-relaxed">
            คุณสามารถเลือกเปิดหรือปิดการใช้งานคุกกี้แต่ละประเภทได้ตามความต้องการ โดยศึกษาข้อมูลเพิ่มเติมได้ที่{' '}
            <Link
              href="/privacy"
              onClick={closeSettingsDialog}
              className="font-semibold text-[#1A3A2B] underline underline-offset-2"
            >
              นโยบายความเป็นส่วนตัว
            </Link>
          </p>

          <div className="space-y-3">
            {/* Category 1: Strictly Necessary */}
            <div className="rounded-sm bg-[#FAF9F6] border border-[#E5E2DA]/80 p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-bold text-[#111111] font-heading">
                  คุกกี้ที่จำเป็น (Necessary)
                </span>
                <span className="px-2 py-0.5 rounded-sm bg-[#EEF2F0] text-[#1A3A2B] text-xs font-semibold font-sans shrink-0">
                  เปิดตลอดเวลา
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-[#666666] leading-relaxed">
                จำเป็นสำหรับการทำงานพื้นฐาน ความปลอดภัยของเว็บไซต์ และการจดจำค่าความยินยอมคุกกี้ของคุณ
              </p>
            </div>

            {/* Category 2: Analytics */}
            <div className="rounded-sm bg-[#FAF9F6] border border-[#E5E2DA]/80 p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor={analyticsSwitchId}
                  className="text-sm font-bold text-[#111111] font-heading cursor-pointer"
                >
                  คุกกี้เพื่อการวิเคราะห์ (Analytics)
                </label>
                <input
                  id={analyticsSwitchId}
                  type="checkbox"
                  checked={analyticsEnabled}
                  onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                  {...({ switch: '' } as Record<string, string>)}
                  className="w-5 h-5 accent-[#1A3A2B] cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3A2B]"
                />
              </div>
              <p className="text-xs sm:text-[13px] text-[#666666] leading-relaxed">
                ช่วยให้เราเข้าใจพฤติกรรมการเข้าชมเว็บไซต์และบทความยอดนิยม เพื่อนำไปปรับปรุงเนื้อหาและบริการให้ดียิ่งขึ้น
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-[#E5E2DA]">
            <button
              type="button"
              onClick={handleSavePreferences}
              className="min-h-[42px] px-4 rounded-sm bg-[#FAF9F6] hover:bg-[#EFECE4] border border-[#E5E2DA] text-[#111111] text-xs sm:text-sm font-semibold transition-colors cursor-pointer font-heading"
            >
              บันทึกการตั้งค่า
            </button>
            <button
              type="button"
              onClick={handleAcceptAll}
              autoFocus
              className="min-h-[42px] px-5 rounded-sm bg-[#1A3A2B] hover:bg-[#132B20] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer font-heading tactile-btn"
            >
              อนุญาตทั้งหมด
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
