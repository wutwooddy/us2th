'use client';

import React from 'react';
import { Star, ShieldCheck, Pin, CheckCircle } from 'lucide-react';
import SafeImage from '@/components/SafeImage';

export interface ReviewItem {
  id: number;
  image_url: string | null;
  customer_name: string;
  product_name: string;
  quote: string | null;
  is_visible: boolean;
  is_pinned: boolean;
  created_at?: string | null;
}

export const testimonials = [
  {
    id: 1,
    name: 'คุณธีรวัฒน์ S.',
    role: 'สัตวแพทย์ (นักสะสมสนีกเกอร์)',
    stars: 5,
    comment:
      'ฝากหาสนีกเกอร์ eBay แอดมินตอบเร็วมาก เช็คเครดิตคนขายให้ละเอียด นำเข้าและส่งมอบเคลียร์ราคาเบ็ดเสร็จ ส่งถึงคลินิกงวดเดียวจบเลยครับ',
  },
  {
    id: 2,
    name: 'คุณเก็จมณี P.',
    role: 'ดีไซเนอร์แฟชั่นอิสระ',
    stars: 5,
    comment:
      'พรีออร์เดอร์เสื้อผ้าสตรีทแวร์จากโตเกียวกับ US2TH ตลอดค่ะ ได้ราคาดีและเคลียร์ยอดจบทีเดียวตั้งแต่แรก ไม่มีค่าธรรมเนียมอื่นบวกเพิ่มแน่นอน',
  },
  {
    id: 3,
    name: 'คุณณพัต P.',
    role: 'นักสะสมของเล่นระดับพรีเมียม',
    stars: 5,
    comment:
      'ฝากหา Bearbrick Karimoku ไม้แท้หลักแสน แอดมินแพ็คของและห่อกันกระแทกส่งตรงเนี๊ยบมาก ปลอดภัย ไว้ใจได้ล้านเปอร์เซ็นต์ครับ',
  },
  {
    id: 4,
    name: 'คุณศรัณย์ K.',
    role: 'วิศวกรระบบ',
    stars: 5,
    comment:
      'สั่งของแบรนด์เนมลดราคาจากห้าง Nordstrom ไปสองรอบ บริการดีช่วยกดจองไซส์ทันเวลาโปร มีระบบแจ้งสถานะพรีที่ดี คุ้มค่าและสบายใจมากครับ',
  },
  {
    id: 5,
    name: 'คุณวรัญญา A.',
    role: 'นักศึกษาการออกแบบดีไซน์',
    stars: 5,
    comment:
      'ฝากสั่งรองเท้ารุ่นพิเศษจากเว็บยุโรปหลายครั้ง แอดมินประเมินราคาเหมานำส่งรวดเร็ว ราคาเน็ตจบที่หน้าบ้านจริง ไม่ต้องกังวลค่าใช้จ่ายเพิ่มเติมเลยค่ะ',
  },
];

