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
  Images,
  ShieldCheck,
  UploadCloud,
  Loader2,
} from 'lucide-react';
import type { ReviewRecord } from '@/app/api/cms/reviews/route';
import type { DeliveryRecord } from '@/app/api/cms/deliveries/route';
import ImageUploader from '@/components/cms/ImageUploader';
import SafeImage from '@/components/SafeImage';
import { compressImageToWebP, formatFileSize } from '@/lib/imageCompressor';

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
  // SUB-TAB 2: DELIVERY PHOTO GALLERY STATE (landing.deliveries)
  // =======================================================
  const delFileInputRef = useRef<HTMLInputElement>(null);
  const [delManualUrl, setDelManualUrl] = useState('');
  const [delUploading, setDelUploading] = useState(false);
  const [delUploadProgress, setDelUploadProgress] = useState('');
  const [delDragActive, setDelDragActive] = useState(false);
  const [delUploadFeedback, setDelUploadFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [delBusyId, setDelBusyId] = useState<number | null>(null);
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
    return deliveries.filter((d) => {
      if (delFilter === 'visible' && !d.is_visible) return false;
      if (delFilter === 'hidden' && d.is_visible) return false;
      if (delFilter === 'pinned' && !d.is_pinned) return false;
      return true;
    });
  }, [deliveries, delFilter]);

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

  // --- Delivery Photo Gallery handlers ---
  const saveDeliveryImageUrls = async (urls: string[]) => {
    const res = await fetch('/api/cms/deliveries', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-password': adminPassword,
      },
      body: JSON.stringify({ images: urls, is_visible: true, is_pinned: false }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'ไม่สามารถบันทึกรูปลง Delivery Gallery ได้');
    }
    return data;
  };

  const handleBulkUploadDeliveryPhotos = async (rawFiles: File[]) => {
    const imageFiles = rawFiles.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      setDelUploadFeedback({
        type: 'error',
        text: 'กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP, GIF หรือ AVIF)',
      });
      return;
    }

    if (!adminPassword) {
      setDelUploadFeedback({
        type: 'error',
        text: 'กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนอัปโหลดรูป',
      });
      return;
    }

    setDelUploading(true);
    setDelUploadFeedback(null);

    let totalOrigBytes = 0;
    let totalCompBytes = 0;
    const uploadedUrls: string[] = [];
    const errors: string[] = [];

    try {
      for (let i = 0; i < imageFiles.length; i++) {
        const rawFile = imageFiles[i];
        setDelUploadProgress(`กำลังย่อ WebP & อัปโหลดรูปที่ ${i + 1} / ${imageFiles.length}...`);

        try {
          const compressed = await compressImageToWebP(rawFile, {
            maxWidth: 1200,
            quality: 0.8,
          });
          totalOrigBytes += compressed.originalBytes;
          totalCompBytes += compressed.compressedBytes;

          const formData = new FormData();
          formData.append('file', compressed.file);
          formData.append('folder', 'deliveries');

          const uploadRes = await fetch('/api/upload', {
            method: 'POST',
            headers: { 'x-admin-password': adminPassword },
            body: formData,
          });
          const uploadData = await uploadRes.json().catch(() => ({}));
          if (!uploadRes.ok || !uploadData.success || !uploadData.url) {
            throw new Error(uploadData.error || `อัปโหลด ${rawFile.name} ไม่สำเร็จ`);
          }
          uploadedUrls.push(String(uploadData.url));
        } catch (err) {
          errors.push(
            `${rawFile.name}: ${err instanceof Error ? err.message : 'อัปโหลดไม่สำเร็จ'}`
          );
        }
      }

      if (uploadedUrls.length > 0) {
        setDelUploadProgress(`กำลังบันทึก ${uploadedUrls.length} รูปลง Delivery Gallery...`);
        await saveDeliveryImageUrls(uploadedUrls);

        const savedPct =
          totalOrigBytes > 0
            ? Math.max(0, Math.round((1 - totalCompBytes / totalOrigBytes) * 100))
            : 0;
        const msg =
          errors.length > 0
            ? `เพิ่มรูปสำเร็จ ${uploadedUrls.length} รูป (ไม่สำเร็จ ${errors.length} รูป: ${errors[0]})`
            : `อัปโหลดขึ้น R2 และเพิ่มลง Delivery Gallery สำเร็จ ${uploadedUrls.length} รูป (${formatFileSize(totalOrigBytes)} → ${formatFileSize(totalCompBytes)}${savedPct > 0 ? ` ประหยัด ${savedPct}%` : ''})`;

        setDelUploadFeedback({
          type: errors.length > 0 ? 'error' : 'success',
          text: msg,
        });
        onToast(`เพิ่ม ${uploadedUrls.length} รูปลง Delivery Gallery และอัปเดตหน้าแรกแล้ว!`);
        onRefreshDeliveries();
      } else if (errors.length > 0) {
        setDelUploadFeedback({ type: 'error', text: errors[0] });
      }
    } catch (err) {
      setDelUploadFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกรูป',
      });
    } finally {
      setDelUploading(false);
      setDelUploadProgress('');
      if (delFileInputRef.current) {
        delFileInputRef.current.value = '';
      }
    }
  };

  const handleAddDeliveryManualUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = delManualUrl.trim();
    if (!url) return;

    setDelUploading(true);
    setDelUploadFeedback(null);
    try {
      await saveDeliveryImageUrls([url]);
      setDelManualUrl('');
      setDelUploadFeedback({
        type: 'success',
        text: 'เพิ่มลิงก์รูปภาพลง Delivery Gallery สำเร็จแล้ว!',
      });
      onToast('เพิ่มรูปลง Delivery Gallery แล้ว');
      onRefreshDeliveries();
    } catch (err) {
      setDelUploadFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'เพิ่มลิงก์รูปไม่สำเร็จ',
      });
    } finally {
      setDelUploading(false);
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
      const data = await res.json().catch(() => ({}));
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
    if (!confirm('ยืนยันที่จะลบรูปนี้ออกจาก Delivery Gallery ใช่หรือไม่?')) return;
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
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'ลบรูปไม่สำเร็จ');
      onToast('ลบรูปออกจาก Delivery Gallery แล้ว');
      onRefreshDeliveries();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'ลบรูปไม่สำเร็จ');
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
          <Images className="w-4 h-4 shrink-0" />
          <span>Delivery Gallery (รูปส่งมอบ)</span>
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
      {/* SUB-TAB 2: PHOTO-ONLY DELIVERY GALLERY (landing.deliveries) */}
      {/* ======================================================= */}
      {subTab === 'deliveries' && (
        <div className="space-y-6">
          {/* Top: Bulk Drag & Drop Photo Uploader (No required title/price/country) */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 font-heading flex items-center gap-2">
                  <Images className="w-5 h-5 text-emerald-600" />
                  อัปโหลดรูปเข้า Delivery Gallery (ไม่ต้องกรอกชื่อรุ่น/ราคา)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">
                  ลากวางหรือเลือกอัปโหลดทีละหลายรูปได้เลย ระบบจะแปลงเป็น <code className="font-mono text-slate-700">.webp</code> บนเบราว์เซอร์ ส่งขึ้น Cloudflare R2 และขึ้นหน้าแรกทันที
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

            {deliveriesTableMissing && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-4 text-xs sm:text-sm font-semibold space-y-1">
                <div className="flex items-center gap-2 font-bold">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>ยังไม่ได้สร้างตาราง landing.deliveries ใน Supabase</span>
                </div>
                <p className="text-xs font-normal leading-relaxed">
                  กรุณารันคำสั่ง SQL สร้างตาราง{' '}
                  <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-amber-200">
                    landing.deliveries
                  </code>{' '}
                  ใน Supabase SQL Editor ก่อนอัปโหลดรูปครับ
                </p>
              </div>
            )}

            {/* Drag & Drop Multi-File Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDelDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDelDragActive(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDelDragActive(false);
                const files = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
                if (files.length > 0) {
                  void handleBulkUploadDeliveryPhotos(files);
                }
              }}
              className={`rounded-2xl border-2 border-dashed p-5 sm:p-7 transition-all ${
                delDragActive
                  ? 'border-emerald-500 bg-emerald-50/70'
                  : 'border-slate-200 bg-slate-50/80 hover:border-slate-300'
              }`}
            >
              <input
                ref={delFileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : [];
                  if (files.length > 0) {
                    void handleBulkUploadDeliveryPhotos(files);
                  }
                }}
                className="hidden"
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-bold text-slate-900 font-heading">
                      ลากวางรูปแพ็กของ / รูปส่งมอบหลายรูปพร้อมกันที่นี่
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                      ย่อขนาดอัตโนมัติไม่เกิน 1,200px แปลงเป็น WebP (80%) อัปโหลดขึ้น Cloudflare R2 และแสดงใน IG Grid หน้าแรกทันที
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={delUploading}
                  onClick={() => delFileInputRef.current?.click()}
                  className="min-h-[48px] px-5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shrink-0 w-full sm:w-auto shadow-xs"
                >
                  {delUploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{delUploadProgress || 'กำลังอัปโหลด...'}</span>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-4 h-4" />
                      <span>เลือกอัปโหลดหลายรูป</span>
                    </>
                  )}
                </button>
              </div>

              {/* Optional Manual URL Add */}
              <form
                onSubmit={handleAddDeliveryManualUrl}
                className="mt-4 pt-4 border-t border-slate-200/80 flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  placeholder="หรือวางลิงก์รูปภาพ (URL) แล้วกดเพิ่ม..."
                  value={delManualUrl}
                  onChange={(e) => setDelManualUrl(e.target.value)}
                  className="flex-1 min-w-0 min-h-[44px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-medium"
                />
                <button
                  type="submit"
                  disabled={delUploading || !delManualUrl.trim()}
                  className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-slate-900 text-slate-800 hover:text-white disabled:opacity-40 border border-slate-200 hover:border-slate-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>เพิ่มลิงก์รูป</span>
                </button>
              </form>

              {delUploadFeedback && (
                <div
                  className={`mt-3.5 p-3 rounded-xl text-xs sm:text-sm font-semibold flex items-start gap-2 ${
                    delUploadFeedback.type === 'success'
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border border-red-200 text-red-700'
                  }`}
                >
                  {delUploadFeedback.type === 'success' ? (
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  )}
                  <span className="break-words">{delUploadFeedback.text}</span>
                </div>
              )}
            </div>
          </div>

          {/* Bottom: Visual Photo Grid for Quick Pin / Hide / Delete */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-heading">
                  รูปใน Delivery Gallery ทั้งหมด ({filteredDeliveries.length})
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  กดปักหมุดเพื่อดันรูปไว้ด้านหน้า กดซ่อน หรือกดลบรูปทิ้งได้ทันที
                </p>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                {[
                  { id: 'all' as const, label: `ทั้งหมด (${delCounts.all})` },
                  { id: 'visible' as const, label: `แสดง (${delCounts.visible})` },
                  { id: 'hidden' as const, label: `ซ่อน (${delCounts.hidden})` },
                  { id: 'pinned' as const, label: `ปักหมุด (${delCounts.pinned})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDelFilter(f.id)}
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-heading ${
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
                กำลังโหลดรูปภาพ...
              </div>
            ) : filteredDeliveries.length === 0 ? (
              <div className="text-center py-12 px-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <p className="text-sm font-bold text-slate-600 font-heading">
                  ยังไม่มีรูปใน Delivery Gallery
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  ลากวางหรือกดเลือกอัปโหลดรูปด้านบนได้เลยครับ
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {filteredDeliveries.map((item) => {
                  const isBusy = delBusyId === item.id;

                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl overflow-hidden border bg-white flex flex-col transition-all ${
                        item.is_pinned
                          ? 'border-amber-400 ring-2 ring-amber-400/20'
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="relative aspect-square bg-slate-100 overflow-hidden">
                        <SafeImage
                          src={item.image_url}
                          alt={item.title || `Delivery #${item.id}`}
                          loading="lazy"
                          className={`w-full h-full object-cover ${
                            item.is_visible ? '' : 'opacity-45 grayscale'
                          }`}
                        />

                        {/* Status badges */}
                        <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                          {item.is_pinned && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-bold inline-flex items-center gap-0.5 shadow-xs">
                              <Pin className="w-2.5 h-2.5" />
                              เด่น
                            </span>
                          )}
                          {!item.is_visible && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[10px] font-bold">
                              ซ่อนอยู่
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Quick 3-button Action Bar */}
                      <div className="p-2 bg-slate-50 border-t border-slate-100 grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          title={item.is_pinned ? 'เลิกปักหมุด' : 'ปักหมุดไว้ด้านหน้า'}
                          onClick={() =>
                            void handleQuickPatchDelivery(
                              item,
                              { is_pinned: !item.is_pinned },
                              item.is_pinned ? 'เลิกปักหมุดรูปแล้ว' : 'ปักหมุดรูปไว้ด้านหน้าแล้ว'
                            )
                          }
                          className={`min-h-[38px] rounded-lg border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
                            item.is_pinned
                              ? 'bg-amber-500 text-white border-amber-500'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-300'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          title={item.is_visible ? 'ซ่อนจากหน้าแรก' : 'แสดงบนหน้าแรก'}
                          onClick={() =>
                            void handleQuickPatchDelivery(
                              item,
                              { is_visible: !item.is_visible },
                              item.is_visible ? 'ซ่อนรูปจากหน้าแรกแล้ว' : 'เปิดแสดงรูปบนหน้าแรกแล้ว'
                            )
                          }
                          className={`min-h-[38px] rounded-lg border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
                            item.is_visible
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-600 hover:text-white'
                              : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-900 hover:text-white'
                          }`}
                        >
                          {item.is_visible ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          title="ลบรูปนี้"
                          onClick={() => void handleDeleteDelivery(item)}
                          className="min-h-[38px] rounded-lg bg-white hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
