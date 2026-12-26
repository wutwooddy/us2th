'use client';

import React from 'react';
import { Star, ShieldCheck, Pin } from 'lucide-react';
import SafeImage from '@/components/SafeImage';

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
    customer_name: 'คุณธีรวัฒน์ S.',
    customer_role: 'สัตวแพทย์ (นักสะสมสนีกเกอร์)',
    badge_text: 'ลูกค้าสั่งซื้อจริง',
    product_name: null,
    image_url: null,
    quote:
      'ฝากหาสนีกเกอร์ eBay แอดมินตอบเร็วมาก เช็คเครดิตคนขายให้ละเอียด นำเข้าและส่งมอบเคลียร์ราคาเบ็ดเสร็จ ส่งถึงคลินิกงวดเดียวจบเลยครับ',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 2,
    customer_name: 'คุณเก็จมณี P.',
    customer_role: 'ดีไซเนอร์แฟชั่นอิสระ',
    badge_text: 'ลูกค้าสั่งซื้อจริง',
    product_name: null,
    image_url: null,
    quote:
      'พรีออร์เดอร์เสื้อผ้าสตรีทแวร์จากโตเกียวกับ US2TH ตลอดค่ะ ได้ราคาดีและเคลียร์ยอดจบทีเดียวตั้งแต่แรก ไม่มีค่าธรรมเนียมอื่นบวกเพิ่มแน่นอน',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 3,
    customer_name: 'คุณณพัต P.',
    customer_role: 'นักสะสมของเล่นระดับพรีเมียม',
    badge_text: 'ลูกค้าสั่งซื้อจริง',
    product_name: null,
    image_url: null,
    quote:
      'ฝากหา Bearbrick Karimoku ไม้แท้หลักแสน แอดมินแพ็คของและห่อกันกระแทกส่งตรงเนี๊ยบมาก ปลอดภัย ไว้ใจได้ล้านเปอร์เซ็นต์ครับ',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 4,
    customer_name: 'คุณศรัณย์ K.',
    customer_role: 'วิศวกรระบบ',
    badge_text: 'ลูกค้าสั่งซื้อจริง',
    product_name: null,
    image_url: null,
    quote:
      'สั่งของแบรนด์เนมลดราคาจากห้าง Nordstrom ไปสองรอบ บริการดีช่วยกดจองไซส์ทันเวลาโปร มีระบบแจ้งสถานะพรีที่ดี คุ้มค่าและสบายใจมากครับ',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 5,
    customer_name: 'คุณวรัญญา A.',
    customer_role: 'นักศึกษาการออกแบบดีไซน์',
    badge_text: 'ลูกค้าสั่งซื้อจริง',
    product_name: null,
    image_url: null,
    quote:
      'ฝากสั่งรองเท้ารุ่นพิเศษจากเว็บยุโรปหลายครั้ง แอดมินประเมินราคาเหมานำส่งรวดเร็ว ราคาเน็ตจบที่หน้าบ้านจริง ไม่ต้องกังวลค่าใช้จ่ายเพิ่มเติมเลยค่ะ',
    is_visible: true,
    is_pinned: false,
  },
];

export default function TestimonialsSection({
  initialReviews,
}: {
  initialReviews?: ReviewItem[];
}) {
  const liveReviews = (initialReviews || []).filter((r) => r.is_visible !== false);
  const listToRender = liveReviews.length > 0 ? liveReviews : defaultReviews;

  return (
    <section
      id="testimonials"
      className="w-full bg-[#FBFBFA] py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8 border-b border-[#E5E5E0] text-[#111111] relative overflow-x-hidden"
    >
      <div className="max-w-[1400px] mx-auto">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 mb-2">
            <span className="text-xs font-semibold text-[#059669] uppercase tracking-wider font-heading">
              เสียงตอบรับจากลูกค้าจริง
            </span>
          </div>
          <h2 className="text-2xl md:text-4xl font-bold tracking-tight text-[#111111] font-heading">
            ความพึงพอใจจากผู้ใช้บริการ
          </h2>
          <p className="text-base text-[#555555] mt-2 leading-relaxed font-sans">
            รีวิวและเสียงตอบรับจากนักสะสมและลูกค้าที่ไว้วางใจสั่งซื้อสินค้านำเข้ากับเราอย่างต่อเนื่อง
          </p>
        </div>

        {/* Testimonials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {listToRender.map((review) => {
            const initial =
              review.customer_name.replace('คุณ', '').trim().charAt(0) || 'U';
            const subtitle =
              review.customer_role ||
              review.product_name ||
              'ยืนยันการสั่งซื้อจริงกับ US2TH';
            const showProductTag =
              Boolean(review.product_name) &&
              review.product_name !== review.customer_role &&
              review.product_name !== 'ลูกค้า US2TH';

            return (
              <article
                key={review.id}
                className="bg-white border border-[#E5E5E0] hover:border-[#D4D4CE] rounded-2xl overflow-hidden flex flex-col justify-between transition-all shadow-2xs text-left font-sans min-w-0"
              >
                <div>
                  {/* Optional attached review / delivery image */}
                  {review.image_url && (
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#F4F4F0] border-b border-[#E5E5E0]">
                      <SafeImage
                        src={review.image_url}
                        alt={review.product_name || review.customer_name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="p-6 sm:p-7 pb-0">
                    {/* Stars & Verified Badge Header */}
                    <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
                      <div className="flex gap-1">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]"
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {review.is_pinned && (
                          <span className="inline-flex items-center gap-1 bg-[#111111] text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full font-heading">
                            <Pin className="w-3 h-3 text-amber-400" />
                            แนะนำ
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5 bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] text-xs font-semibold px-2.5 py-0.5 rounded-full font-sans">
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                          <span>{review.badge_text || 'ลูกค้าสั่งซื้อจริง'}</span>
                        </span>
                      </div>
                    </div>

                    {showProductTag && (
                      <p className="text-xs font-bold text-[#059669] font-heading mb-2 break-words">
                        {review.product_name}
                      </p>
                    )}

                    {/* Review Quote */}
                    {review.quote && (
                      <p className="text-[#333333] text-sm sm:text-base leading-relaxed mb-6 font-normal font-sans break-words">
                        &ldquo;{review.quote}&rdquo;
                      </p>
                    )}
                  </div>
                </div>

                {/* Customer Profile Footer */}
                <div className="px-6 sm:px-7 pb-6 sm:pb-7">
                  <div className="border-t border-[#E5E5E0] pt-4 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#111111] text-white font-bold flex items-center justify-center text-sm font-heading shrink-0">
                      {initial}
                    </div>
                    <div className="text-left overflow-hidden min-w-0">
                      <span className="block text-sm font-bold text-[#111111] font-heading truncate">
                        {review.customer_name}
                      </span>
                      <span className="block text-xs text-[#666666] font-sans truncate">
                        {subtitle}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
