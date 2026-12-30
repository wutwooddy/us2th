import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, MessageCircle, ShieldCheck } from 'lucide-react';
import SafetyBanner from '@/components/SafetyBanner';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import StickyMobileBottomBar from '@/components/StickyMobileBottomBar';
import CookieSettingsTrigger from '@/components/CookieSettingsTrigger';

export const metadata: Metadata = {
  title: 'นโยบายความเป็นส่วนตัว | US2TH',
  description:
    'นโยบายความเป็นส่วนตัวและการคุ้มครองข้อมูลส่วนบุคคล (PDPA) ของเว็บไซต์ US2TH สำหรับข้อมูลสมัครรับข่าวสาร ฟอร์มฝากหาของ และการใช้คุกกี้',
  alternates: {
    canonical: 'https://www.us2th.com/privacy',
  },
  openGraph: {
    title: 'นโยบายความเป็นส่วนตัว | US2TH',
    description:
      'นโยบายความเป็นส่วนตัวและการคุ้มครองข้อมูลส่วนบุคคล (PDPA) ของเว็บไซต์ US2TH',
    url: 'https://www.us2th.com/privacy',
    siteName: 'US2TH',
    locale: 'th_TH',
    type: 'website',
  },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="flex flex-col min-h-screen bg-[var(--surface-cream)] text-[var(--ink-primary)] font-sans antialiased overflow-x-hidden selection:bg-[var(--brand-olive)] selection:text-white">
      <SafetyBanner />
      <Header />

      <main className="flex-grow max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-24 lg:pb-16 text-left">
        <div className="mb-6">
          <Link
            href="/"
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors font-heading"
          >
            <ArrowLeft className="w-4 h-4 text-[var(--brand-olive)]" />
            <span>กลับหน้าหลัก</span>
          </Link>
        </div>

        <article className="bg-[#FAF9F6] p-6 sm:p-10 lg:p-12 rounded-sm space-y-8 text-base sm:text-[17px] leading-[1.8] text-[#353930]">
          {/* Masthead */}
          <header className="space-y-3 border-b border-[var(--border-warm)] pb-6">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-[0.16em] text-[#1A3A2B]">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>PRIVACY POLICY • PDPA</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#111111] font-heading leading-[1.35]">
              นโยบายความเป็นส่วนตัว
            </h1>
            <p className="text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed">
              US2TH ให้ความสำคัญกับความเป็นส่วนตัวและการคุ้มครองข้อมูลส่วนบุคคลของคุณ ตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA) เพื่อให้คุณมั่นใจในการใช้งานเว็บไซต์และการรับบริการจากเรา
            </p>
          </header>

          {/* Section 1 */}
          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-[#111111] font-heading leading-[1.45]">
              1. ข้อมูลส่วนบุคคลที่เราเก็บรวบรวม
            </h2>
            <p>
              เราเก็บรวบรวมข้อมูลส่วนบุคคลเท่าที่จำเป็นต่อการให้บริการและการสื่อสารกับคุณเท่านั้น ได้แก่:
            </p>
            <ul className="list-disc pl-5 space-y-2.5">
              <li>
                <strong className="font-bold text-[#111111]">ข้อมูลการสมัครรับข่าวสาร (Newsletter):</strong>{' '}
                ที่อยู่อีเมลที่คุณกรอกเพื่อรับสรุปข่าวสนีกเกอร์ สตรีทแวร์ และดีลพิเศษประจำสัปดาห์ (US2TH Weekly Digest)
              </li>
              <li>
                <strong className="font-bold text-[#111111]">ข้อมูลจากฟอร์มฝากหาของ / เช็คราคา:</strong>{' '}
                รายละเอียดสินค้า ลิงก์สินค้า ไซส์ และช่องทางติดต่อที่คุณส่งเข้ามาเพื่อให้ทีมงานช่วยตรวจสอบราคาและจัดหาสินค้า
              </li>
              <li>
                <strong className="font-bold text-[#111111]">คุกกี้และข้อมูลการใช้งานพื้นฐาน:</strong>{' '}
                คุกกี้ที่จำเป็นต่อการทำงานของเว็บไซต์ และคุกกี้เพื่อการวิเคราะห์การเข้าชมเว็บไซต์ (ทำงานเฉพาะเมื่อคุณกดอนุญาต)
              </li>
            </ul>
          </section>

          {/* Section 2 */}
          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-[#111111] font-heading leading-[1.45]">
              2. วัตถุประสงค์ในการใช้ข้อมูล
            </h2>
            <p>เราใช้ข้อมูลของคุณเพื่อวัตถุประสงค์ดังต่อไปนี้:</p>
            <ul className="list-disc pl-5 space-y-2.5">
              <li>จัดส่งอีเมลสรุปข่าวสนีกเกอร์และดีลสินค้าตามที่คุณสมัครรับข่าวสารไว้</li>
              <li>ตอบกลับคำถาม ประเมินราคาเหมาจ่าย และให้คำแนะนำเกี่ยวกับการฝากสั่งซื้อสินค้านำเข้า</li>
              <li>วิเคราะห์ภาพรวมการเข้าชมเพื่อพัฒนาเนื้อหา ความเร็ว และประสบการณ์การใช้งานเว็บไซต์ให้ดียิ่งขึ้น</li>
              <li>รักษาความปลอดภัยของระบบและป้องกันการใช้งานที่ไม่เหมาะสม</li>
            </ul>
            <p className="text-sm sm:text-base text-[var(--ink-muted)]">
              US2TH ไม่มีนโยบายขาย แลกเปลี่ยน หรือเปิดเผยข้อมูลส่วนบุคคลของคุณแก่บุคคลภายนอกเพื่อวัตถุประสงค์ทางการตลาดโดยไม่ได้รับความยินยอมจากคุณ
            </p>
          </section>

          {/* Section 3 */}
          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-[#111111] font-heading leading-[1.45]">
              3. การใช้คุกกี้ (Cookies) และการตั้งค่าความยินยอม
            </h2>
            <p>
              เว็บไซต์ของเราใช้คุกกี้ 2 ประเภท ได้แก่{' '}
              <strong className="font-bold text-[#111111]">คุกกี้ที่จำเป็น (Necessary Cookies)</strong>{' '}
              เพื่อให้หน้าเว็บทำงานได้อย่างถูกต้องและจดจำค่าการตั้งค่าความเป็นส่วนตัวของคุณ และ{' '}
              <strong className="font-bold text-[#111111]">คุกกี้เพื่อการวิเคราะห์ (Analytics Cookies)</strong>{' '}
              เพื่อดูสถิติการอ่านบทความในภาพรวมโดยไม่ระบุตัวตน
            </p>
            <div className="pt-1">
              <CookieSettingsTrigger
                label="เปิดหน้าต่างตั้งค่าคุกกี้ของฉัน"
                className="min-h-[42px] px-4 py-2 rounded-sm bg-[#FFFFFF] hover:bg-[#EEF2F0] border border-[#E5E2DA] hover:border-[#1A3A2B] text-[#1A3A2B] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer font-heading"
              />
            </div>
          </section>

          {/* Section 4 */}
          <section className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-[#111111] font-heading leading-[1.45]">
              4. สิทธิของคุณตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA)
            </h2>
            <p>ในฐานะเจ้าของข้อมูลส่วนบุคคล คุณมีสิทธิในการจัดการข้อมูลของคุณได้ตลอดเวลา ได้แก่:</p>
            <ul className="list-disc pl-5 space-y-2.5">
              <li>
                <strong className="font-bold text-[#111111]">สิทธิในการเข้าถึงข้อมูล:</strong>{' '}
                ขอตรวจสอบหรือขอรับสำเนาข้อมูลส่วนบุคคลที่เราจัดเก็บไว้
              </li>
              <li>
                <strong className="font-bold text-[#111111]">สิทธิในการแก้ไขข้อมูล:</strong>{' '}
                ขอแก้ไขข้อมูลส่วนบุคคลของคุณให้ถูกต้องและเป็นปัจจุบัน
              </li>
              <li>
                <strong className="font-bold text-[#111111]">สิทธิในการลบหรือทำลายข้อมูล:</strong>{' '}
                ขอให้ลบหรือระงับการใช้ข้อมูลส่วนบุคคลของคุณเมื่อหมดความจำเป็น
              </li>
              <li>
                <strong className="font-bold text-[#111111]">สิทธิในการยกเลิกการรับข่าวสารและถอนความยินยอม:</strong>{' '}
                คุณสามารถกดยกเลิกการรับอีเมลข่าวสารได้ทันทีผ่านลิงก์{' '}
                <strong className="font-bold text-[#111111]">&ldquo;ยกเลิกการรับข่าวสาร&rdquo;</strong>{' '}
                ที่แนบไว้ท้ายอีเมลทุกฉบับ หรือดำเนินการผ่านหน้า{' '}
                <Link
                  href="/unsubscribe"
                  className="font-semibold text-[#1A3A2B] hover:text-[#111111] underline underline-offset-2"
                >
                  ยกเลิกการรับข่าวสาร
                </Link>{' '}
                ได้ตลอดเวลาโดยไม่ต้องเข้าสู่ระบบ
              </li>
            </ul>
          </section>

          {/* Section 5 */}
          <section className="space-y-4 pt-4 border-t border-[var(--border-warm)]">
            <h2 className="text-xl sm:text-2xl font-bold text-[#111111] font-heading leading-[1.45]">
              5. ช่องทางการติดต่อสอบถามและใช้สิทธิ
            </h2>
            <p>
              หากคุณมีคำถามเกี่ยวกับนโยบายความเป็นส่วนตัวฉบับนี้ หรือต้องการขอใช้สิทธิเกี่ยวกับข้อมูลส่วนบุคคล สามารถติดต่อทีมงาน US2TH ได้โดยตรงผ่านช่องทางด้านล่าง:
            </p>

            <div className="rounded-sm bg-[#FFFFFF] border border-[#E5E2DA] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="block text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1A3A2B]">
                  US2TH PRIVACY CONTACT
                </span>
                <p className="text-base font-bold text-[#111111] font-heading">
                  LINE Official Account: <span className="font-mono">@hij2541a</span>
                </p>
                <p className="text-xs sm:text-sm text-[var(--ink-muted)]">
                  ทีมงานพร้อมดูแลและดำเนินการตามคำขอของคุณอย่างรวดเร็ว
                </p>
              </div>

              <a
                href="https://lin.ee/ByS27YW"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-5 rounded-sm bg-[#1A3A2B] hover:bg-[#132B20] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors font-heading shrink-0 tactile-btn"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>ติดต่อ LINE OA</span>
              </a>
            </div>
          </section>
        </article>
      </main>

      <Footer />
      <StickyMobileBottomBar />
    </div>
  );
}
