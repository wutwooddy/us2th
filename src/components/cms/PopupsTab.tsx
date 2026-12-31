'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle,
  Clock,
  Eye,
  Link2,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import ImageUploader from '@/components/cms/ImageUploader';
import EventPopup from '@/components/EventPopup';
import SafeImage from '@/components/SafeImage';
import {
  formatThaiDateTime,
  parsePublishedAtInput,
  toBangkokDateTimeLocalInput,
} from '@/lib/articleUtils';
import {
  addDaysFromBangkokLocal,
  getEventPopupDisplayState,
  getNextBangkokMidnightInfo,
  normalizeAutoCloseSeconds,
  type EventPopupRecord,
} from '@/lib/eventPopupUtils';

interface PopupsTabProps {
  popups: EventPopupRecord[];
  loading: boolean;
  tableMissing: boolean;
  adminPassword: string;
  onRefresh: () => void;
  onToast: (message: string) => void;
}

const AUTO_CLOSE_PRESETS = [
  { value: 0, label: '0 วินาที (ไม่ปิดเอง)' },
  { value: 6, label: '6 วินาที' },
  { value: 8, label: '8 วินาที' },
  { value: 10, label: '10 วินาที' },
];

export default function PopupsTab({
  popups,
  loading,
  tableMissing,
  adminPassword,
  onRefresh,
  onToast,
}: PopupsTabProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Editor form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [message, setMessage] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaUrl, setCtaUrl] = useState('');
  const [startsAtLocal, setStartsAtLocal] = useState('');
  const [endsAtLocal, setEndsAtLocal] = useState('');
  const [autoCloseSeconds, setAutoCloseSeconds] = useState('0');
  const [isActive, setIsActive] = useState(false);

  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Live preview modal state
  const [previewPopup, setPreviewPopup] = useState<EventPopupRecord | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const midnightInfo = useMemo(() => getNextBangkokMidnightInfo(nowMs), [nowMs]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setImageUrl('');
    setMessage('');
    setCtaLabel('');
    setCtaUrl('');
    setStartsAtLocal('');
    setEndsAtLocal('');
    setAutoCloseSeconds('0');
    setIsActive(false);
  };

  const handleStartEdit = (popup: EventPopupRecord) => {
    setFeedback(null);
    setEditingId(popup.id);
    setTitle(popup.title || '');
    setImageUrl(popup.image_url || '');
    setMessage(popup.message || '');
    setCtaLabel(popup.cta_label || '');
    setCtaUrl(popup.cta_url || '');
    setStartsAtLocal(toBangkokDateTimeLocalInput(popup.starts_at));
    setEndsAtLocal(toBangkokDateTimeLocalInput(popup.ends_at));
    setAutoCloseSeconds(String(normalizeAutoCloseSeconds(popup.auto_close_seconds)));
    setIsActive(Boolean(popup.is_active));
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleOpenDraftPreview = () => {
    const parsedStart = parsePublishedAtInput(startsAtLocal);
    const parsedEnd = parsePublishedAtInput(endsAtLocal);

    setPreviewPopup({
      id: editingId || 'cms-draft-preview',
      title: title.trim() || 'ตัวอย่าง Special Event Pop-up',
      image_url: imageUrl.trim() || null,
      message:
        message.trim() ||
        'ข้อความสั้นๆ ใต้รูปจะแสดงในตำแหน่งนี้ คุณสามารถทดสอบปุ่มปิด X, การคลิกพื้นหลัง, ปุ่ม Esc และแถบปิดอัตโนมัติได้เลยครับ',
      cta_label: ctaLabel.trim() || null,
      cta_url: ctaUrl.trim() || null,
      starts_at: parsedStart.value,
      ends_at: parsedEnd.value,
      auto_close_seconds: normalizeAutoCloseSeconds(autoCloseSeconds),
      is_active: true,
      created_at: new Date(nowMs).toISOString(),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      if (!adminPassword) {
        throw new Error('กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนบันทึก');
      }

      const parsedStart = parsePublishedAtInput(startsAtLocal);
      if (parsedStart.error) throw new Error('รูปแบบเวลาเริ่มแสดงไม่ถูกต้อง');

      const parsedEnd = parsePublishedAtInput(endsAtLocal);
      if (parsedEnd.error) throw new Error('รูปแบบเวลาสิ้นสุดไม่ถูกต้อง');

      if (
        parsedStart.value &&
        parsedEnd.value &&
        new Date(parsedEnd.value).getTime() <= new Date(parsedStart.value).getTime()
      ) {
        throw new Error('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มแสดง');
      }

      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch('/api/cms/popups', {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          title: title.trim(),
          image_url: imageUrl.trim() || null,
          message: message.trim() || null,
          cta_label: ctaLabel.trim() || null,
          cta_url: ctaUrl.trim() || null,
          starts_at: parsedStart.value,
          ends_at: parsedEnd.value,
          auto_close_seconds: normalizeAutoCloseSeconds(autoCloseSeconds),
          is_active: isActive,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };

      if (!res.ok || !data.success) {
        throw new Error(data.error || `HTTP ${res.status}: ไม่สามารถบันทึก Pop-up ได้`);
      }

      const msg = editingId
        ? 'อัปเดต Special Event Pop-up และรีเฟรชหน้าแรกเรียบร้อยแล้ว!'
        : 'สร้างแคมเปญ Special Event Pop-up เรียบร้อยแล้ว!';
      setFeedback({ type: 'success', text: msg });
      onToast(msg);
      resetForm();
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก Pop-up',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (popup: EventPopupRecord) => {
    setTogglingId(popup.id);
    try {
      if (!adminPassword) {
        throw new Error('กรุณาเข้าสู่ระบบใหม่ก่อนเปลี่ยนสถานะ');
      }

      const nextActive = !popup.is_active;
      const res = await fetch('/api/cms/popups', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify({
          id: popup.id,
          is_active: nextActive,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ไม่สามารถเปลี่ยนสถานะได้');
      }

      if (editingId === popup.id) {
        setIsActive(nextActive);
      }
      onToast(
        nextActive
          ? `เปิดใช้งาน "${popup.title}" แล้ว (แสดงตามช่วงเวลาที่ตั้งไว้)`
          : `ปิดการแสดงผล "${popup.title}" เรียบร้อยแล้ว`
      );
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (popup: EventPopupRecord) => {
    if (!confirm(`ยืนยันการลบ Pop-up "${popup.title}" ใช่หรือไม่?`)) return;
    setDeletingId(popup.id);
    try {
      if (!adminPassword) {
        throw new Error('กรุณาเข้าสู่ระบบใหม่ก่อนลบรายการ');
      }
      const res = await fetch('/api/cms/popups', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify({ id: popup.id }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ไม่สามารถลบ Pop-up ได้');
      }
      if (editingId === popup.id) resetForm();
      onToast(`ลบ "${popup.title}" เรียบร้อยแล้ว`);
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการลบ');
    } finally {
      setDeletingId(null);
    }
  };

  const scheduleSummary = useMemo(() => {
    const startParsed = parsePublishedAtInput(startsAtLocal);
    const endParsed = parsePublishedAtInput(endsAtLocal);
    return {
      startIso: startParsed.value,
      endIso: endParsed.value,
    };
  }, [startsAtLocal, endsAtLocal]);

  return (
    <div className="space-y-6 text-left">
      {/* Pre-migration Table Notice */}
      {tableMissing && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm">
            <p className="font-bold font-heading">
              ยังไม่ได้สร้างตาราง <code className="font-mono bg-white px-1.5 py-0.5 rounded">landing.event_popups</code> ใน Supabase
            </p>
            <p className="text-amber-800 leading-relaxed">
              กรุณารันคำสั่ง SQL สร้างตารางพร้อม RLS และ <code className="font-mono bg-white px-1 rounded">NOTIFY pgrst, &apos;reload schema&apos;;</code> ใน Supabase SQL Editor ก่อนบันทึกแคมเปญ (คุณสามารถกดปุ่ม Preview เพื่อลองดูดีไซน์การ์ดได้ทันที)
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT (6 cols): Create / Edit Form */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-sm min-w-0">
          <form ref={formRef} onSubmit={handleSave} className="space-y-5 scroll-mt-24">
            <div className="border-b border-slate-100 pb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full mb-1">
                  <Sparkles className="w-3 h-3" />
                  SPECIAL EVENT / HOLIDAY POP-UP
                </span>
                <h2 className="text-lg font-bold text-slate-900 font-heading">
                  {editingId ? 'แก้ไขแคมเปญ Pop-up' : 'สร้าง Pop-up หน้าแรกใหม่'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  แสดงเฉพาะหน้าแรก (/) แบบ 1 ครั้งต่อคนต่อแคมเปญ ตามช่วงเวลาไทยที่กำหนด
                </p>
              </div>

              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setFeedback(null);
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer font-heading"
                >
                  <X className="w-4 h-4" />
                  ยกเลิกแก้ไข
                </button>
              )}
            </div>

            {feedback && (
              <div
                className={`p-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-start gap-2 ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border border-red-200 text-red-700'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {/* Title */}
            <div>
              <label
                htmlFor="popup-title-input"
                className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading"
              >
                ชื่อแคมเปญ / หัวข้อ Pop-up *
              </label>
              <input
                id="popup-title-input"
                type="text"
                required
                placeholder="เช่น สวัสดีปีใหม่ 2027 🎉"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
              />
            </div>

            {/* Card Image Uploader */}
            <ImageUploader
              label="รูปการ์ด Pop-up (อัปโหลดขึ้น Cloudflare R2 หรือวางลิงก์)"
              value={imageUrl}
              onChange={setImageUrl}
              folder="popups"
              adminPassword={adminPassword}
              helperText="แนะนำภาพอัตราส่วน 1:1, 4:5 หรือ 4:3 ชัดๆ (รองรับ JPG, PNG, WebP และ GIF แบบเคลื่อนไหว)"
            />

            {/* Message */}
            <div>
              <label
                htmlFor="popup-message-input"
                className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading"
              >
                ข้อความสั้นๆ ใต้รูป (Optional)
              </label>
              <textarea
                id="popup-message-input"
                rows={3}
                placeholder="เช่น ขอให้ปี 2027 เต็มไปด้วยความสุขและคู่สนีกเกอร์ในฝัน ทีมงาน US2TH พร้อมดูแลทุกออเดอร์ตลอดปีครับ"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl p-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 leading-relaxed font-sans resize-y"
              />
            </div>

            {/* Optional CTA Label & URL */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider font-heading">
                <Link2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>ปุ่มลิงก์ท้ายการ์ด (CTA — Optional)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1 font-heading">
                    ข้อความบนปุ่ม
                  </label>
                  <input
                    type="text"
                    placeholder="เช่น ดูดีลพิเศษปีใหม่"
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    className="w-full min-h-[42px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1 font-heading">
                    ลิงก์ปลายทาง (URL หรือ /path)
                  </label>
                  <input
                    type="text"
                    placeholder="เช่น /#flashsale หรือ https://lin.ee/..."
                    value={ctaUrl}
                    onChange={(e) => setCtaUrl(e.target.value)}
                    className="w-full min-h-[42px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Schedule Window (Bangkok UTC+7) + Shortcuts */}
            <div className="bg-indigo-50/60 border border-indigo-200/80 rounded-2xl p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wider font-heading">
                  <CalendarClock className="w-4 h-4 text-indigo-600" />
                  <span>ช่วงเวลาแสดงผล (เวลาไทย UTC+7)</span>
                </div>
                {(startsAtLocal || endsAtLocal) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStartsAtLocal('');
                      setEndsAtLocal('');
                    }}
                    className="text-[11px] font-bold text-slate-600 hover:text-red-600 underline underline-offset-2 cursor-pointer font-heading"
                  >
                    ล้างช่วงเวลา
                  </button>
                )}
              </div>

              {/* Shortcut Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 mr-0.5">
                  ปุ่มลัด:
                </span>
                <button
                  type="button"
                  onClick={() => setStartsAtLocal(midnightInfo.localValue)}
                  className="min-h-[36px] px-2.5 rounded-lg bg-white hover:bg-indigo-600 text-slate-700 hover:text-white border border-indigo-200 hover:border-indigo-600 text-[11px] font-bold transition-colors cursor-pointer font-heading"
                >
                  เที่ยงคืนนี้ ({midnightInfo.label})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEndsAtLocal(addDaysFromBangkokLocal(startsAtLocal, 3, nowMs))
                  }
                  className="min-h-[36px] px-2.5 rounded-lg bg-white hover:bg-indigo-600 text-slate-700 hover:text-white border border-indigo-200 hover:border-indigo-600 text-[11px] font-bold transition-colors cursor-pointer font-heading"
                >
                  นาน 3 วัน
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStartsAtLocal(midnightInfo.localValue);
                    setEndsAtLocal(
                      addDaysFromBangkokLocal(midnightInfo.localValue, 3, nowMs)
                    );
                  }}
                  className="min-h-[36px] px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition-colors cursor-pointer font-heading"
                >
                  เที่ยงคืนนี้ + นาน 3 วัน
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEndsAtLocal(addDaysFromBangkokLocal(startsAtLocal, 7, nowMs))
                  }
                  className="min-h-[36px] px-2.5 rounded-lg bg-white hover:bg-indigo-600 text-slate-700 hover:text-white border border-indigo-200 hover:border-indigo-600 text-[11px] font-bold transition-colors cursor-pointer font-heading"
                >
                  นาน 7 วัน
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="popup-starts-at"
                    className="block text-[11px] font-bold text-slate-700 mb-1 font-heading"
                  >
                    เริ่มแสดง (Starts At — ว่าง = ทันที)
                  </label>
                  <input
                    id="popup-starts-at"
                    type="datetime-local"
                    value={startsAtLocal}
                    onChange={(e) => setStartsAtLocal(e.target.value)}
                    className="w-full min-h-[42px] bg-white border border-indigo-200 focus:border-indigo-600 rounded-xl px-3 text-xs sm:text-sm text-slate-800 outline-none font-mono font-semibold"
                  />
                </div>

                <div>
                  <label
                    htmlFor="popup-ends-at"
                    className="block text-[11px] font-bold text-slate-700 mb-1 font-heading"
                  >
                    สิ้นสุด (Ends At — ว่าง = ไม่จำกัด)
                  </label>
                  <input
                    id="popup-ends-at"
                    type="datetime-local"
                    value={endsAtLocal}
                    onChange={(e) => setEndsAtLocal(e.target.value)}
                    className="w-full min-h-[42px] bg-white border border-indigo-200 focus:border-indigo-600 rounded-xl px-3 text-xs sm:text-sm text-slate-800 outline-none font-mono font-semibold"
                  />
                </div>
              </div>

              {(scheduleSummary.startIso || scheduleSummary.endIso) && (
                <p className="text-[11px] font-semibold text-indigo-900 bg-white/80 border border-indigo-200/80 rounded-lg px-3 py-1.5">
                  ช่วงเวลาไทย:{' '}
                  {scheduleSummary.startIso
                    ? formatThaiDateTime(scheduleSummary.startIso)
                    : 'เริ่มทันที'}{' '}
                  →{' '}
                  {scheduleSummary.endIso
                    ? formatThaiDateTime(scheduleSummary.endIso)
                    : 'ไม่มีกำหนดสิ้นสุด'}
                </p>
              )}
            </div>

            {/* Auto-Close Seconds + Active Toggle */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <label
                  htmlFor="popup-auto-close"
                  className="text-xs font-bold text-slate-700 uppercase tracking-wider font-heading flex items-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5 text-slate-600" />
                  <span>ปิดอัตโนมัติ (วินาที)</span>
                </label>

                <input
                  id="popup-auto-close"
                  type="number"
                  min={0}
                  max={120}
                  step={1}
                  value={autoCloseSeconds}
                  onChange={(e) => setAutoCloseSeconds(e.target.value)}
                  className="w-full min-h-[42px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none font-mono font-bold"
                />

                <div className="flex flex-wrap gap-1.5">
                  {AUTO_CLOSE_PRESETS.map((preset) => {
                    const active = normalizeAutoCloseSeconds(autoCloseSeconds) === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setAutoCloseSeconds(String(preset.value))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer font-heading ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider font-heading block">
                    สถานะการเปิดใช้งาน (Active)
                  </span>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    หากตั้งเวลาเริ่มในอนาคตและเปิด ON ไว้ ระบบจะเริ่มแสดงอัตโนมัติทันทีเมื่อถึงเวลา
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsActive((v) => !v)}
                  className={`min-h-[44px] w-full px-4 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading ${
                    isActive
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Power className="w-4 h-4" />
                  <span>{isActive ? 'เปิดใช้งาน (ON)' : 'ปิดอยู่ (OFF)'}</span>
                </button>
              </div>
            </div>

            {/* Action Buttons: Preview + Submit */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleOpenDraftPreview}
                className="sm:w-44 min-h-[48px] px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading"
              >
                <Eye className="w-4 h-4 text-emerald-700" />
                <span>Preview</span>
              </button>

              <button
                type="submit"
                disabled={saving}
                className={`flex-1 min-h-[48px] text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer font-heading shadow-md ${
                  editingId
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-5 h-5" />}
                <span>
                  {saving
                    ? 'กำลังบันทึก...'
                    : editingId
                    ? 'อัปเดต Pop-up'
                    : 'บันทึกแคมเปญ Pop-up'}
                </span>
              </button>
            </div>
          </form>
        </div>

        {/* RIGHT (6 cols): Saved Event Popups List */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5 min-w-0">
          <div className="border-b border-slate-100 pb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 font-heading">
                รายการแคมเปญ Pop-up ({popups.length})
              </h2>
              <p className="text-xs text-slate-500">
                หน้าแรกจะแสดงแคมเปญล่าสุดที่เปิดอยู่และตรงกับช่วงเวลาปัจจุบัน (1 ครั้ง/คน)
              </p>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer font-heading"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรช</span>
            </button>
          </div>

          {loading && popups.length === 0 ? (
            <div className="text-center py-12 text-xs font-bold text-slate-400">
              กำลังโหลดรายการ Pop-up...
            </div>
          ) : popups.length === 0 ? (
            <div className="text-center py-12 px-4 text-xs text-slate-500 font-semibold bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-1.5">
              <p>ยังไม่มีแคมเปญ Pop-up ในระบบ</p>
              <p className="text-[11px] text-slate-400 font-normal">
                กรอกข้อมูลด้านซ้ายและกด Preview เพื่อดูหน้าตาการ์ดก่อนเปิดใช้งานได้เลยครับ
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {popups.map((popup) => {
                const state = getEventPopupDisplayState(popup, nowMs);
                const isEditing = editingId === popup.id;
                const isToggling = togglingId === popup.id;
                const isDeleting = deletingId === popup.id;
                const autoSec = normalizeAutoCloseSeconds(popup.auto_close_seconds);

                return (
                  <div
                    key={popup.id}
                    className={`p-4 rounded-2xl border transition-all space-y-3 min-w-0 ${
                      isEditing
                        ? 'bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500/20'
                        : state === 'live'
                        ? 'bg-emerald-50/35 border-emerald-200'
                        : state === 'scheduled'
                        ? 'bg-indigo-50/40 border-indigo-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      {popup.image_url ? (
                        <SafeImage
                          src={popup.image_url}
                          alt={popup.title}
                          loading="lazy"
                          className="w-16 h-16 object-cover rounded-xl border border-slate-200 bg-white shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-400 shrink-0">
                          <Sparkles className="w-6 h-6" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full font-heading inline-flex items-center gap-1 ${
                              state === 'live'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : state === 'scheduled'
                                ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                                : state === 'expired'
                                ? 'bg-red-100 text-red-700 border border-red-200'
                                : 'bg-slate-200 text-slate-700 border border-slate-300'
                            }`}
                          >
                            {state === 'scheduled' && <CalendarClock className="w-3 h-3" />}
                            {state === 'live'
                              ? 'กำลังแสดง (Live)'
                              : state === 'scheduled'
                              ? 'ตั้งเวลาไว้ (Scheduled)'
                              : state === 'expired'
                              ? 'หมดเวลาแล้ว (Expired)'
                              : 'ปิดอยู่ (Inactive)'}
                          </span>

                          <span className="text-[10px] font-mono font-bold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                            {autoSec > 0 ? `ปิดเอง ${autoSec}s` : 'ไม่ปิดเอง'}
                          </span>
                        </div>

                        <h3 className="text-sm font-bold text-slate-900 leading-snug font-heading break-words">
                          {popup.title}
                        </h3>

                        {popup.message && (
                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {popup.message}
                          </p>
                        )}

                        <div className="text-[11px] text-slate-500 space-y-0.5 pt-0.5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>
                              เริ่ม:{' '}
                              <strong className="text-slate-700">
                                {popup.starts_at ? formatThaiDateTime(popup.starts_at) : 'ทันที'}
                              </strong>
                            </span>
                            <span>•</span>
                            <span>
                              สิ้นสุด:{' '}
                              <strong className="text-slate-700">
                                {popup.ends_at ? formatThaiDateTime(popup.ends_at) : 'ไม่จำกัด'}
                              </strong>
                            </span>
                          </div>
                          {popup.cta_label && popup.cta_url && (
                            <div className="text-emerald-700 font-medium truncate">
                              CTA: {popup.cta_label} ({popup.cta_url})
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Row (Touch-Friendly >= 44px) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 border-t border-slate-200/80">
                      <button
                        type="button"
                        disabled={isToggling}
                        onClick={() => void handleToggleActive(popup)}
                        className={`min-h-[44px] px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer font-heading disabled:opacity-50 ${
                          popup.is_active
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                            : 'bg-white hover:bg-emerald-600 text-slate-700 hover:text-white border-slate-200 hover:border-emerald-600'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{isToggling ? '...' : popup.is_active ? 'เปิดอยู่' : 'ปิดอยู่'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPreviewPopup(popup)}
                        className="min-h-[44px] px-2.5 rounded-xl bg-white hover:bg-slate-900 text-slate-800 hover:text-white border border-slate-200 hover:border-slate-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStartEdit(popup)}
                        className={`min-h-[44px] px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer font-heading ${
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
                        disabled={isDeleting}
                        onClick={() => void handleDelete(popup)}
                        className="min-h-[44px] px-2.5 rounded-xl bg-white hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isDeleting ? '...' : 'ลบ'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Live Preview Modal (Exact same EventPopup component shown on /) */}
      <EventPopup
        previewPopup={previewPopup}
        onPreviewClose={() => setPreviewPopup(null)}
      />
    </div>
  );
}
