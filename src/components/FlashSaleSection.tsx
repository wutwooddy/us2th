'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { isPromotionExpired } from '@/lib/promotionUtils';
import { trackEvent } from '@/lib/analytics';
import SafeImage from '@/components/SafeImage';
import { Zap, Check, MessageCircle, Send, Timer, X, ArrowRight, ExternalLink } from 'lucide-react';

interface Promotion {
  id: number;
  title: string;
  deal_price: string;
  original_price: string | null;
  img_url: string | null;
  affiliate_url: string | null;
  end_time: string | null;
  is_active: boolean;
  shipping_time: string | null;
  description: string | null;
  sizes: string | null;
  size_chart_url: string | null;
}

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
const SIZE_CHART_BASE_URL = `${SUPABASE_URL}/storage/v1/object/public/assets/sizechart`;

const BRAND_SIZE_CHARTS: Record<string, string> = {
  nike: `${SIZE_CHART_BASE_URL}/nike.jpg`,
  jordan: `${SIZE_CHART_BASE_URL}/nike.jpg`,
  adidas: `${SIZE_CHART_BASE_URL}/adidas.jpg`,
  newbalance: `${SIZE_CHART_BASE_URL}/newbalance.jpg`,
  'new balance': `${SIZE_CHART_BASE_URL}/newbalance.jpg`,
  asics: `${SIZE_CHART_BASE_URL}/asics.jpg`,
  converse: `${SIZE_CHART_BASE_URL}/converse.jpg`,
  diadora: `${SIZE_CHART_BASE_URL}/diadora.jpg`,
  hoka: `${SIZE_CHART_BASE_URL}/hoka.jpg`,
  mizuno: `${SIZE_CHART_BASE_URL}/mizuno.jpg`,
  salomon: `${SIZE_CHART_BASE_URL}/salomon.jpg`,
  vans: `${SIZE_CHART_BASE_URL}/vans.jpg`,
  puma: `${SIZE_CHART_BASE_URL}/puma.jpg`,
  reebok: `${SIZE_CHART_BASE_URL}/reebok.jpg`,
  'on running': `${SIZE_CHART_BASE_URL}/on.jpg`,
  'on cloud': `${SIZE_CHART_BASE_URL}/on.jpg`,
  on: `${SIZE_CHART_BASE_URL}/on.jpg`,
};

const formatPriceString = (price: string) => {
  const num = price.replace(/[^0-9]/g, '');
  if (!num) return price;
  return `฿${parseInt(num).toLocaleString('th-TH')}`;
};

