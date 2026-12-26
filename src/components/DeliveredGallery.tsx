'use client';

import React from 'react';
import { MapPin, CheckCircle, Pin } from 'lucide-react';
import SafeImage from '@/components/SafeImage';

export interface DeliveryItem {
  id: number;
  title: string;
  country: string;
  category: string;
  price: string;
  image_url: string | null;
  is_visible?: boolean;
  is_pinned?: boolean;
  created_at?: string | null;
}

export const defaultDeliveredItems: DeliveryItem[] = [
  {
    id: 1,
    title: 'Air Jordan 1 Retro Travis Scott',
    category: 'รองเท้าสนีกเกอร์',
    country: 'USA 🇺🇸',
    price: '34,500 THB',
    image_url:
      'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&q=80&w=400',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 2,
    title: 'Supreme Box Logo Sweatshirt',
    category: 'เสื้อผ้าสตรีทแวร์',
    country: 'USA 🇺🇸',
    price: '28,900 THB',
    image_url:
      'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&q=80&w=400',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 3,
    title: 'Bearbrick Karimoku 400%',
    category: 'ของสะสมหายาก',
    country: 'Hong Kong 🇭🇰',
    price: '112,000 THB',
    image_url:
      'https://images.unsplash.com/photo-1559563458-527698bf5295?auto=format&fit=crop&q=80&w=400',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 4,
    title: 'Nike SB Dunk Low Travis Scott',
    category: 'รองเท้าสนีกเกอร์',
    country: 'UK 🇬🇧',
    price: '46,000 THB',
    image_url:
      'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&q=80&w=400',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 5,
    title: 'Yeezy Boost 350 V2 Zebra',
    category: 'รองเท้าสนีกเกอร์',
    country: 'South Korea 🇰🇷',
    price: '12,900 THB',
    image_url:
      'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&q=80&w=400',
    is_visible: true,
    is_pinned: false,
  },
  {
    id: 6,
    title: 'Nike Zoom Vaporfly 3',
    category: 'รองเท้าสนีกเกอร์',
    country: 'Singapore 🇸🇬',
    price: '9,800 THB',
    image_url:
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=400',
    is_visible: true,
    is_pinned: false,
  },
];

export default function DeliveredGallery({
  initialDeliveries,
}: {
  initialDeliveries?: DeliveryItem[];
}) {
  const liveDeliveries = (initialDeliveries || []).filter(
    (item) => item.is_visible !== false
  );
  const itemsToRender =
    liveDeliveries.length > 0 ? liveDeliveries : defaultDeliveredItems;

  return (
    <section
      id="showcase"
      className="w-full bg-[#FBFBFA] py-16 sm:py-20 px-4 sm:px-6 lg:px-8 border-b border-[#E5E5E0] text-[#111111] relative overflow-x-hidden"
    >
      <div className="max-w-[1400px] mx-auto">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#E5E5E0] pb-6 mb-10 gap-3">
          <div className="text-left">
            <div className="inline-flex items-center gap-2 mb-2">
              <span className="text-xs font-semibold text-[#059669] uppercase tracking-wider font-heading">
                ประวัติการส่งมอบจริง
              </span>
            </div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#111111] font-heading">
              ผลงานจัดส่งล่าสุด
            </h2>
          </div>

          <div className="text-sm font-medium text-[#555555] font-sans flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-[#059669] shrink-0" />
            <span>จัดส่งสำเร็จแล้วกว่า 1,240 รายการทั่วไทย</span>
          </div>
        </div>

        {/* Gallery Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
          {itemsToRender.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#E5E5E0] hover:border-[#D4D4CE] rounded-2xl overflow-hidden shadow-2xs hover:shadow-xs flex flex-col justify-between transition-all group text-left min-w-0"
            >
              {/* Thumbnail image */}
              <div className="aspect-square relative overflow-hidden bg-[#F4F4F0]">
                <SafeImage
                  src={item.image_url}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />

                {item.is_pinned && (
                  <div className="absolute top-2 left-2 bg-[#111111]/90 text-white text-[10px] font-bold px-2 py-0.5 rounded inline-flex items-center gap-1 font-heading">
                    <Pin className="w-2.5 h-2.5 text-amber-400" />
                    <span>เด่น</span>
                  </div>
                )}

                {/* Origin tag */}
                <div className="absolute bottom-2 left-2 bg-white/90 backdrop-blur-xs text-[#111111] text-[11px] font-medium px-2 py-0.5 rounded flex items-center gap-1 border border-[#D4D4CE] max-w-[calc(100%-1rem)]">
                  <MapPin className="w-3 h-3 text-[#059669] shrink-0" />
                  <span className="truncate">{item.country}</span>
                </div>
              </div>

              {/* Text info with clear large price tag */}
              <div className="p-3.5 flex flex-col justify-between flex-grow min-w-0">
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold text-[#059669] uppercase tracking-wider block mb-1 truncate">
                    {item.category}
                  </span>
                  <h3
                    className="text-xs sm:text-sm font-bold text-[#111111] line-clamp-2 leading-snug font-sans mb-2 break-words"
                    title={item.title}
                  >
                    {item.title}
                  </h3>
                </div>

                <div className="pt-2 border-t border-[#E5E5E0]">
                  <span className="text-[11px] text-[#777777] block">ราคาเหมาจบ:</span>
                  <span className="text-sm font-extrabold text-[#111111] font-mono break-words">
                    {item.price}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
