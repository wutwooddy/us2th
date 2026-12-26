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
} from 'lucide-react';
import type { ReviewRecord } from '@/app/api/cms/reviews/route';
import ImageUploader from '@/components/cms/ImageUploader';
import SafeImage from '@/components/SafeImage';

interface ReviewsTabProps {
  reviews: ReviewRecord[];
  loading: boolean;
  tableMissing: boolean;
  adminPassword: string;
  onRefresh: () => void;
  onToast: (message: string) => void;
}

export default function ReviewsTab({
  reviews,
  loading,
  tableMissing,
  adminPassword,
  onRefresh,
  onToast,
}: ReviewsTabProps) {
  const formRef = useRef<HTMLFormElement>(null);

  // Form states
  const [editingId, setEditingId] = useState<number | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [productName, setProductName] = useState('');
  const [quote, setQuote] = useState('');
  const [isVisible, setIsVisible] = useState(true);
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'visible' | 'hidden' | 'pinned'>('all');

  const counts = useMemo(() => {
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
    const q = searchQuery.trim().toLowerCase();
    return reviews.filter((r) => {
      if (filterMode === 'visible' && !r.is_visible) return false;
      if (filterMode === 'hidden' && r.is_visible) return false;
      if (filterMode === 'pinned' && !r.is_pinned) return false;
      if (!q) return true;
      return (
        r.customer_name.toLowerCase().includes(q) ||
        r.product_name.toLowerCase().includes(q) ||
        (r.quote || '').toLowerCase().includes(q)
      );
    });
  }, [reviews, searchQuery, filterMode]);

  const resetForm = () => {
    setEditingId(null);
    setImageUrl('');
    setCustomerName('');
    setProductName('');
    setQuote('');
    setIsVisible(true);
    setIsPinned(false);
  };

  const handleStartEdit = (review: ReviewRecord) => {
    setSuccessMsg('');
    setEditingId(review.id);
    setImageUrl(review.image_url || '');
    setCustomerName(review.customer_name || '');
    setProductName(review.product_name || '');
    setQuote(review.quote || '');
    setIsVisible(review.is_visible !== false);
    setIsPinned(Boolean(review.is_pinned));
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg('');
    try {
      const method = editingId !== null ? 'PATCH' : 'POST';
      const payload = {
        ...(editingId !== null ? { id: editingId } : {}),
        image_url: imageUrl.trim() || null,
        customer_name: customerName.trim(),
        product_name: productName.trim(),
        quote: quote.trim() || null,
        is_visible: isVisible,
        is_pinned: isPinned,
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

      const msg =
        editingId !== null
          ? 'อัปเดตรีวิวและรีเฟรชหน้าแรกสำเร็จแล้ว!'
          : 'เพิ่มรีวิว & ส่งมอบสินค้าสำเร็จแล้ว!';
      setSuccessMsg(msg);
      onToast(msg);
      resetForm();
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกรีวิว');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPatch = async (
    review: ReviewRecord,
    patch: Partial<Pick<ReviewRecord, 'is_visible' | 'is_pinned'>>,
    toastText: string
  ) => {
    setBusyId(review.id);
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
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'อัปเดตไม่สำเร็จ');
      }
      onToast(toastText);
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'อัปเดตไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (review: ReviewRecord) => {
    if (!confirm(`ยืนยันที่จะลบรีวิวของ "${review.customer_name}" ใช่หรือไม่?`)) return;
    setBusyId(review.id);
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
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ลบรีวิวไม่สำเร็จ');
      }
      if (editingId === review.id) resetForm();
      onToast('ลบรีวิวเรียบร้อยแล้ว');
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'ลบรีวิวไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Add / Edit Review Form (Mobile-First, >= 16px inputs, >= 44px buttons) */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-sm min-w-0">
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-5 scroll-mt-24">
          <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900 font-heading flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
                {editingId !== null
                  ? `แก้ไขรีวิว & ส่งมอบ (#${editingId})`
                  : 'เพิ่มรีวิวลูกค้า & รูปส่งมอบ'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 font-medium">
                บันทึกเข้าตาราง `landing.reviews` และแสดงในโซนรีวิว & ส่งมอบจริงบนหน้าแรกทันที
              </p>
            </div>
            {editingId !== null && (
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setSuccessMsg('');
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer font-heading"
              >
                <X className="w-4 h-4" />
                ยกเลิก
              </button>
            )}
          </div>

          {tableMissing && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-4 text-xs sm:text-sm font-semibold space-y-1.5">
              <div className="flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>ยังไม่ได้สร้างตาราง landing.reviews ใน Supabase</span>
              </div>
              <p className="text-xs font-normal leading-relaxed">
                หน้าแรกจะแสดงรีวิวเดิมอัตโนมัติ (ไม่พัง) กรุณารันคำสั่ง SQL สร้างตาราง{' '}
                <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-amber-200">
                  landing.reviews
                </code>{' '}
                ใน Supabase SQL Editor เพื่อเริ่มเพิ่มรีวิวจากหน้านี้ครับ
              </p>
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold p-4 rounded-xl flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="space-y-4">
            <ImageUploader
              label="รูปส่งมอบสินค้า / แคปรีวิวลูกค้า"
              value={imageUrl}
              onChange={setImageUrl}
              folder="reviews"
              adminPassword={adminPassword}
              placeholder="อัปโหลดรูปส่งมอบจากมือถือ หรือวางลิงก์ (ไม่บังคับ)"
            />

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                ชื่อลูกค้า / ช่องทาง (เช่น คุณเอ / LINE)
              </label>
              <input
                type="text"
                required
                placeholder="เช่น คุณเอ / LINE หรือ คุณบีม (Facebook)"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full min-h-[48px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-base text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                ชื่อสินค้าที่ส่งมอบ
              </label>
              <input
                type="text"
                required
                placeholder="เช่น Air Jordan 1 Low Travis Scott US 12"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full min-h-[48px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-base text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                ข้อความรีวิวสั้นๆ (Quote)
              </label>
              <textarea
                rows={4}
                placeholder="เช่น ของแท้ตรงปก แพ็คกล่องซ้อนมาอย่างดี ราคาเหมาจ่ายจบที่หน้าบ้านจริงครับ"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl p-4 text-base text-slate-800 outline-none placeholder:text-slate-400 leading-relaxed"
              />
            </div>

            {/* Visibility & Pin Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIsVisible((v) => !v)}
                className={`min-h-[48px] px-4 rounded-xl text-sm font-bold border flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading ${
                  isVisible
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                <span>{isVisible ? 'แสดงบนหน้าแรก' : 'ซ่อนไว้ก่อน'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPinned((p) => !p)}
                className={`min-h-[48px] px-4 rounded-xl text-sm font-bold border flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading ${
                  isPinned
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <Pin className="w-4 h-4" />
                <span>{isPinned ? 'ปักหมุดด้านบน' : 'ไม่ปักหมุด'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="submit"
              disabled={saving}
              className={`flex-1 min-h-[48px] text-white text-base font-bold rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer font-heading shadow-md ${
                editingId !== null
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-slate-900 hover:bg-slate-800'
              }`}
            >
              {editingId !== null ? <Save className="w-4 h-4" /> : <Plus className="w-5 h-5" />}
              <span>
                {saving
                  ? 'กำลังบันทึก...'
                  : editingId !== null
                  ? 'อัปเดตรีวิว'
                  : 'บันทึกรีวิว & ส่งมอบ'}
              </span>
            </button>
            {editingId !== null && (
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setSuccessMsg('');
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

      {/* Right: Reviews & Deliveries List */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 font-heading">
              รายการรีวิว & ส่งมอบจริง ({filteredReviews.length})
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              รายการที่ปักหมุดจะขึ้นแสดงเป็นอันดับแรกในหน้าแรกของเว็บไซต์
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer font-heading"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>
        </div>

        {/* Search & Filters */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อลูกค้า สินค้า หรือข้อความรีวิว..."
              className="w-full min-h-[48px] pl-10 pr-4 bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl text-base sm:text-sm text-slate-800 outline-none placeholder:text-slate-400"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'all' as const, label: `ทั้งหมด (${counts.all})` },
              { id: 'visible' as const, label: `กำลังแสดง (${counts.visible})` },
              { id: 'hidden' as const, label: `ซ่อนอยู่ (${counts.hidden})` },
              { id: 'pinned' as const, label: `ปักหมุด (${counts.pinned})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`min-h-[44px] px-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-heading ${
                  filterMode === f.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Cards (1 column mobile-first) */}
        {loading ? (
          <div className="text-center py-10 text-sm font-bold text-slate-400">
            กำลังโหลดรายการรีวิว...
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="text-center py-10 px-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <p className="text-sm font-bold text-slate-600 font-heading">
              ยังไม่มีรายการรีวิวในระบบ
            </p>
            <p className="text-xs text-slate-400 mt-1">
              เพิ่มรูปส่งมอบและข้อความประทับใจจากลูกค้าในฟอร์มด้านซ้ายได้เลย
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredReviews.map((review) => {
              const isEditing = editingId === review.id;
              const isBusy = busyId === review.id;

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
                    <SafeImage
                      src={review.image_url}
                      alt={review.product_name}
                      loading="lazy"
                      className="w-full sm:w-24 h-44 sm:h-24 object-cover rounded-xl border border-slate-200 bg-white shrink-0"
                    />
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
                      </div>

                      <h3 className="text-base font-bold text-slate-900 font-heading leading-snug break-words">
                        {review.product_name}
                      </h3>
                      <p className="text-xs font-bold text-emerald-700 font-heading">
                        ลูกค้า: {review.customer_name}
                      </p>
                      {review.quote && (
                        <p className="text-base sm:text-sm text-slate-700 leading-relaxed break-words">
                          &ldquo;{review.quote}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons (Touch-Friendly >= 44px) */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-200/80">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleQuickPatch(
                          review,
                          { is_pinned: !review.is_pinned },
                          review.is_pinned ? 'ยกเลิกปักหมุดรีวิวแล้ว' : 'ปักหมุดรีวิวขึ้นอันดับแรกแล้ว'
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
                        void handleQuickPatch(
                          review,
                          { is_visible: !review.is_visible },
                          review.is_visible ? 'ซ่อนรีวิวจากหน้าแรกแล้ว' : 'เปิดแสดงรีวิวบนหน้าแรกแล้ว'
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
                      onClick={() => handleStartEdit(review)}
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
                      onClick={() => void handleDelete(review)}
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
  );
}
