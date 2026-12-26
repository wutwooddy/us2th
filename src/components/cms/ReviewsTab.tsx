'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Save,
  X,
  Pencil,
  Trash2,
  Pin,
  Eye,
  EyeOff,
  Search,
  Star,
  AlertCircle,
  CheckCircle,
  RefreshCw,
  PackageCheck,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type { ReviewRecord } from '@/app/api/cms/reviews/route';
import type { DeliveryRecord } from '@/app/api/cms/deliveries/route';
import ImageUploader from '@/components/cms/ImageUploader';
import SafeImage from '@/components/SafeImage';

interface ReviewsTabProps {
  reviews: ReviewRecord[];
  loadingReviews: boolean;
  reviewsTableMissing: boolean;
  deliveries: DeliveryRecord[];
  loadingDeliveries: boolean;
  deliveriesTableMissing: boolean;
  adminPassword: string;
  onRefreshReviews: () => void;
  onRefreshDeliveries: () => void;
  onToast: (message: string) => void;
}

const DELIVERY_CATEGORIES = [
  'รองเท้าสนีกเกอร์',
  'เสื้อผ้าสตรีทแวร์',
  'ของสะสมหายาก',
  'สินค้าทั่วไป',
];

const COUNTRY_PRESETS = [
  'USA 🇺🇸',
  'Japan 🇯🇵',
  'UK 🇬🇧',
  'Hong Kong 🇭🇰',
  'South Korea 🇰🇷',
  'Singapore 🇸🇬',
  'Europe 🇪🇺',
];

const BADGE_PRESETS = [
  'ลูกค้าสั่งซื้อจริง',
  'ลูกค้ารีวิวจริง',
  'ส่งมอบสำเร็จ',
  'ลูกค้าประจำ US2TH',
];