export default function TestimonialsSection({
  testimonialsData,
  initialReviews,
}: {
  testimonialsData?: typeof testimonials;
  initialReviews?: ReviewItem[];
}) {
  const liveReviews = (initialReviews || []).filter((r) => r.is_visible !== false);

  // Render live reviews & deliveries from landing.reviews when available
  if (liveReviews.length > 0) {
    return (
      <section
        id="showcase"
        className="w-full bg-[#FBFBFA] py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8 border-b border-[#E5E5E0] text-[#111111] relative overflow-x-hidden"
      >
        <div id="testimonials" className="max-w-[1400px] mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#E5E5E0] pb-6 mb-10 gap-4">
            <div className="text-left">
              <span className="block text-[11px] font-mono font-semibold text-[#059669] uppercase tracking-[0.18em] mb-1.5">
                VERIFIED REVIEWS &amp; DELIVERIES
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#111111] font-heading">
                รีวิว &amp; ส่งมอบจริง
              </h2>
              <p className="text-sm sm:text-base text-[#555555] mt-1.5 max-w-xl leading-relaxed font-sans">
                ภาพส่งมอบสินค้าจริงและเสียงตอบรับจากลูกค้าที่สั่งซื้อของแท้กับ US2TH
              </p>
            </div>
            <div className="text-sm font-semibold text-[#059669] font-sans inline-flex items-center gap-2 bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-2 rounded-full self-start md:self-auto">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>ส่งมอบจริงแล้วกว่า 1,240+ รายการ</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {liveReviews.map((review) => {
              const initial = review.customer_name.replace('คุณ', '').trim().charAt(0) || 'U';
              return (
                <article
                  key={review.id}
                  className="bg-white border border-[#E5E5E0] hover:border-[#D4D4CE] rounded-2xl overflow-hidden flex flex-col justify-between transition-all shadow-2xs text-left font-sans min-w-0"
                >
                  <div>
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F4F4F0] border-b border-[#E5E5E0]">
                      <SafeImage
                        src={review.image_url}
                        alt={review.product_name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        {review.is_pinned && (
                          <span className="inline-flex items-center gap-1 bg-[#111111] text-white text-[10px] font-bold px-2.5 py-1 rounded-md font-heading">
                            <Pin className="w-3 h-3 text-amber-400" />
                            รีวิวแนะนำ
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 bg-white/95 text-[#059669] border border-[#A7F3D0] text-[10px] font-bold px-2.5 py-1 rounded-md font-heading">
                          <ShieldCheck className="w-3 h-3" />
                          ส่งมอบจริง
                        </span>
                      </div>
                    </div>

                    <div className="p-5 sm:p-6 space-y-3">
                      <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]"
                          />
                        ))}
                      </div>

                      <h3 className="text-base font-bold text-[#111111] font-heading leading-snug break-words">
                        {review.product_name}
                      </h3>

                      {review.quote && (
                        <p className="text-[#333333] text-sm sm:text-[15px] leading-relaxed font-normal break-words">
                          &ldquo;{review.quote}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-5 sm:px-6 pb-5">
                    <div className="border-t border-[#E5E5E0] pt-4 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#111111] text-white font-bold flex items-center justify-center text-sm font-heading shrink-0">
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <span className="block text-sm font-bold text-[#111111] font-heading truncate">
                          {review.customer_name}
                        </span>
                        <span className="block text-xs text-[#059669] font-medium">
                          ยืนยันการรับสินค้าแล้ว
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

  // Fallback to default hardcoded testimonials when landing.reviews has no rows yet
  const listToRender = testimonialsData || testimonials;
  return (
    <section
      id="testimonials"
      className="w-full bg-[#FBFBFA] py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8 border-b border-[#E5E5E0] text-[#111111] relative overflow-x-hidden"
    >
      <div className="max-w-[1400px] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 mb-2">
            <span className="text-xs font-semibold text-[#059669] uppercase tracking-wider font-heading">
              เสียงตอบรับจากลูกค้าจริง
            </span>
          </div>
          <h2 className="text-2xl md:text-4xl font-bold tracking-tight text-[#111111] font-heading">
            รีวิว &amp; ความพึงพอใจจากผู้ใช้บริการ
          </h2>
          <p className="text-base text-[#555555] mt-2 leading-relaxed font-sans">
            รีวิวและเสียงตอบรับจากนักสะสมและลูกค้าที่ไว้วางใจสั่งซื้อสินค้านำเข้ากับเราอย่างต่อเนื่อง
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {listToRender.map((t) => {
            const initial = t.name.replace('คุณ', '').trim().charAt(0);

            return (
              <div
                key={t.id}
                className="bg-white border border-[#E5E5E0] hover:border-[#D4D4CE] p-6 sm:p-7 rounded-2xl flex flex-col justify-between transition-all shadow-2xs text-left font-sans min-w-0"
              >
                <div>
                  <div className="flex justify-between items-center mb-4 gap-2">
                    <div className="flex gap-1">
                      {[...Array(t.stars)].map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1.5 bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] text-xs font-semibold px-2.5 py-0.5 rounded-full font-sans">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      ลูกค้าสั่งซื้อจริง
                    </span>
                  </div>

                  <p className="text-[#333333] text-sm sm:text-base leading-relaxed mb-6 font-normal font-sans break-words">
                    &ldquo;{t.comment}&rdquo;
                  </p>
                </div>

                <div className="border-t border-[#E5E5E0] pt-4 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#111111] text-white font-bold flex items-center justify-center text-sm font-heading shrink-0">
                    {initial}
                  </div>
                  <div className="text-left overflow-hidden">
                    <span className="block text-sm font-bold text-[#111111] font-heading truncate">
                      {t.name}
                    </span>
                    <span className="block text-xs text-[#666666] font-sans truncate">
                      {t.role}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