export default function FlashSaleSection({
  initialPromotions,
}: {
  initialPromotions?: Promotion[];
}) {
  const [promotions, setPromotions] = useState<Promotion[]>(initialPromotions || []);
  const [loading, setLoading] = useState(!initialPromotions);
  const [showModal, setShowModal] = useState(false);
  const [activeDealTitle, setActiveDealTitle] = useState('');
  const [activeDealPrice, setActiveDealPrice] = useState('');
  const [sizeChartModalUrl, setSizeChartModalUrl] = useState<string | null>(null);
  const [sizeChartBroken, setSizeChartBroken] = useState(false);

  const getSizeChartUrl = (deal: Promotion) => {
    if (deal.size_chart_url) return deal.size_chart_url;
    const titleLower = deal.title.toLowerCase();
    const brandsSorted = Object.keys(BRAND_SIZE_CHARTS).sort((a, b) => b.length - a.length);
    for (const brand of brandsSorted) {
      const escapedBrand = brand.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`\\b${escapedBrand}\\b`, 'i');
      if (regex.test(titleLower)) {
        return BRAND_SIZE_CHARTS[brand];
      }
    }
    return null;
  };
  
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function fetchPromotions() {
      try {
        const { data, error } = await supabase
          .from('promotions')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: false });

        if (error) throw error;
        if (data) {
          setPromotions(data);
        }
      } catch (err) {
        console.error('Error fetching promotions from Supabase: ', err);
      } finally {
        setLoading(false);
      }
    }

    fetchPromotions();
  }, []);

  const handleOrderDeal = (deal: Promotion) => {
    trackEvent('click_flashsale_deal', {
      deal_id: deal.id,
      deal_title: deal.title,
      deal_price: deal.deal_price,
      source: 'flashsale_section',
    });

    const text = `สวัสดีครับ สนใจสั่งซื้อสินค้าดีลโปรโมชั่นนี้ครับ:\n\n${deal.title}\nราคาพิเศษ: ${deal.deal_price}\n${deal.sizes ? `ไซส์: ${deal.sizes}\n` : ''}${deal.shipping_time ? `ระยะเวลาจัดส่ง: ${deal.shipping_time}\n` : ''}`;
    
    navigator.clipboard.writeText(text)
      .then(() => {
        setActiveDealTitle(deal.title);
        setActiveDealPrice(deal.deal_price);
        setShowModal(true);
      })
      .catch((err) => {
        console.error('Failed to copy deal text:', err);
      });
  };

  const getCountdown = (endTimeStr: string | null) => {
    if (!endTimeStr) return null;
    const end = new Date(endTimeStr).getTime();
    const diff = end - now;

    if (diff <= 0) {
      return 'หมดเขต';
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / 1000 / 60) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    const zeroPad = (num: number) => String(num).padStart(2, '0');

    if (days > 0) {
      return `${days} วัน ${zeroPad(hours)}:${zeroPad(mins)}:${zeroPad(secs)}`;
    }
    return `${zeroPad(hours)}:${zeroPad(mins)}:${zeroPad(secs)}`;
  };

  const activePromotions = useMemo(
    () => promotions.filter((deal) => !isPromotionExpired(deal.end_time, now)),
    [promotions, now]
  );

  if (loading) {
    return (
      <div className="w-full bg-[var(--surface-cream)] py-16 text-center text-sm text-[var(--ink-muted)] font-sans">
        กำลังโหลดข้อมูลดีลโปรโมชั่น...
      </div>
    );
  }

  if (activePromotions.length === 0) {
    return null;
  }

  return (
    <section id="flashsale" className="w-full bg-[var(--surface-cream)] py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8 border-b border-[var(--border-warm)] text-[var(--ink-primary)] relative overflow-x-hidden">
      <div className="max-w-[1400px] mx-auto">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[var(--border-warm)] pb-6 mb-12">
          <div>
            <div className="inline-flex items-center gap-2 mb-2">
              <span className="text-xs font-semibold text-[var(--brand-olive)] uppercase tracking-wider font-heading">
                ดีลพิเศษราคาเน็ตจบหน้าบ้าน
              </span>
            </div>
            <h2 className="text-2xl md:text-4xl font-bold tracking-tight text-[var(--ink-primary)] font-heading">
              ดีลพิเศษวันนี้
            </h2>
            <p className="text-base text-[var(--ink-muted)] mt-2 max-w-xl leading-relaxed font-sans">
              คัดสรรสินค้าราคาส่วนลดพิเศษจากต่างประเทศ ประเมินรวมค่าส่งเหมาจ่ายเบ็ดเสร็จ ของแท้ 100%
            </p>
          </div>

          <div className="mt-4 md:mt-0 flex items-center gap-2 text-sm text-[var(--brand-olive)] font-semibold font-sans bg-[var(--brand-olive-soft)] px-4 py-2 rounded-full border border-[var(--border-warm)]">
            <Zap className="w-4 h-4 text-[var(--brand-olive)]" />
            <span>ราคารวมเคลียร์ภาษีเบ็ดเสร็จ</span>
          </div>
        </div>

        {/* Promotions Grid (Only active, non-expired deals are rendered) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {activePromotions.map((deal) => {
            const countdown = getCountdown(deal.end_time);

            return (
              <div 
                key={deal.id}
                className="flex flex-col bg-[#FDFCF9] border border-[var(--border-warm)] rounded-2xl overflow-hidden shadow-2xs hover:shadow-md hover:border-[var(--brand-olive)] transition-all duration-300"
              >
                {/* Image Block */}
                <div className="aspect-[4/3] relative w-full overflow-hidden bg-[var(--surface-cream)] border-b border-[var(--border-warm)]">
                  <SafeImage
                    src={deal.img_url}
                    alt={deal.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                  
                  {/* Countdown badge */}
                  {deal.end_time && countdown && (
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono font-bold bg-[var(--surface-dark-olive)] text-[#F5F3EE] shadow-xs">
                      <Timer className="w-3.5 h-3.5 text-[#C5D1AB]" />
                      <span>{countdown}</span>
                    </div>
                  )}
                </div>

                {/* Content Block */}
                <div className="p-5 sm:p-6 flex flex-col justify-between flex-grow text-left">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-[var(--ink-primary)] leading-snug font-heading line-clamp-2 mb-2">
                      {deal.title}
                    </h3>
                    
                    {deal.description && (
                      <p className="text-sm text-[var(--ink-muted)] line-clamp-2 font-normal leading-relaxed font-sans mb-3">
                        {deal.description}
                      </p>
                    )}

                    {/* BIG PROMINENT PRICE TAG FOR 40+ LEGIBILITY */}
                    <div className="bg-[var(--surface-cream)] border border-[var(--border-warm)] p-4 rounded-xl my-4">
                      <span className="text-xs text-[var(--ink-muted)] font-medium block mb-1">
                        ราคาเหมาจ่ายจบหน้าบ้าน:
                      </span>
                      <div className="flex items-baseline gap-3">
                        <span className="text-2xl sm:text-3xl font-black text-[var(--ink-primary)] font-mono tracking-tight">
                          {formatPriceString(deal.deal_price)}
                        </span>
                        {deal.original_price && (
                          <span className="text-sm text-[var(--ink-muted)] line-through font-mono">
                            {deal.original_price}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Specs */}
                    <div className="space-y-1.5 text-sm font-sans mb-5">
                      {deal.sizes && (
                        <div className="flex justify-between">
                          <span className="text-[var(--ink-muted)]">ไซส์ที่มี:</span>
                          <span className="text-[var(--ink-primary)] font-semibold">{deal.sizes}</span>
                        </div>
                      )}
                      {deal.shipping_time && (
                        <div className="flex justify-between">
                          <span className="text-[var(--ink-muted)]">ระยะเวลานำส่ง:</span>
                          <span className="text-[var(--brand-olive)] font-medium">{deal.shipping_time}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-[var(--border-warm)]">
                    <button
                      onClick={() => handleOrderDeal(deal)}
                      className="flex-1 h-12 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all font-heading tracking-wide uppercase tactile-btn cursor-pointer bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white shadow-2xs"
                    >
                      <span>ฝากสั่งซื้อทันที</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    
                    {getSizeChartUrl(deal) && (
                      <button
                        onClick={() => {
                          setSizeChartBroken(false);
                          setSizeChartModalUrl(getSizeChartUrl(deal));
                        }}
                        className="px-4 h-12 bg-[#FDFCF9] hover:bg-[var(--brand-olive-soft)] border border-[var(--border-warm)] text-[var(--ink-primary)] rounded-xl text-sm font-semibold transition-all cursor-pointer font-heading tactile-btn"
                      >
                        ตารางไซส์
                      </button>
                    )}

                    {deal.affiliate_url && (
                      <a
                        href={deal.affiliate_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackEvent('click_flashsale_deal', {
                            deal_id: deal.id,
                            deal_title: deal.title,
                            deal_price: deal.deal_price,
                            source: 'flashsale_external_post',
                          })
                        }
                        className="px-4 h-12 bg-[#FDFCF9] hover:bg-[var(--brand-olive-soft)] border border-[var(--border-warm)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] rounded-xl text-sm flex items-center justify-center transition-all tactile-btn"
                        title="ดูโพสต์ต้นฉบับ"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

      </div>

      {/* Promotion Checkout Success Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141712]/65 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[#FDFCF9] border border-[var(--border-warm)] p-6 sm:p-8 rounded-2xl shadow-xl relative text-left text-[var(--ink-primary)] font-sans">
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-5 right-5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] p-1.5 transition-colors"
              aria-label="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold text-[var(--ink-primary)] mb-2 flex items-center gap-2 font-heading">
              <Check className="w-5 h-5 text-[var(--brand-olive)]" /> คัดลอกรายละเอียดดีลสำเร็จ
            </h3>
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed mb-4">
              ระบบได้คัดลอกรายละเอียดเรียบร้อยแล้ว กรุณาทักแชทคุยกับแอดมินเพื่อตรวจสอบและยืนยันการสั่งซื้อครับ
            </p>
            
            <div className="bg-[var(--surface-cream)] border border-[var(--border-warm)] p-4 rounded-xl text-sm text-[var(--ink-muted)] break-all mb-5 font-mono space-y-1">
              <div className="text-[var(--ink-primary)] font-bold text-base">{activeDealTitle}</div>
              <div className="text-[var(--brand-olive)] font-bold text-xl">{activeDealPrice}</div>
            </div>

            <div className="flex flex-col gap-2.5">
              <a
                href="https://lin.ee/ByS27YW"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setShowModal(false)}
                className="w-full h-12 bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-2xs font-heading tracking-wide uppercase tactile-btn"
              >
                <MessageCircle className="w-4 h-4" />
                คุยทาง LINE OA
              </a>
              <a
                href="https://m.me/us2th"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setShowModal(false)}
                className="w-full h-12 bg-[#FDFCF9] hover:bg-[var(--brand-olive-soft)] border border-[var(--border-warm)] text-[var(--ink-primary)] text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-all font-heading tracking-wide uppercase tactile-btn"
              >
                <Send className="w-4 h-4 text-[var(--ink-muted)]" />
                คุยทาง Facebook Messenger
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Sizing Chart Modal */}
      {sizeChartModalUrl && (
        <div 
          onClick={() => setSizeChartModalUrl(null)}
          className="fixed inset-0 z-50 bg-[#141712]/65 backdrop-blur-xs flex items-center justify-center p-4 md:p-8"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#FDFCF9] border border-[var(--border-warm)] rounded-2xl p-6 shadow-2xl relative"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-warm)] pb-3 mb-4">
              <span className="text-base font-bold text-[var(--ink-primary)] uppercase tracking-wider font-heading">
                ตารางเทียบขนาดมาตรฐาน (SIZE CHART)
              </span>
              <button
                onClick={() => setSizeChartModalUrl(null)}
                className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] p-1.5 transition-colors"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="w-full max-h-[75vh] overflow-auto rounded-xl bg-white border border-[var(--border-warm)]">
              {sizeChartBroken ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-[var(--ink-muted)]">
                    ไม่สามารถโหลดรูปตารางไซส์ได้ในขณะนี้
                  </p>
                  <a
                    href="https://lin.ee/ByS27YW"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 h-11 bg-[var(--brand-olive)] hover:bg-[var(--brand-olive-hover)] text-white text-sm font-bold rounded-xl transition-all font-heading"
                  >
                    <MessageCircle className="w-4 h-4" />
                    สอบถามไซส์กับแอดมินทาง LINE
                  </a>
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sizeChartModalUrl}
                  alt="Brand Size Chart"
                  fetchPriority="low"
                  onError={() => setSizeChartBroken(true)}
                  className="w-full h-auto object-contain mx-auto"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
