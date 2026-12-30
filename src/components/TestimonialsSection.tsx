'use client';

import React from 'react';
import { Star } from 'lucide-react';

export interface ReviewItem {
  id: number;
  image_url: string | null;
  customer_name: string;
  customer_role?: string | null;
  badge_text?: string | null;
  product_name?: string | null;
  quote: string | null;
  is_visible: boolean;
  is_pinned: boolean;
  created_at?: string | null;
}

export const defaultReviews: ReviewItem[] = [
  {
    id: 1,
    customer_name: 'คุณเอ',
    customer_role: null,
    badge_text: null,
    product_name: null,
    image_url: null,
    quote: 'กดทันช่วงลดราคาพอดี แอดมินตอบไว คิดราคาเคลียร์ดีครับ',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 2,
    customer_name: 'คุณมิ้น',
    customer_role: null,
    badge_text: null,
    product_name: null,
    image_url: null,
    quote: 'สั่งรอบสองแล้ว ของแท้ กล่องไม่บุบ รอของตามรอบที่แจ้งเลยค่ะ',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 3,
    customer_name: 'คุณบีม',
    customer_role: null,
    badge_text: null,
    product_name: null,
    image_url: null,
    quote: 'ฝากเช็กของจาก eBay ให้ละเอียดดี ไม่ต้องมานั่งลุ้นเอง รอรับหน้าบ้านอย่างเดียว',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 4,
    customer_name: 'คุณนัท',
    customer_role: null,
    badge_text: null,
    product_name: null,
    image_url: null,
    quote: 'ได้ไซส์ที่หาอยู่พอดี ราคาโอเค ไม่มีบวกเพิ่มทีหลังครับ',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 5,
    customer_name: 'คุณต้น',
    customer_role: null,
    badge_text: null,
    product_name: null,
    image_url: null,
    quote: 'แพ็กมาแน่นหนาดีครับ รอบหน้าถ้ามีคู่ที่เล็งไว้จะทักไปฝากกดอีก',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 6,
    customer_name: 'คุณแพรว',
    customer_role: null,
    badge_text: null,
    product_name: null,
    image_url: null,
    quote: 'ส่งลิงก์ไปให้ช่วยคิดราคา ตอบเร็วเข้าใจง่าย รอบส่งตรงเวลาค่ะ',
    is_visible: true,
    is_pinned: false,
  },
];

const NOTE_PALETTES = [
  {
    card: 'bg-[#FFFDF5] border-[#EAE3C8]',
    tape: 'bg-[#F3E8C8]/75 border-[#E2D4AA]/60 -rotate-2',
    tilt: 'sm:rotate-[-1deg]',
  },
  {
    card: 'bg-[#F8FAFC] border-[#E2E8F0]',
    tape: 'bg-[#E2E8F0]/75 border-[#CBD5E1]/60 rotate-2',
    tilt: 'sm:rotate-[1deg]',
  },
  {
    card: 'bg-[#FFF7ED] border-[#F2DFC8]',
    tape: 'bg-[#FDE6CE]/75 border-[#ECCBAE]/60 -rotate-1',
    tilt: 'sm:rotate-[-0.8deg]',
  },
  {
    card: 'bg-[#F7FBF8] border-[#DFECE3]',
    tape: 'bg-[#DCEEE2]/75 border-[#C4DFCD]/60 rotate-1',
    tilt: 'sm:rotate-[0.8deg]',
  },
];

export default function TestimonialsSection({
  initialReviews,
}: {
  initialReviews?: ReviewItem[];
}) {
  const liveReviews = (initialReviews || []).filter(
    (r) => r.is_visible !== false && Boolean(r.quote?.trim())
  );
  const listToRender = liveReviews.length > 0 ? liveReviews : defaultReviews;
  const useFourColumns = listToRender.length === 4 || listToRender.length >= 8;

  return (
    <section
      id="testimonials"
      className="w-full bg-[var(--surface-cream)] py-12 sm:py-16 px-4 sm:px-6 lg:px-8 border-b border-[var(--border-warm)] text-[var(--ink-primary)] relative overflow-x-hidden"
    >
      <div className="max-w-[1400px] mx-auto">
        {/* Casual, Minimal Header */}
        <div className="flex items-baseline justify-between border-b border-[var(--border-warm)] pb-3.5 mb-7 sm:mb-8 gap-3 text-left">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-[var(--ink-primary)] font-heading">
              REVIEWS
            </h2>
            <span className="text-xs sm:text-sm font-medium text-[var(--ink-muted)] font-sans">
              รีวิวจากลูกค้า
            </span>
          </div>
          <span className="text-[11px] font-mono font-semibold text-[var(--ink-muted)] uppercase tracking-wider">
            {listToRender.length} NOTES
          </span>
        </div>

        {/* Sticky Note / Notepad Grid (Mobile: horizontal snap carousel | Desktop: 3–4 compact columns) */}
        <div
          className={`flex overflow-x-auto snap-x snap-mandatory gap-3.5 pt-3 pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-1 sm:pt-2 sm:grid sm:grid-cols-2 ${
            useFourColumns ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          } sm:gap-5`}
        >
          {listToRender.map((review, idx) => {
            const palette = NOTE_PALETTES[idx % NOTE_PALETTES.length];
            const displayName = review.customer_name.trim().replace(/^—\s*/, '');

            return (
              <article
                key={review.id}
                className={`relative snap-start shrink-0 w-[74vw] max-w-[265px] sm:w-auto sm:max-w-none rounded-xl border p-5 pt-6 flex flex-col justify-between gap-4 text-left shadow-[0_3px_10px_rgba(17,17,17,0.05)] hover:shadow-[0_8px_22px_rgba(17,17,17,0.09)] transition-all duration-300 hover:rotate-0 hover:-translate-y-1 min-w-0 ${palette.card} ${palette.tilt}`}
              >
                {/* Translucent Washi Tape Strip */}
                <span
                  aria-hidden="true"
                  className={`absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 rounded-[2px] border backdrop-blur-[1px] pointer-events-none ${palette.tape}`}
                />

                <div className="space-y-2.5 min-w-0">
                  {/* Small 5 Stars */}
                  <div className="flex items-center gap-0.5" aria-label="คะแนน 5 จาก 5 ดาว">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]"
                      />
                    ))}
                  </div>

                  {/* Short Authentic Review Quote */}
                  <p className="text-[13px] sm:text-sm text-[#262626] leading-[1.65] font-sans break-words">
                    &ldquo;{review.quote?.trim()}&rdquo;
                  </p>
                </div>

                {/* Short Customer Signature */}
                <div className="pt-2 border-t border-black/[0.06] flex items-center justify-end">
                  <span className="text-xs font-bold text-[#444444] font-heading">
                    — {displayName}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