export default function ReviewsTab({
  reviews,
  loadingReviews,
  reviewsTableMissing,
  deliveries,
  loadingDeliveries,
  deliveriesTableMissing,
  adminPassword,
  onRefreshReviews,
  onRefreshDeliveries,
  onToast,
}: ReviewsTabProps) {
  const [subTab, setSubTab] = useState<'reviews' | 'deliveries'>('reviews');

  // =======================================================
  // SUB-TAB 1: REVIEWS STATE (landing.reviews)
  // =======================================================
  const reviewFormRef = useRef<HTMLFormElement>(null);
  const [editingReviewId, setEditingReviewId] = useState<number | null>(null);
  const [revImageUrl, setRevImageUrl] = useState('');
  const [revCustomerName, setRevCustomerName] = useState('');
  const [revCustomerRole, setRevCustomerRole] = useState('');
  const [revBadgeText, setRevBadgeText] = useState('ลูกค้าสั่งซื้อจริง');
  const [revProductName, setRevProductName] = useState('');
  const [revQuote, setRevQuote] = useState('');
  const [revIsVisible, setRevIsVisible] = useState(true);
  const [revIsPinned, setRevIsPinned] = useState(false);
  const [revSaving, setRevSaving] = useState(false);
  const [revSuccessMsg, setRevSuccessMsg] = useState('');
  const [revColumnNotice, setRevColumnNotice] = useState('');
  const [revBusyId, setRevBusyId] = useState<number | null>(null);
  const [revSearch, setRevSearch] = useState('');
  const [revFilter, setRevFilter] = useState<'all' | 'visible' | 'hidden' | 'pinned'>('all');

  // =======================================================
  // SUB-TAB 2: DELIVERIES STATE (landing.deliveries)
  // =======================================================
  const deliveryFormRef = useRef<HTMLFormElement>(null);
  const [editingDeliveryId, setEditingDeliveryId] = useState<number | null>(null);
  const [delTitle, setDelTitle] = useState('');
  const [delCountry, setDelCountry] = useState('USA 🇺🇸');
  const [delCategory, setDelCategory] = useState('รองเท้าสนีกเกอร์');
  const [delPrice, setDelPrice] = useState('');
  const [delImageUrl, setDelImageUrl] = useState('');
  const [delIsVisible, setDelIsVisible] = useState(true);
  const [delIsPinned, setDelIsPinned] = useState(false);
  const [delSaving, setDelSaving] = useState(false);
  const [delSuccessMsg, setDelSuccessMsg] = useState('');
  const [delBusyId, setDelBusyId] = useState<number | null>(null);
  const [delSearch, setDelSearch] = useState('');
  const [delFilter, setDelFilter] = useState<'all' | 'visible' | 'hidden' | 'pinned'>('all');

  // --- Computed counts & filters: Reviews ---
  const revCounts = useMemo(() => {
    let visible = 0;
    let hidden = 0;
    let pinned = 0;
    for (const r of reviews) {
      if (r.is_visible) visible += 1;
      else hidden += 1;
      if (r.is_pinned) pinned += 1;
    }
    return { all: reviews.length, visible, hidden, pinned };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const q = revSearch.trim().toLowerCase();
    return reviews.filter((r) => {
      if (revFilter === 'visible' && !r.is_visible) return false;
      if (revFilter === 'hidden' && r.is_visible) return false;
      if (revFilter === 'pinned' && !r.is_pinned) return false;
      if (!q) return true;
      return (
        r.customer_name.toLowerCase().includes(q) ||
        (r.customer_role || '').toLowerCase().includes(q) ||
        (r.product_name || '').toLowerCase().includes(q) ||
        (r.quote || '').toLowerCase().includes(q)
      );
    });
  }, [reviews, revSearch, revFilter]);

  // --- Computed counts & filters: Deliveries ---
  const delCounts = useMemo(() => {
    let visible = 0;
    let hidden = 0;
    let pinned = 0;
    for (const d of deliveries) {
      if (d.is_visible) visible += 1;
      else hidden += 1;
      if (d.is_pinned) pinned += 1;
    }
    return { all: deliveries.length, visible, hidden, pinned };
  }, [deliveries]);

  const filteredDeliveries = useMemo(() => {
    const q = delSearch.trim().toLowerCase();
    return deliveries.filter((d) => {
      if (delFilter === 'visible' && !d.is_visible) return false;
      if (delFilter === 'hidden' && d.is_visible) return false;
      if (delFilter === 'pinned' && !d.is_pinned) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.country.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.price.toLowerCase().includes(q)
      );
    });
  }, [deliveries, delSearch, delFilter]);

  // --- Review handlers ---
  const resetReviewForm = () => {
    setEditingReviewId(null);
    setRevImageUrl('');
    setRevCustomerName('');
    setRevCustomerRole('');
    setRevBadgeText('ลูกค้าสั่งซื้อจริง');
    setRevProductName('');
    setRevQuote('');
    setRevIsVisible(true);
    setRevIsPinned(false);
  };

  const handleStartEditReview = (review: ReviewRecord) => {
    setRevSuccessMsg('');
    setRevColumnNotice('');
    setEditingReviewId(review.id);
    setRevImageUrl(review.image_url || '');
    setRevCustomerName(review.customer_name || '');
    setRevCustomerRole(review.customer_role || '');
    setRevBadgeText(review.badge_text || 'ลูกค้าสั่งซื้อจริง');
    setRevProductName(review.product_name || '');
    setRevQuote(review.quote || '');
    setRevIsVisible(review.is_visible !== false);
    setRevIsPinned(Boolean(review.is_pinned));
    setTimeout(() => {
      reviewFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevSaving(true);
    setRevSuccessMsg('');
    setRevColumnNotice('');
    try {
      const method = editingReviewId !== null ? 'PATCH' : 'POST';
      const payload = {
        ...(editingReviewId !== null ? { id: editingReviewId } : {}),
        image_url: revImageUrl.trim() || null,
        customer_name: revCustomerName.trim(),
        customer_role: revCustomerRole.trim() || null,
        badge_text: revBadgeText.trim() || 'ลูกค้าสั่งซื้อจริง',
        product_name: revProductName.trim() || null,
        quote: revQuote.trim() || null,
        is_visible: revIsVisible,
        is_pinned: revIsPinned,
      };

      const res = await fetch('/api/cms/reviews', {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ไม่สามารถบันทึกรีวิวได้');
      }

      if (data.columnNotice) {
        setRevColumnNotice(data.columnNotice);
      }

      const msg =
        editingReviewId !== null
          ? 'อัปเดตเสียงตอบรับจากลูกค้าและรีเฟรชหน้าแรกแล้ว!'
          : 'เพิ่มเสียงตอบรับจากลูกค้าสำเร็จแล้ว!';
      setRevSuccessMsg(msg);
      onToast(msg);
      resetReviewForm();
      onRefreshReviews();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกรีวิว');
    } finally {
      setRevSaving(false);
    }
  };

  const handleQuickPatchReview = async (
    review: ReviewRecord,
    patch: Partial<Pick<ReviewRecord, 'is_visible' | 'is_pinned'>>,
    toastText: string
  ) => {
    setRevBusyId(review.id);
    try {
      const res = await fetch('/api/cms/reviews', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify({ id: review.id, ...patch }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'อัปเดตไม่สำเร็จ');
      onToast(toastText);
      onRefreshReviews();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'อัปเดตไม่สำเร็จ');
    } finally {
      setRevBusyId(null);
    }
  };

  const handleDeleteReview = async (review: ReviewRecord) => {
    if (!confirm(`ยืนยันที่จะลบรีวิวของ "${review.customer_name}" ใช่หรือไม่?`)) return;
    setRevBusyId(review.id);
    try {
      const res = await fetch('/api/cms/reviews', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify({ id: review.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'ลบรีวิวไม่สำเร็จ');
      if (editingReviewId === review.id) resetReviewForm();
      onToast('ลบรีวิวเรียบร้อยแล้ว');
      onRefreshReviews();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'ลบรีวิวไม่สำเร็จ');
    } finally {
      setRevBusyId(null);
    }
  };

  // --- Delivery handlers ---
  const resetDeliveryForm = () => {
    setEditingDeliveryId(null);
    setDelTitle('');
    setDelCountry('USA 🇺🇸');
    setDelCategory('รองเท้าสนีกเกอร์');
    setDelPrice('');
    setDelImageUrl('');
    setDelIsVisible(true);
    setDelIsPinned(false);
  };

  const handleStartEditDelivery = (delivery: DeliveryRecord) => {
    setDelSuccessMsg('');
    setEditingDeliveryId(delivery.id);
    setDelTitle(delivery.title || '');
    setDelCountry(delivery.country || 'USA 🇺🇸');
    setDelCategory(delivery.category || 'รองเท้าสนีกเกอร์');
    setDelPrice(delivery.price || '');
    setDelImageUrl(delivery.image_url || '');
    setDelIsVisible(delivery.is_visible !== false);
    setDelIsPinned(Boolean(delivery.is_pinned));
    setTimeout(() => {
      deliveryFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleDeliverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDelSaving(true);
    setDelSuccessMsg('');
    try {
      const method = editingDeliveryId !== null ? 'PATCH' : 'POST';
      const payload = {
        ...(editingDeliveryId !== null ? { id: editingDeliveryId } : {}),
        title: delTitle.trim(),
        country: delCountry.trim() || 'USA 🇺🇸',
        category: delCategory.trim() || 'รองเท้าสนีกเกอร์',
        price: delPrice.trim(),
        image_url: delImageUrl.trim() || null,
        is_visible: delIsVisible,
        is_pinned: delIsPinned,
      };

      const res = await fetch('/api/cms/deliveries', {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ไม่สามารถบันทึกผลงานจัดส่งได้');
      }

      const msg =
        editingDeliveryId !== null
          ? 'อัปเดตผลงานจัดส่งและรีเฟรชหน้าแรกแล้ว!'
          : 'เพิ่มผลงานจัดส่งล่าสุดสำเร็จแล้ว!';
      setDelSuccessMsg(msg);
      onToast(msg);
      resetDeliveryForm();
      onRefreshDeliveries();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกผลงานจัดส่ง');
    } finally {
      setDelSaving(false);
    }
  };

  const handleQuickPatchDelivery = async (
    delivery: DeliveryRecord,
    patch: Partial<Pick<DeliveryRecord, 'is_visible' | 'is_pinned'>>,
    toastText: string
  ) => {
    setDelBusyId(delivery.id);
    try {
      const res = await fetch('/api/cms/deliveries', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify({ id: delivery.id, ...patch }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'อัปเดตไม่สำเร็จ');
      onToast(toastText);
      onRefreshDeliveries();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'อัปเดตไม่สำเร็จ');
    } finally {
      setDelBusyId(null);
    }
  };

  const handleDeleteDelivery = async (delivery: DeliveryRecord) => {
    if (!confirm(`ยืนยันที่จะลบรายการส่งมอบ "${delivery.title}" ใช่หรือไม่?`)) return;
    setDelBusyId(delivery.id);
    try {
      const res = await fetch('/api/cms/deliveries', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify({ id: delivery.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'ลบรายการไม่สำเร็จ');
      if (editingDeliveryId === delivery.id) resetDeliveryForm();
      onToast('ลบผลงานจัดส่งเรียบร้อยแล้ว');
      onRefreshDeliveries();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'ลบรายการไม่สำเร็จ');
    } finally {
      setDelBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-Tab Selector (Mobile-First 1 col stacked on mobile, 2 cols on sm+) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 shadow-xs grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSubTab('reviews')}
          className={`min-h-[48px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer font-heading ${
            subTab === 'reviews'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 hover:text-slate-900'
          }`}
        >
          <Star className="w-4 h-4 shrink-0" />
          <span>เสียงตอบรับจากลูกค้าจริง</span>
          <span
            className={`text-xs px-2 py-0.5 rounded-full font-mono ${
              subTab === 'reviews'
                ? 'bg-amber-400/20 text-amber-300'
                : 'bg-white text-slate-600 border border-slate-200'
            }`}
          >
            {revCounts.visible}/{revCounts.all}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('deliveries')}
          className={`min-h-[48px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer font-heading ${
            subTab === 'deliveries'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 hover:text-slate-900'
          }`}
        >
          <PackageCheck className="w-4 h-4 shrink-0" />
          <span>ผลงานจัดส่งล่าสุด</span>
          <span
            className={`text-xs px-2 py-0.5 rounded-full font-mono ${
              subTab === 'deliveries'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-white text-slate-600 border border-slate-200'
            }`}
          >
            {delCounts.visible}/{delCounts.all}
          </span>
        </button>
      </div>

      {/* ======================================================= */}
      {/* SUB-TAB 1: CUSTOMER TESTIMONIALS (landing.reviews)      */}
      {/* ======================================================= */}
      {subTab === 'reviews' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Form */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-sm min-w-0">
            <form ref={reviewFormRef} onSubmit={handleReviewSubmit} className="space-y-5 scroll-mt-24">
              <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 font-heading flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
                    {editingReviewId !== null
                      ? `แก้ไขเสียงตอบรับ (#${editingReviewId})`
                      : 'เพิ่มเสียงตอบรับจากลูกค้าจริง'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">
                    จัดการข้อมูลตาราง `landing.reviews` ที่แสดงในโซนเสียงตอบรับหน้าแรก
                  </p>
                </div>
                {editingReviewId !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      resetReviewForm();
                      setRevSuccessMsg('');
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer font-heading"
                  >
                    <X className="w-4 h-4" />
                    ยกเลิก
                  </button>
                )}
              </div>

              {reviewsTableMissing && (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-4 text-xs sm:text-sm font-semibold space-y-1">
                  <div className="flex items-center gap-2 font-bold">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>ยังไม่ได้สร้างตาราง landing.reviews ใน Supabase</span>
                  </div>
                  <p className="text-xs font-normal leading-relaxed">
                    หน้าแรกจะแสดงรีวิวเดิมอัตโนมัติ กรุณารันคำสั่ง SQL สร้าง/อัปเดตตารางก่อนเริ่มเพิ่มหรือแก้ไขครับ
                  </p>
                </div>
              )}

              {revSuccessMsg && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold p-4 rounded-xl flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>{revSuccessMsg}</span>
                </div>
              )}

              {revColumnNotice && (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold p-3.5 rounded-xl flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{revColumnNotice}</span>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                    ชื่อลูกค้า (Customer Name) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น คุณธีรวัฒน์ S. หรือ คุณเอ / LINE"
                    value={revCustomerName}
                    onChange={(e) => setRevCustomerName(e.target.value)}
                    className="w-full min-h-[48px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-base text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                    อาชีพ / บทบาทลูกค้า (Customer Role)
                  </label>
                  <input
                    type="text"
                    placeholder="เช่น สัตวแพทย์ (นักสะสมสนีกเกอร์) หรือ วิศวกรระบบ"
                    value={revCustomerRole}
                    onChange={(e) => setRevCustomerRole(e.target.value)}
                    className="w-full min-h-[48px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-base text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                    ป้ายกำกับบนการ์ด (Badge Text)
                  </label>
                  <input
                    type="text"
                    placeholder="เช่น ลูกค้าสั่งซื้อจริง"
                    value={revBadgeText}
                    onChange={(e) => setRevBadgeText(e.target.value)}
                    className="w-full min-h-[48px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-base text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {BADGE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRevBadgeText(preset)}
                        className="min-h-[38px] px-3 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                    ชื่อสินค้าที่สั่งซื้อ (ถ้ามี - Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="เช่น Air Jordan 1 Low Travis Scott US 12"
                    value={revProductName}
                    onChange={(e) => setRevProductName(e.target.value)}
                    className="w-full min-h-[48px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-base text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                    ข้อความรีวิว (Quote) *
                  </label>
                  <textarea
                    rows={4}
                    required
                    placeholder="เช่น ฝากหาสนีกเกอร์ eBay แอดมินตอบเร็วมาก ราคาเหมาจ่ายจบที่หน้าบ้านจริงครับ"
                    value={revQuote}
                    onChange={(e) => setRevQuote(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl p-4 text-base text-slate-800 outline-none placeholder:text-slate-400 leading-relaxed"
                  />
                </div>

                <ImageUploader
                  label="รูปแนบรีวิว / ภาพสินค้าส่งมอบ (Optional)"
                  value={revImageUrl}
                  onChange={setRevImageUrl}
                  folder="reviews"
                  adminPassword={adminPassword}
                  placeholder="ปล่อยว่างได้ หากต้องการแสดงเป็นการ์ดข้อความรีวิวแบบคลีน"
                />

                {/* Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRevIsVisible((v) => !v)}
                    className={`min-h-[48px] px-4 rounded-xl text-sm font-bold border flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading ${
                      revIsVisible
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {revIsVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    <span>{revIsVisible ? 'แสดงบนหน้าแรก' : 'ซ่อนไว้ก่อน'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRevIsPinned((p) => !p)}
                    className={`min-h-[48px] px-4 rounded-xl text-sm font-bold border flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading ${
                      revIsPinned
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <Pin className="w-4 h-4" />
                    <span>{revIsPinned ? 'ปักหมุดด้านบน' : 'ไม่ปักหมุด'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="submit"
                  disabled={revSaving}
                  className={`flex-1 min-h-[48px] text-white text-base font-bold rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer font-heading shadow-md ${
                    editingReviewId !== null
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {editingReviewId !== null ? <Save className="w-4 h-4" /> : <Plus className="w-5 h-5" />}
                  <span>
                    {revSaving
                      ? 'กำลังบันทึก...'
                      : editingReviewId !== null
                      ? 'อัปเดตรีวิวลูกค้า'
                      : 'เพิ่มรีวิวลูกค้า'}
                  </span>
                </button>
                {editingReviewId !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      resetReviewForm();
                      setRevSuccessMsg('');
                    }}
                    className="sm:w-40 min-h-[48px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer font-heading border border-slate-200"
                  >
                    <X className="w-4 h-4" />
                    ยกเลิก
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Right: Reviews List */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-heading">
                  เสียงตอบรับทั้งหมด ({filteredReviews.length})
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  แก้ไข ลบ ซ่อน/แสดง หรือปักหมุดรีวิวจากตาราง `landing.reviews`
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshReviews}
                disabled={loadingReviews}
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer font-heading"
              >
                <RefreshCw className={`w-4 h-4 ${loadingReviews ? 'animate-spin' : ''}`} />
                <span>รีเฟรช</span>
              </button>
            </div>

            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={revSearch}
                  onChange={(e) => setRevSearch(e.target.value)}
                  placeholder="ค้นหาชื่อลูกค้า อาชีพ สินค้า หรือข้อความรีวิว..."
                  className="w-full min-h-[48px] pl-10 pr-4 bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl text-base sm:text-sm text-slate-800 outline-none placeholder:text-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'all' as const, label: `ทั้งหมด (${revCounts.all})` },
                  { id: 'visible' as const, label: `กำลังแสดง (${revCounts.visible})` },
                  { id: 'hidden' as const, label: `ซ่อนอยู่ (${revCounts.hidden})` },
                  { id: 'pinned' as const, label: `ปักหมุด (${revCounts.pinned})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setRevFilter(f.id)}
                    className={`min-h-[44px] px-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-heading ${
                      revFilter === f.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingReviews ? (
              <div className="text-center py-10 text-sm font-bold text-slate-400">
                กำลังโหลดรีวิวลูกค้า...
              </div>
            ) : filteredReviews.length === 0 ? (
              <div className="text-center py-10 px-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <p className="text-sm font-bold text-slate-600 font-heading">
                  ยังไม่มีรายการรีวิวใน `landing.reviews`
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  เพิ่มใหม่จากฟอร์มด้านซ้าย หรือรัน SQL seed ข้อมูลรีวิวเดิม 5 รายการใน Supabase ได้เลย
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredReviews.map((review) => {
                  const isEditing = editingReviewId === review.id;
                  const isBusy = revBusyId === review.id;
                  return (
                    <div
                      key={review.id}
                      className={`p-4 rounded-2xl border space-y-3.5 transition-all min-w-0 ${
                        isEditing
                          ? 'bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500/20'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row gap-3.5 min-w-0">
                        {review.image_url && (
                          <SafeImage
                            src={review.image_url}
                            alt={review.customer_name}
                            loading="lazy"
                            className="w-full sm:w-24 h-44 sm:h-24 object-cover rounded-xl border border-slate-200 bg-white shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {review.is_pinned && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-heading">
                                <Pin className="w-3 h-3" /> ปักหมุด
                              </span>
                            )}
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full font-heading border ${
                                review.is_visible
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                  : 'bg-slate-200 text-slate-600 border-slate-300'
                              }`}
                            >
                              {review.is_visible ? 'แสดงหน้าแรก' : 'ซ่อนอยู่'}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white text-emerald-700 border border-emerald-200">
                              <ShieldCheck className="w-3 h-3" />
                              {review.badge_text || 'ลูกค้าสั่งซื้อจริง'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-baseline gap-x-2">
                            <h3 className="text-base font-bold text-slate-900 font-heading break-words">
                              {review.customer_name}
                            </h3>
                            {review.customer_role && (
                              <span className="text-xs text-slate-500 font-medium break-words">
                                • {review.customer_role}
                              </span>
                            )}
                          </div>

                          {review.product_name && review.product_name !== review.customer_role && (
                            <p className="text-xs font-bold text-emerald-700 font-heading break-words">
                              สินค้า: {review.product_name}
                            </p>
                          )}

                          {review.quote && (
                            <p className="text-base sm:text-sm text-slate-700 leading-relaxed break-words">
                              &ldquo;{review.quote}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-200/80">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleQuickPatchReview(
                              review,
                              { is_pinned: !review.is_pinned },
                              review.is_pinned ? 'ยกเลิกปักหมุดรีวิวแล้ว' : 'ปักหมุดรีวิวแล้ว'
                            )
                          }
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer font-heading disabled:opacity-50 ${
                            review.is_pinned
                              ? 'bg-amber-500 text-white border-amber-500 hover:bg-amber-600'
                              : 'bg-white text-slate-800 border-slate-200 hover:bg-amber-50 hover:border-amber-300'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                          <span>{review.is_pinned ? 'เลิกปักหมุด' : 'ปักหมุด'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleQuickPatchReview(
                              review,
                              { is_visible: !review.is_visible },
                              review.is_visible ? 'ซ่อนรีวิวจากหน้าแรกแล้ว' : 'แสดงรีวิวบนหน้าแรกแล้ว'
                            )
                          }
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer font-heading disabled:opacity-50 ${
                            review.is_visible
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-600 hover:text-white'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-900 hover:text-white'
                          }`}
                        >
                          {review.is_visible ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>ซ่อน</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>แสดง</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleStartEditReview(review)}
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer font-heading ${
                            isEditing
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-900 hover:text-white hover:border-slate-900'
                          }`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>แก้ไข</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteReview(review)}
                          className="min-h-[44px] px-3 rounded-xl bg-white hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ลบ</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* SUB-TAB 2: DELIVERED GALLERY (landing.deliveries)       */}
      {/* ======================================================= */}
      {subTab === 'deliveries' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Form */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-sm min-w-0">
            <form
              ref={deliveryFormRef}
              onSubmit={handleDeliverySubmit}
              className="space-y-5 scroll-mt-24"
            >
              <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 font-heading flex items-center gap-2">
                    <PackageCheck className="w-5 h-5 text-emerald-600" />
                    {editingDeliveryId !== null
                      ? `แก้ไขผลงานจัดส่ง (#${editingDeliveryId})`
                      : 'เพิ่มผลงานจัดส่งล่าสุด'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">
                    จัดการข้อมูลตาราง `landing.deliveries` ในโซนประวัติการส่งมอบจริงหน้าแรก
                  </p>
                </div>
                {editingDeliveryId !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      resetDeliveryForm();
                      setDelSuccessMsg('');
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer font-heading"
                  >
                    <X className="w-4 h-4" />
                    ยกเลิก
                  </button>
                )}
              </div>

              {deliveriesTableMissing && (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-4 text-xs sm:text-sm font-semibold space-y-1">
                  <div className="flex items-center gap-2 font-bold">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>ยังไม่ได้สร้างตาราง landing.deliveries ใน Supabase</span>
                  </div>
                  <p className="text-xs font-normal leading-relaxed">
                    หน้าแรกจะแสดงผลงานจัดส่งเดิม 6 รายการอัตโนมัติ กรุณารันคำสั่ง SQL สร้างตาราง{' '}
                    <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-amber-200">
                      landing.deliveries
                    </code>{' '}
                    ใน Supabase SQL Editor ครับ
                  </p>
                </div>
              )}

              {delSuccessMsg && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold p-4 rounded-xl flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>{delSuccessMsg}</span>
                </div>
              )}

              <div className="space-y-4">
                <ImageUploader
                  label="รูปสินค้าที่ส่งมอบจริง (ย่อ WebP อัตโนมัติ)"
                  value={delImageUrl}
                  onChange={setDelImageUrl}
                  folder="deliveries"
                  adminPassword={adminPassword}
                  placeholder="อัปโหลดรูปส่งมอบจากมือถือ หรือวางลิงก์ (ไม่บังคับ)"
                />

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                    ชื่อสินค้าที่ส่งมอบ (Title) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น Air Jordan 1 Retro Travis Scott"
                    value={delTitle}
                    onChange={(e) => setDelTitle(e.target.value)}
                    className="w-full min-h-[48px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-base text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                    หมวดหมู่สินค้า (Category)
                  </label>
                  <select
                    value={delCategory}
                    onChange={(e) => setDelCategory(e.target.value)}
                    className="w-full min-h-[48px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-base text-slate-800 outline-none font-semibold"
                  >
                    {DELIVERY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    {delCategory && !DELIVERY_CATEGORIES.includes(delCategory) && (
                      <option value={delCategory}>{delCategory}</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                    ประเทศต้นทาง (Country)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น USA 🇺🇸 หรือ Japan 🇯🇵"
                    value={delCountry}
                    onChange={(e) => setDelCountry(e.target.value)}
                    className="w-full min-h-[48px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-base text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {COUNTRY_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDelCountry(c)}
                        className="min-h-[38px] px-3 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer"
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                    ราคาเหมาจบ (Price) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น 34,500 THB หรือ ฿9,800"
                    value={delPrice}
                    onChange={(e) => setDelPrice(e.target.value)}
                    className="w-full min-h-[48px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-base text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDelIsVisible((v) => !v)}
                    className={`min-h-[48px] px-4 rounded-xl text-sm font-bold border flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading ${
                      delIsVisible
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {delIsVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    <span>{delIsVisible ? 'แสดงบนหน้าแรก' : 'ซ่อนไว้ก่อน'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDelIsPinned((p) => !p)}
                    className={`min-h-[48px] px-4 rounded-xl text-sm font-bold border flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading ${
                      delIsPinned
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <Pin className="w-4 h-4" />
                    <span>{delIsPinned ? 'ปักหมุดด้านหน้า' : 'ไม่ปักหมุด'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="submit"
                  disabled={delSaving}
                  className={`flex-1 min-h-[48px] text-white text-base font-bold rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer font-heading shadow-md ${
                    editingDeliveryId !== null
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {editingDeliveryId !== null ? <Save className="w-4 h-4" /> : <Plus className="w-5 h-5" />}
                  <span>
                    {delSaving
                      ? 'กำลังบันทึก...'
                      : editingDeliveryId !== null
                      ? 'อัปเดตผลงานจัดส่ง'
                      : 'เพิ่มผลงานจัดส่งล่าสุด'}
                  </span>
                </button>
                {editingDeliveryId !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      resetDeliveryForm();
                      setDelSuccessMsg('');
                    }}
                    className="sm:w-40 min-h-[48px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer font-heading border border-slate-200"
                  >
                    <X className="w-4 h-4" />
                    ยกเลิก
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Right: Deliveries List */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-heading">
                  ผลงานจัดส่งทั้งหมด ({filteredDeliveries.length})
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  รายการที่เปิดแสดงจะอัปเดตในโซน &ldquo;ประวัติการส่งมอบจริง / ผลงานจัดส่งล่าสุด&rdquo; ทันที
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshDeliveries}
                disabled={loadingDeliveries}
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer font-heading"
              >
                <RefreshCw className={`w-4 h-4 ${loadingDeliveries ? 'animate-spin' : ''}`} />
                <span>รีเฟรช</span>
              </button>
            </div>

            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={delSearch}
                  onChange={(e) => setDelSearch(e.target.value)}
                  placeholder="ค้นหาชื่อสินค้า ประเทศ หมวดหมู่ หรือราคา..."
                  className="w-full min-h-[48px] pl-10 pr-4 bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl text-base sm:text-sm text-slate-800 outline-none placeholder:text-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'all' as const, label: `ทั้งหมด (${delCounts.all})` },
                  { id: 'visible' as const, label: `กำลังแสดง (${delCounts.visible})` },
                  { id: 'hidden' as const, label: `ซ่อนอยู่ (${delCounts.hidden})` },
                  { id: 'pinned' as const, label: `ปักหมุด (${delCounts.pinned})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDelFilter(f.id)}
                    className={`min-h-[44px] px-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-heading ${
                      delFilter === f.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingDeliveries ? (
              <div className="text-center py-10 text-sm font-bold text-slate-400">
                กำลังโหลดผลงานจัดส่ง...
              </div>
            ) : filteredDeliveries.length === 0 ? (
              <div className="text-center py-10 px-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <p className="text-sm font-bold text-slate-600 font-heading">
                  ยังไม่มีรายการส่งมอบใน `landing.deliveries`
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  เพิ่มรายการใหม่จากฟอร์มด้านซ้าย หรือรัน SQL seed 6 รายการเดิมใน Supabase ได้เลย
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredDeliveries.map((item) => {
                  const isEditing = editingDeliveryId === item.id;
                  const isBusy = delBusyId === item.id;

                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-2xl border space-y-3.5 transition-all min-w-0 ${
                        isEditing
                          ? 'bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500/20'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row gap-3.5 min-w-0">
                        <SafeImage
                          src={item.image_url}
                          alt={item.title}
                          loading="lazy"
                          className="w-full sm:w-24 h-44 sm:h-24 object-cover rounded-xl border border-slate-200 bg-white shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.is_pinned && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-heading">
                                <Pin className="w-3 h-3" /> ปักหมุด
                              </span>
                            )}
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full font-heading border ${
                                item.is_visible
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                  : 'bg-slate-200 text-slate-600 border-slate-300'
                              }`}
                            >
                              {item.is_visible ? 'แสดงหน้าแรก' : 'ซ่อนอยู่'}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200">
                              <MapPin className="w-3 h-3 text-emerald-600" />
                              {item.country}
                            </span>
                          </div>

                          <span className="block text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
                            {item.category}
                          </span>
                          <h3 className="text-base font-bold text-slate-900 font-heading leading-snug break-words">
                            {item.title}
                          </h3>
                          <p className="text-sm font-black text-slate-900 font-mono">
                            ราคาเหมาจบ: {item.price}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-200/80">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleQuickPatchDelivery(
                              item,
                              { is_pinned: !item.is_pinned },
                              item.is_pinned ? 'ยกเลิกปักหมุดรายการแล้ว' : 'ปักหมุดผลงานจัดส่งแล้ว'
                            )
                          }
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer font-heading disabled:opacity-50 ${
                            item.is_pinned
                              ? 'bg-amber-500 text-white border-amber-500 hover:bg-amber-600'
                              : 'bg-white text-slate-800 border-slate-200 hover:bg-amber-50 hover:border-amber-300'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                          <span>{item.is_pinned ? 'เลิกปักหมุด' : 'ปักหมุด'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleQuickPatchDelivery(
                              item,
                              { is_visible: !item.is_visible },
                              item.is_visible ? 'ซ่อนผลงานจัดส่งแล้ว' : 'เปิดแสดงผลงานจัดส่งแล้ว'
                            )
                          }
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer font-heading disabled:opacity-50 ${
                            item.is_visible
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-600 hover:text-white'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-900 hover:text-white'
                          }`}
                        >
                          {item.is_visible ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>ซ่อน</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>แสดง</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleStartEditDelivery(item)}
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer font-heading ${
                            isEditing
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-900 hover:text-white hover:border-slate-900'
                          }`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>แก้ไข</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteDelivery(item)}
                          className="min-h-[44px] px-3 rounded-xl bg-white hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ลบ</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
