import type { Metadata } from "next";
import { Kanit, Sarabun } from "next/font/google";
import AnalyticsProvider from "@/components/AnalyticsProvider";
import CookieConsentBanner from "@/components/CookieConsentBanner";
import "./globals.css";

const kanit = Kanit({
  weight: ["400", "600", "700", "900"],
  subsets: ["thai", "latin"],
  variable: "--font-kanit",
  display: "swap",
});

const sarabun = Sarabun({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  variable: "--font-sarabun",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.us2th.com"),
  title: "US2TH: RARE ITEM & SOURCING | บริการสั่งซื้อและนำเข้าสินค้าแบรนด์เนมต่างประเทศ",
  description: "บริการรับกดและนำเข้า รองเท้าสนีกเกอร์ เสื้อผ้าสตรีทแวร์ และของสะสมหายากจากทั่วทุกมุมโลก (US, JP, UK, EU, KR, HK, SG) ราคาเหมาจ่ายเบ็ดเสร็จรวมส่งถึงหน้าบ้านคุณ การันตีของแท้ 100%",
  alternates: {
    types: {
      "application/rss+xml": [
        {
          url: "https://www.us2th.com/rss.xml",
          title: "US2TH Journal",
        },
      ],
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${kanit.variable} ${sarabun.variable} scroll-smooth`}
    >
      <body className="bg-[var(--surface-cream)] text-[var(--ink-primary)] antialiased selection:bg-[var(--brand-olive)] selection:text-[var(--surface-cream)]">
        {children}
        <CookieConsentBanner />
        <AnalyticsProvider gaId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID} />
      </body>
    </html>
  );
}
