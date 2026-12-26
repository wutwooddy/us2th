'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  MessageSquareText,
  Clock,
  AlertCircle,
} from 'lucide-react';
import type { NormalizedInquiry } from '@/app/api/cms/inquiries/route';

interface InquiriesTabProps {
  inquiries: NormalizedInquiry[];
  loading: boolean;
  warnings: string[];
  adminPassword: string;
  onRefresh: () => void;
  onToast: (message: string) => void;
}

const STATUS_OPTIONS = [
  { value: 'pending', label: 'รอดำเนินการ', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  { value: 'contacted', label: 'ติดต่อลูกค้าแล้ว', badge: 'bg-blue-100 text-blue-800 border-blue-200' },
  { value: 'quoted', label: 'แจ้งราคาแล้ว', badge: 'bg-purple-100 text-purple-800 border-purple-200' },
  { value: 'closed', label: 'ปิดเคสแล้ว', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
] as const;

function getStatusMeta(status: string) {
  const lower = (status || 'pending').toLowerCase();
  return (
    STATUS_OPTIONS.find((opt) => opt.value === lower) || {
      value: lower,
      label: status || 'รอดำเนินการ',
      badge: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}

function getCategoryLabel(cat: string): string {
  switch (cat.toLowerCase()) {
    case 'sneakers':
      return 'รองเท้าสนีกเกอร์';
    case 'apparel':
      return 'เสื้อผ้าสตรีทแวร์';
    case 'collectibles':
      return 'ของสะสมหายาก';
    case 'others':
      return 'สินค้าทั่วไป';
    default:
      return cat;
  }
}

function extractFirstUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s]+/i);
  return match ? match[0] : null;
}

function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function InquiriesTab({
  inquiries,
  loading,
  warnings,
  adminPassword,
  onRefresh,
  onToast,
}: InquiriesTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: inquiries.length };
    for (const opt of STATUS_OPTIONS) {
      map[opt.value] = 0;
    }
    for (const item of inquiries) {
      const key = (item.status || 'pending').toLowerCase();
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }, [inquiries]);

  const filteredInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((item) => {
      const itemStatus = (item.status || 'pending').toLowerCase();
      if (statusFilter !== 'all' && itemStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.product_details.toLowerCase().includes(q) ||
        item.contact_info.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.customer_name || '').toLowerCase().includes(q)
      );
    });
  }, [inquiries, searchQuery, statusFilter]);

  const handleUpdateStatus = async (item: NormalizedInquiry, nextStatus: string) => {
    const rowKey = `${item.source_table}-${item.id}`;
    setUpdatingKey(rowKey);
    try {
      const res = await fetch('/api/cms/inquiries', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify({
          id: item.id,
          source_table: item.source_table,
          status: nextStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'อัปเดตสถานะไม่สำเร็จ');
      }
      onToast(`อัปเดตสถานะเป็น "${getStatusMeta(nextStatus).label}" แล้ว`);
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'อัปเดตสถานะไม่สำเร็จ');
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleCopyContact = async (item: NormalizedInquiry) => {
    const rowKey = `${item.source_table}-${item.id}`;
    try {
      await navigator.clipboard.writeText(item.contact_info);
      setCopiedId(rowKey);
      onToast('คัดลอกช่องทางติดต่อลูกค้าแล้ว');
      setTimeout(() => setCopiedId((prev) => (prev === rowKey ? null : prev)), 2000);
    } catch {
      onToast('ไม่สามารถคัดลอกได้ กรุณาคัดลอกด้วยตนเอง');
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-8 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 font-heading flex items-center gap-2">
            <MessageSquareText className="w-5 h-5 text-emerald-600" />
            คำขอฝากหาของลูกค้า (Sourcing Inquiries)
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            รายการจากหน้าเว็บฝากหาของ (`landing.sourcing_inquiries` / `landing.inquiries`) สำหรับติดตามและแจ้งราคาลูกค้า
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>รีเฟรชคำขอ</span>
        </button>
      </div>

      {warnings.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl p-3.5 text-xs font-semibold flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div className="break-words">แจ้งเตือนการโหลดข้อมูล: {warnings.join(' | ')}</div>
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อรุ่น ลิงก์สินค้า หรือช่องทางติดต่อลูกค้า..."
            className="w-full min-h-[44px] pl-10 pr-4 bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-heading ${
              statusFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
            }`}
          >
            ทั้งหมด ({counts.all || 0})
          </button>
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-heading ${
                statusFilter === opt.value
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
              }`}
            >
              {opt.label} ({counts[opt.value] || 0})
            </button>
          ))}
        </div>
      </div>

      {/* Inquiries List */}
      {loading ? (
        <div className="text-center py-12 text-xs font-bold text-slate-400">
          กำลังโหลดรายการคำขอฝากหาของ...
        </div>
      ) : filteredInquiries.length === 0 ? (
        <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200 px-4">
          <p className="text-sm font-bold text-slate-600 font-heading">
            ไม่พบรายการคำขอฝากหาของ
          </p>
          <p className="text-xs text-slate-400 mt-1">
            เมื่อลูกค้าส่งแบบฟอร์มฝากหาของจากหน้าเว็บไซต์ รายการจะแสดงที่นี่ทันที
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredInquiries.map((item) => {
            const rowKey = `${item.source_table}-${item.id}`;
            const statusMeta = getStatusMeta(item.status);
            const detectedUrl = item.product_url || extractFirstUrl(item.product_details);
            const isUpdating = updatingKey === rowKey;
            const isCopied = copiedId === rowKey;

            return (
              <div
                key={rowKey}
                className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0"
              >
                <div className="space-y-3 min-w-0">
                  {/* Top metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-900 text-white font-heading">
                        {getCategoryLabel(item.category)}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border font-heading ${statusMeta.badge}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 bg-white border border-slate-200 px-2 py-0.5 rounded">
                        {item.source_table}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 inline-flex items-center gap-1 font-medium">
                      <Clock className="w-3.5 h-3.5" />
                      {formatDateTime(item.created_at)}
                    </span>
                  </div>

                  {/* Product Details */}
                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2 min-w-0">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider font-heading">
                      รายละเอียดสินค้า / ลิงก์ที่ลูกค้าต้องการ
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line break-words font-medium">
                      {item.product_details}
                    </p>
                    {item.budget && (
                      <div className="text-xs text-emerald-700 font-bold">
                        งบประมาณ: {item.budget}
                      </div>
                    )}
                    {detectedUrl && (
                      <a
                        href={detectedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 underline underline-offset-2 break-all"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span>เปิดลิงก์สินค้าที่ลูกค้าแนบ</span>
                      </a>
                    )}
                  </div>

                  {/* Contact Info */}
                  <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold text-emerald-700 uppercase tracking-wider font-heading">
                        ช่องทางติดต่อกลับ{item.customer_name ? ` (${item.customer_name})` : ''}
                      </span>
                      <span className="block text-sm font-bold text-slate-900 break-words mt-0.5">
                        {item.contact_info}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyContact(item)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-white hover:bg-slate-900 text-slate-800 hover:text-white border border-emerald-200 hover:border-slate-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading shrink-0"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>คัดลอกแล้ว</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>คัดลอกติดต่อ</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Status Changer */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-slate-200">
                  <label className="text-xs font-bold text-slate-600 font-heading">
                    เปลี่ยนสถานะการติดตาม:
                  </label>
                  <select
                    value={(item.status || 'pending').toLowerCase()}
                    disabled={isUpdating}
                    onChange={(e) => void handleUpdateStatus(item, e.target.value)}
                    className="min-h-[44px] px-3.5 bg-white border border-slate-300 focus:border-slate-900 rounded-xl text-xs font-bold text-slate-800 outline-none cursor-pointer font-heading w-full sm:w-52 disabled:opacity-50"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
