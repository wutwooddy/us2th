'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle,
  ExternalLink,
  HardDrive,
  Loader2,
  Plus,
  RefreshCw,
  Ruler,
  Search,
  ShieldAlert,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import { SIZE_CHART_BRANDS } from '@/lib/sizeCharts';
import type { R2MediaItem, R2StorageStatus } from '@/app/api/cms/media/route';

export interface R2StorageSummary {
  bucket: string;
  totalBytes: number;
  quotaBytes: number;
  percentUsed: number;
  status: R2StorageStatus;
  totalFiles: number;
  inUseCount: number;
  unusedCount: number;
  unusedBytes: number;
}

interface R2StoragePanelProps {
  adminPassword: string;
  onToast: (message: string) => void;
  onSummaryChange?: (summary: R2StorageSummary) => void;
}

type MediaFilter = 'all' | 'in_use' | 'unused';
type MediaSort = 'newest' | 'oldest' | 'largest';

function formatBytesDisplay(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const gb = 1024 * 1024 * 1024;
  const mb = 1024 * 1024;
  if (bytes >= gb) return `${(bytes / gb).toFixed(2)} GB`;
  if (bytes >= mb) return `${(bytes / mb).toFixed(bytes >= 100 * mb ? 1 : 2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatThaiTimestamp(iso: string | null): string {
  if (!iso) return 'ไม่ทราบวันที่';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'ไม่ทราบวันที่';
  return d.toLocaleDateString('th-TH', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
  });
}

function getFileNameFromKey(key: string): string {
  const parts = key.split('/');
  return parts[parts.length - 1] || key;
}

export default function R2StoragePanel({
  adminPassword,
  onToast,
  onSummaryChange,
}: R2StoragePanelProps) {
  const confirmTitleId = useId();
  const confirmDialogRef = useRef<HTMLDialogElement>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [crossCheckWarnings, setCrossCheckWarnings] = useState<string[]>([]);
  const [summary, setSummary] = useState<R2StorageSummary | null>(null);
  const [items, setItems] = useState<R2MediaItem[]>([]);

  // Filter, Search & Sort
  const [filter, setFilter] = useState<MediaFilter>('all');
  const [sortBy, setSortBy] = useState<MediaSort>('newest');
  const [searchQuery, setSearchQuery] = useState('');

  // Selection & Safe Delete Confirmation
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [ackInUseRisk, setAckInUseRisk] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Brand Size Charts (`size-charts/<brand-slug>.webp`) management
  const brandChartInputRef = useRef<HTMLInputElement>(null);
  const newBrandChartInputRef = useRef<HTMLInputElement>(null);
  const [targetBrandSlug, setTargetBrandSlug] = useState<string | null>(null);
  const [newBrandSlugInput, setNewBrandSlugInput] = useState('');
  const [uploadingBrandSlug, setUploadingBrandSlug] = useState<string | null>(null);
  const [chartCacheBust, setChartCacheBust] = useState<Record<string, number>>({});
  const [brandChartStatus, setBrandChartStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const fetchMedia = useCallback(async () => {
    if (!adminPassword) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/cms/media', {
        headers: { 'x-admin-password': adminPassword },
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `ไม่สามารถโหลดข้อมูลพื้นที่ R2 ได้ (HTTP ${res.status})`);
      }

      const nextSummary: R2StorageSummary = {
        bucket: String(data.bucket || 'us2th-media'),
        totalBytes: Number(data.totalBytes || 0),
        quotaBytes: Number(data.quotaBytes || 10 * 1024 * 1024 * 1024),
        percentUsed: Number(data.percentUsed || 0),
        status: (data.status as R2StorageStatus) || 'green',
        totalFiles: Number(data.totalFiles || 0),
        inUseCount: Number(data.inUseCount || 0),
        unusedCount: Number(data.unusedCount || 0),
        unusedBytes: Number(data.unusedBytes || 0),
      };

      const nextItems = Array.isArray(data.items) ? (data.items as R2MediaItem[]) : [];
      setSummary(nextSummary);
      setItems(nextItems);
      setCrossCheckWarnings(
        Array.isArray(data.crossCheckWarnings) ? data.crossCheckWarnings : []
      );
      setSelectedKeys((prev) => {
        const validSet = new Set(nextItems.map((i) => i.key));
        return prev.filter((k) => validSet.has(k));
      });
      onSummaryChange?.(nextSummary);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถโหลดคลังภาพ R2 ได้');
    } finally {
      setLoading(false);
    }
  }, [adminPassword, onSummaryChange]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchMedia();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchMedia]);

  // Sync native <dialog> modal open/close
  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    if (confirmOpen && !dialog.open) {
      dialog.showModal();
    } else if (!confirmOpen && dialog.open) {
      dialog.close();
    }
  }, [confirmOpen]);

  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = '';
      setConfirmOpen(false);
      setAckInUseRisk(false);
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, []);

  const filteredAndSortedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (filter === 'in_use' && !item.inUse) return false;
      if (filter === 'unused' && item.inUse) return false;
      if (!q) return true;
      return (
        item.key.toLowerCase().includes(q) ||
        item.folder.toLowerCase().includes(q) ||
        item.usedIn.some((u) => u.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'largest') {
        return b.size - a.size;
      }
      const timeA = a.lastModified ? new Date(a.lastModified).getTime() : 0;
      const timeB = b.lastModified ? new Date(b.lastModified).getTime() : 0;
      if (sortBy === 'oldest') return timeA - timeB;
      return timeB - timeA;
    });
  }, [items, filter, sortBy, searchQuery]);

  const selectedItems = useMemo(() => {
    const keySet = new Set(selectedKeys);
    return items.filter((item) => keySet.has(item.key));
  }, [items, selectedKeys]);

  const selectedInUseItems = useMemo(
    () => selectedItems.filter((item) => item.inUse),
    [selectedItems]
  );

  const selectedTotalBytes = useMemo(
    () => selectedItems.reduce((acc, item) => acc + item.size, 0),
    [selectedItems]
  );

  // Build live view of `size-charts/<brand-slug>.webp` merged with known catalog brands
  const brandSizeChartEntries = useMemo(() => {
    const r2BrandMap = new Map<string, R2MediaItem>();
    for (const item of items) {
      const m = item.key.match(/^size-charts\/([^/]+)\.webp$/i);
      if (m) {
        r2BrandMap.set(m[1].toLowerCase(), item);
      }
    }

    const catalogEntries = SIZE_CHART_BRANDS.map((brand) => {
      const r2Item = r2BrandMap.get(brand.slug) || null;
      return {
        slug: brand.slug as string,
        brandName: brand.brandName,
        r2Key: brand.r2Key,
        existsInR2: Boolean(r2Item),
        r2Item,
        isExtra: false,
      };
    });

    const catalogSlugSet = new Set(SIZE_CHART_BRANDS.map((b) => b.slug as string));
    const extraEntries: typeof catalogEntries = [];
    for (const [slug, r2Item] of r2BrandMap.entries()) {
      if (!catalogSlugSet.has(slug)) {
        extraEntries.push({
          slug,
          brandName: slug
            .split('-')
            .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
            .join(' '),
          r2Key: r2Item.key,
          existsInR2: true,
          r2Item,
          isExtra: true,
        });
      }
    }

    return [...catalogEntries, ...extraEntries];
  }, [items]);

  const customSizeChartsCount = useMemo(
    () => items.filter((i) => i.key.startsWith('size-charts/custom/')).length,
    [items]
  );

  const readyBrandChartsCount = useMemo(
    () => brandSizeChartEntries.filter((e) => e.existsInR2).length,
    [brandSizeChartEntries]
  );

  const sanitizedNewBrandSlug = useMemo(
    () =>
      newBrandSlugInput
        .trim()
        .toLowerCase()
        .replace(/\.webp$/i, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40),
    [newBrandSlugInput]
  );

  const uploadBrandSizeChart = async (brandSlug: string, file: File) => {
    if (!adminPassword || !brandSlug || brandSlug === 'custom') return;
    setUploadingBrandSlug(brandSlug);
    setBrandChartStatus(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('mode', 'brand');
      formData.append('brandSlug', brandSlug);

      const res = await fetch('/api/cms/size-charts/upload', {
        method: 'POST',
        headers: { 'x-admin-password': adminPassword },
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `ไม่สามารถอัปโหลด size-charts/${brandSlug}.webp ได้`);
      }

      setChartCacheBust((prev) => ({ ...prev, [brandSlug]: Date.now() }));
      setBrandChartStatus({
        type: 'success',
        text: `อัปโหลด size-charts/${brandSlug}.webp สำเร็จ (${data.width || '?'}×${data.height || '?'}px, ${formatBytesDisplay(Number(data.size || 0))})`,
      });
      onToast(`อัปโหลดตารางไซส์ ${brandSlug}.webp ขึ้น R2 เรียบร้อยแล้ว`);
      setNewBrandSlugInput('');
      await fetchMedia();
    } catch (err) {
      setBrandChartStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'อัปโหลดตารางไซส์แบรนด์ไม่สำเร็จ',
      });
    } finally {
      setUploadingBrandSlug(null);
      setTargetBrandSlug(null);
      if (brandChartInputRef.current) brandChartInputRef.current.value = '';
      if (newBrandChartInputRef.current) newBrandChartInputRef.current.value = '';
    }
  };

  const toggleSelectKey = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSelectVisibleUnused = () => {
    const unusedVisible = filteredAndSortedItems
      .filter((item) => !item.inUse)
      .map((item) => item.key);
    setSelectedKeys(Array.from(new Set(unusedVisible)));
  };

  const handleDropInUseFromSelection = () => {
    const safeKeys = selectedItems.filter((i) => !i.inUse).map((i) => i.key);
    setSelectedKeys(safeKeys);
    setAckInUseRisk(false);
    if (safeKeys.length === 0) {
      confirmDialogRef.current?.close();
    }
  };

  const handleConfirmDelete = async () => {
    if (selectedKeys.length === 0 || deleting) return;
    if (selectedInUseItems.length > 0 && !ackInUseRisk) return;

    setDeleting(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/cms/media', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify({ keys: selectedKeys }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ไม่สามารถลบไฟล์ที่เลือกได้');
      }

      const freedLabel = formatBytesDisplay(selectedTotalBytes);
      const deletedCount = Number(data.deletedCount || selectedKeys.length);
      confirmDialogRef.current?.close();
      setSelectedKeys([]);
      onToast(`ลบไฟล์ออกจาก R2 สำเร็จ ${deletedCount} ไฟล์ (คืนพื้นที่ ${freedLabel})`);
      await fetchMedia();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างลบไฟล์');
      confirmDialogRef.current?.close();
    } finally {
      setDeleting(false);
    }
  };

  const statusMeta = useMemo(() => {
    const st: R2StorageStatus = summary?.status || 'green';
    if (st === 'red') {
      return {
        label: 'ใกล้เต็มโควตาฟรี (> 85%)',
        badgeClass: 'bg-red-100 text-red-800 border-red-200',
        barClass: 'bg-red-600',
        dotClass: 'bg-red-600',
        ringClass: 'border-red-200 bg-red-50/40',
      };
    }
    if (st === 'yellow') {
      return {
        label: 'เริ่มเยอะ (60% – 85%)',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
        barClass: 'bg-amber-500',
        dotClass: 'bg-amber-500',
        ringClass: 'border-amber-200 bg-amber-50/40',
      };
    }
    return {
      label: 'ปกติ (< 60%)',
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      barClass: 'bg-emerald-600',
      dotClass: 'bg-emerald-500',
      ringClass: 'border-slate-200 bg-white',
    };
  }, [summary]);

  const clampedBarPercent = Math.min(100, Math.max(summary && summary.totalBytes > 0 ? 1.5 : 0, summary?.percentUsed || 0));

  return (
    <div className="space-y-6">
      {/* ======================================================= */}
      {/* STORAGE GAUGE CARD (GREEN / YELLOW / RED)               */}
      {/* ======================================================= */}
      <div className={`border rounded-3xl p-5 sm:p-7 shadow-sm space-y-5 ${statusMeta.ringClass}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-slate-600">
                <HardDrive className="w-4 h-4 text-slate-900" />
                CLOUDFLARE R2 • {summary?.bucket || 'us2th-media'}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border font-heading ${statusMeta.badgeClass}`}
              >
                <span className={`w-2 h-2 rounded-full ${statusMeta.dotClass}`} />
                {statusMeta.label}
              </span>
            </div>

            <h2 className="text-lg sm:text-2xl font-bold text-slate-900 font-heading">
              {summary
                ? `${formatBytesDisplay(summary.totalBytes)} / 10 GB (${summary.percentUsed.toFixed(
                    summary.percentUsed < 1 ? 2 : 1
                  )}%)`
                : 'กำลังตรวจสอบพื้นที่ Cloudflare R2...'}
            </h2>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchMedia()}
            className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shrink-0 self-start sm:self-auto"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'กำลังสแกน R2...' : 'สแกนพื้นที่ใหม่'}</span>
          </button>
        </div>

        {/* Progress Gauge Bar with 60% / 85% Threshold Markers */}
        <div className="space-y-2">
          <div className="relative w-full h-4 bg-slate-200/80 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${statusMeta.barClass}`}
              style={{ width: `${clampedBarPercent}%` }}
            />
            <span
              aria-hidden="true"
              title="เกณฑ์เตือนสีเหลือง 60%"
              className="absolute top-0 bottom-0 left-[60%] w-0.5 bg-amber-500/70"
            />
            <span
              aria-hidden="true"
              title="เกณฑ์เตือนสีแดง 85%"
              className="absolute top-0 bottom-0 left-[85%] w-0.5 bg-red-600/70"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
            <span>0 GB</span>
            <span className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> &lt;60% ปกติ
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" /> 60–85% เริ่มเยอะ
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-red-600" /> &gt;85% ใกล้เต็ม
              </span>
            </span>
            <span>10 GB (Free Tier)</span>
          </div>
        </div>

        {/* Quick Stats Row */}
        {summary && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="bg-slate-50 border border-slate-200/90 rounded-2xl px-4 py-3">
              <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider font-heading">
                ไฟล์ทั้งหมดใน Bucket
              </span>
              <span className="block text-xl font-black text-slate-900 font-mono mt-0.5">
                {summary.totalFiles.toLocaleString()} ไฟล์
              </span>
            </div>

            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl px-4 py-3">
              <span className="block text-[11px] font-bold text-emerald-700 uppercase tracking-wider font-heading">
                กำลังใช้งานอยู่ (In Use)
              </span>
              <span className="block text-xl font-black text-emerald-900 font-mono mt-0.5">
                {summary.inUseCount.toLocaleString()} ไฟล์
              </span>
            </div>

            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl px-4 py-3">
              <span className="block text-[11px] font-bold text-amber-800 uppercase tracking-wider font-heading">
                ไม่ได้ใช้แล้ว / ไฟล์กำพร้า (Unused)
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-xl font-black text-amber-950 font-mono">
                  {summary.unusedCount.toLocaleString()} ไฟล์
                </span>
                <span className="text-xs font-mono font-semibold text-amber-700">
                  ({formatBytesDisplay(summary.unusedBytes)})
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-semibold flex items-start gap-2">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <span className="break-words">{errorMsg}</span>
        </div>
      )}

      {crossCheckWarnings.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            หมายเหตุการ Cross-check ฐานข้อมูล: {crossCheckWarnings.join(' | ')} — กรุณาตรวจสอบก่อนลบไฟล์
          </span>
        </div>
      )}

      {/* ======================================================= */}
      {/* BRAND SIZE CHARTS MANAGER (`size-charts/<brand>.webp`)  */}
      {/* ======================================================= */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-sm space-y-5">
        <input
          ref={brandChartInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && targetBrandSlug) {
              void uploadBrandSizeChart(targetBrandSlug, file);
            }
          }}
        />
        <input
          ref={newBrandChartInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && sanitizedNewBrandSlug && sanitizedNewBrandSlug !== 'custom') {
              void uploadBrandSizeChart(sanitizedNewBrandSlug, file);
            }
          }}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 font-heading inline-flex items-center gap-2">
                <Ruler className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>ตารางไซส์มาตรฐานตามแบรนด์ (size-charts/)</span>
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-mono font-bold">
                พร้อมใช้งาน {readyBrandChartsCount} / {brandSizeChartEntries.length} แบรนด์
              </span>
              {customSizeChartsCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200 text-xs font-mono font-bold">
                  ตารางเฉพาะดีล (custom/): {customSizeChartsCount} ไฟล์
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              อัปโหลดไฟล์รูปภาพเพื่อบันทึกเป็น WebP (&le;1400px, quality 85) ที่ <code className="font-mono text-slate-700">size-charts/&lt;brand-slug&gt;.webp</code> (อัปโหลดทับของเดิมหรือเพิ่มแบรนด์ใหม่ได้ทันที)
            </p>
          </div>
        </div>

        {brandChartStatus && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold flex items-start gap-2 ${
              brandChartStatus.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-200 text-red-700'
            }`}
          >
            {brandChartStatus.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            )}
            <span className="break-words">{brandChartStatus.text}</span>
          </div>
        )}

        {/* Brand Status Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {brandSizeChartEntries.map((entry) => {
            const isUploadingThis = uploadingBrandSlug === entry.slug;
            const bust = chartCacheBust[entry.slug];
            const previewUrl = entry.r2Item
              ? bust
                ? `${entry.r2Item.publicUrl}?v=${bust}`
                : entry.r2Item.publicUrl
              : null;

            return (
              <div
                key={entry.slug}
                className={`rounded-2xl border p-3 flex flex-col justify-between gap-2.5 transition-colors ${
                  entry.existsInR2
                    ? 'bg-white border-emerald-200/90'
                    : 'bg-slate-50/80 border-dashed border-slate-300'
                }`}
              >
                <div className="space-y-2">
                  <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 flex items-center justify-center">
                    {previewUrl ? (
                      <>
                        <SafeImage
                          src={previewUrl}
                          alt={`${entry.brandName} size chart`}
                          loading="lazy"
                          className="w-full h-full object-contain bg-white"
                        />
                        <a
                          href={previewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="เปิดดูรูปตารางไซส์ขนาดเต็ม"
                          className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/65 hover:bg-black text-white flex items-center justify-center transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </>
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-slate-400">
                        <Ruler className="w-5 h-5" />
                        <span className="text-[10px] font-semibold">ยังไม่มีไฟล์</span>
                      </div>
                    )}

                    <span
                      className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold font-heading ${
                        entry.existsInR2
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-100 text-amber-900 border border-amber-300'
                      }`}
                    >
                      {entry.existsInR2 ? 'พร้อมใช้' : 'รออัปโหลด'}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate font-heading">
                      {entry.brandName}
                    </p>
                    <p
                      title={entry.r2Key}
                      className="text-[10px] font-mono text-slate-500 truncate"
                    >
                      {entry.slug}.webp
                      {entry.r2Item ? ` • ${formatBytesDisplay(entry.r2Item.size)}` : ''}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={Boolean(uploadingBrandSlug)}
                  onClick={() => {
                    setTargetBrandSlug(entry.slug);
                    brandChartInputRef.current?.click();
                  }}
                  className={`w-full min-h-[36px] px-2.5 rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 font-heading ${
                    entry.existsInR2
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {isUploadingThis ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>กำลังอัปโหลด...</span>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>{entry.existsInR2 ? 'อัปโหลดทับ' : 'อัปโหลดไฟล์'}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Add / Overwrite Custom Brand Slug Bar */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200/90 p-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="flex-1 min-w-0 space-y-1">
            <label
              htmlFor="new-brand-chart-slug"
              className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider font-heading"
            >
              เพิ่มแบรนด์ใหม่หรืออัปโหลดระบุชื่อไฟล์เอง (&lt;brand-slug&gt;.webp)
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                id="new-brand-chart-slug"
                type="text"
                value={newBrandSlugInput}
                onChange={(e) => setNewBrandSlugInput(e.target.value)}
                disabled={Boolean(uploadingBrandSlug)}
                placeholder="เช่น timberland, keen, crocs, birkenstock, saucony"
                className="flex-1 min-h-[40px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-xs text-slate-800 outline-none font-mono font-semibold"
              />
              <button
                type="button"
                disabled={
                  Boolean(uploadingBrandSlug) ||
                  !sanitizedNewBrandSlug ||
                  sanitizedNewBrandSlug === 'custom'
                }
                onClick={() => newBrandChartInputRef.current?.click()}
                className="min-h-[40px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed font-heading shrink-0"
              >
                {uploadingBrandSlug && uploadingBrandSlug === sanitizedNewBrandSlug ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังอัปโหลด...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>เลือกไฟล์อัปโหลดขึ้น R2</span>
                  </>
                )}
              </button>
            </div>
            {sanitizedNewBrandSlug && sanitizedNewBrandSlug !== 'custom' && (
              <p className="text-[11px] font-mono text-emerald-700 font-semibold">
                ปลายทาง R2: size-charts/{sanitizedNewBrandSlug}.webp (แปลง WebP &le;1400px, q85 อัตโนมัติ)
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ======================================================= */}
      {/* MEDIA BROWSER, FILTERS, SORT & SAFE DELETE              */}
      {/* ======================================================= */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-sm space-y-5">
        {/* Filter + Sort + Search Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          {/* Status Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all' as const, label: `ทั้งหมด (${summary?.totalFiles ?? items.length})` },
                { id: 'in_use' as const, label: `ใช้งานอยู่ (${summary?.inUseCount ?? 0})` },
                { id: 'unused' as const, label: `ไม่ได้ใช้แล้ว / กำพร้า (${summary?.unusedCount ?? 0})` },
              ]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-heading ${
                  filter === f.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Search + Sort */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="ค้นหาชื่อไฟล์ / โฟลเดอร์ / บทความ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[42px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl pl-9 pr-3 text-xs text-slate-800 outline-none font-medium"
              />
            </div>

            <select
              aria-label="เรียงลำดับไฟล์ภาพ"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as MediaSort)}
              className="min-h-[42px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-3 text-xs font-bold text-slate-800 outline-none font-heading"
            >
              <option value="newest">ใหม่ที่สุด → เก่าที่สุด</option>
              <option value="oldest">เก่าที่สุด → ใหม่ที่สุด</option>
              <option value="largest">ขนาดใหญ่ที่สุด → เล็กที่สุด</option>
            </select>
          </div>
        </div>

        {/* Selection & Safe Bulk Delete Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-slate-50 border border-slate-200/80 rounded-2xl p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={filteredAndSortedItems.filter((i) => !i.inUse).length === 0}
              onClick={handleSelectVisibleUnused}
              className="min-h-[38px] px-3 rounded-xl bg-white hover:bg-amber-50 text-amber-900 border border-amber-200 disabled:opacity-40 text-xs font-bold transition-colors cursor-pointer font-heading"
            >
              เลือกไฟล์กำพร้าทั้งหมดในหน้านี้
            </button>

            {selectedKeys.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedKeys([])}
                className="min-h-[38px] px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 text-xs font-bold transition-colors cursor-pointer font-heading"
              >
                ล้างที่เลือก ({selectedKeys.length})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {selectedKeys.length > 0 && (
              <span className="text-xs font-mono font-bold text-slate-600">
                เลือก {selectedKeys.length} ไฟล์ ({formatBytesDisplay(selectedTotalBytes)})
                {selectedInUseItems.length > 0 && (
                  <span className="text-red-600 ml-1.5">
                    • มีไฟล์ใช้งานอยู่ {selectedInUseItems.length} ไฟล์!
                  </span>
                )}
              </span>
            )}

            <button
              type="button"
              disabled={selectedKeys.length === 0 || deleting}
              onClick={() => {
                setAckInUseRisk(false);
                setConfirmOpen(true);
              }}
              className="min-h-[40px] px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading shadow-xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>ลบไฟล์ที่เลือก ({selectedKeys.length})</span>
            </button>
          </div>
        </div>

        {/* File Thumbnail Grid */}
        {loading && items.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-2">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            <span className="text-sm font-bold font-heading">
              กำลังดึงรายการไฟล์จาก Cloudflare R2 และตรวจสอบการใช้งาน...
            </span>
          </div>
        ) : filteredAndSortedItems.length === 0 ? (
          <div className="py-14 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 px-4">
            <p className="text-sm font-bold text-slate-700 font-heading">
              ไม่พบไฟล์ภาพตามเงื่อนไขที่เลือก
            </p>
            <p className="text-xs text-slate-500 mt-1">
              ลองสลับตัวกรองเป็น &ldquo;ทั้งหมด&rdquo; หรือล้างคำค้นหา
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {filteredAndSortedItems.map((item) => {
              const isSelected = selectedKeys.includes(item.key);
              const fileName = getFileNameFromKey(item.key);

              return (
                <div
                  key={item.key}
                  onClick={() => toggleSelectKey(item.key)}
                  className={`group relative rounded-2xl overflow-hidden border transition-all cursor-pointer flex flex-col bg-white ${
                    isSelected
                      ? item.inUse
                        ? 'border-red-500 ring-2 ring-red-500/25'
                        : 'border-emerald-600 ring-2 ring-emerald-500/25'
                      : 'border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {/* Thumbnail */}
                  <div className="relative aspect-[4/3] bg-neutral-50 overflow-hidden border-b border-slate-100">
                    <SafeImage
                      src={item.publicUrl}
                      alt={fileName}
                      loading="lazy"
                      className="block w-full h-full object-cover"
                    />

                    {/* Selection Checkbox Indicator */}
                    <span
                      className={`absolute top-2 left-2 w-6 h-6 rounded-lg border flex items-center justify-center transition-colors shadow-xs ${
                        isSelected
                          ? item.inUse
                            ? 'bg-red-600 border-red-600 text-white'
                            : 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white/90 border-slate-300 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>

                    {/* Status Badge (In Use / Unused) */}
                    <span
                      className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-bold font-heading shadow-xs ${
                        item.inUse
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-100/95 text-amber-900 border border-amber-300/80'
                      }`}
                    >
                      {item.inUse ? 'In Use' : 'Unused'}
                    </span>

                    {/* Folder Pill */}
                    <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px] font-mono font-semibold">
                      {item.folder}
                    </span>

                    {/* Open Original Link */}
                    <a
                      href={item.publicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title="เปิดดูรูปต้นฉบับในแท็บใหม่"
                      className="absolute bottom-2 right-2 w-7 h-7 rounded-lg bg-black/65 hover:bg-black text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  {/* Metadata */}
                  <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5 min-w-0">
                    <div className="min-w-0">
                      <p
                        title={item.key}
                        className="text-[11px] font-semibold text-slate-800 truncate font-mono"
                      >
                        {fileName}
                      </p>
                      <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500 mt-0.5 font-sans">
                        <span className="font-mono font-bold text-slate-700">
                          {formatBytesDisplay(item.size)}
                        </span>
                        <span>{formatThaiTimestamp(item.lastModified)}</span>
                      </div>
                    </div>

                    {item.inUse && item.usedIn.length > 0 ? (
                      <p
                        title={item.usedIn.join('\n')}
                        className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-2 py-1 truncate font-sans"
                      >
                        {item.usedIn[0]}
                        {item.usedIn.length > 1 ? ` (+${item.usedIn.length - 1})` : ''}
                      </p>
                    ) : (
                      <p className="text-[10px] text-amber-800 bg-amber-50/70 border border-amber-100 rounded-lg px-2 py-1 truncate font-sans">
                        ไม่พบการอ้างอิงในโพสต์/ดีล
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ======================================================= */}
      {/* SAFE DELETE CONFIRMATION MODAL (NATIVE <dialog>)        */}
      {/* ======================================================= */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby={confirmTitleId}
        {...({ closedby: 'closerequest' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
        className="open:flex m-auto p-0 bg-transparent border-0 max-w-none max-h-none w-[min(94vw,540px)] flex-col overflow-visible backdrop:bg-black/70 backdrop:backdrop-blur-xs"
      >
        <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden text-left font-sans text-slate-900">
          <div
            className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
              selectedInUseItems.length > 0
                ? 'bg-red-600 text-white border-red-700'
                : 'bg-slate-900 text-white border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {selectedInUseItems.length > 0 ? (
                <ShieldAlert className="w-5 h-5 shrink-0" />
              ) : (
                <Trash2 className="w-5 h-5 text-red-400 shrink-0" />
              )}
              <h1 id={confirmTitleId} className="text-base font-bold !text-white font-heading truncate">
                {selectedInUseItems.length > 0
                  ? 'คำเตือน: มีไฟล์ที่ยังใช้งานอยู่ (In Use)!'
                  : 'ยืนยันการลบไฟล์ออกจาก Cloudflare R2'}
              </h1>
            </div>
            <button
              type="button"
              disabled={deleting}
              onClick={() => confirmDialogRef.current?.close()}
              aria-label="ปิดหน้าต่างยืนยันการลบ"
              className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">
              คุณกำลังจะลบไฟล์ทั้งหมด{' '}
              <strong className="font-mono text-slate-900">{selectedKeys.length} ไฟล์</strong> (คืนพื้นที่{' '}
              <strong className="font-mono text-emerald-700">
                {formatBytesDisplay(selectedTotalBytes)}
              </strong>
              ) ออกจาก Bucket <code className="font-mono text-slate-800">us2th-media</code> อย่างถาวร การลบไม่สามารถย้อนกลับได้
            </p>

            {/* RED WARNING when ANY selected file is currently In Use */}
            {selectedInUseItems.length > 0 && (
              <div className="p-4 rounded-xl bg-red-50 border-2 border-red-300 space-y-3">
                <div className="flex items-start gap-2 text-red-800">
                  <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed space-y-1">
                    <p className="font-bold text-red-900">
                      พบไฟล์ที่ยังถูกอ้างอิงอยู่บนหน้าเว็บ {selectedInUseItems.length} ไฟล์!
                    </p>
                    <p>
                      หากลบไฟล์เหล่านี้ รูปภาพในบทความหรือดีลด้านล่างจะหายไปทันที (เปลี่ยนเป็นภาพ Placeholder):
                    </p>
                  </div>
                </div>

                <ul className="max-h-32 overflow-y-auto space-y-1 text-[11px] text-red-900 bg-white border border-red-200 rounded-lg p-2.5">
                  {selectedInUseItems.map((item) => (
                    <li key={item.key} className="truncate">
                      <span className="font-mono font-bold">{getFileNameFromKey(item.key)}</span>
                      <span className="text-red-700"> — {item.usedIn.join(', ')}</span>
                    </li>
                  ))}
                </ul>

                {selectedItems.length > selectedInUseItems.length && (
                  <button
                    type="button"
                    onClick={handleDropInUseFromSelection}
                    className="w-full min-h-[38px] px-3 rounded-lg bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>
                      ตัดไฟล์ที่ใช้งานอยู่ออก (ลบเฉพาะไฟล์กำพร้า {selectedItems.length - selectedInUseItems.length} ไฟล์)
                    </span>
                  </button>
                )}

                <label className="flex items-start gap-2 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={ackInUseRisk}
                    onChange={(e) => setAckInUseRisk(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-red-600 cursor-pointer shrink-0"
                  />
                  <span className="text-xs font-bold text-red-900">
                    ยืนยันว่าฉันทราบความเสี่ยงและต้องการลบไฟล์ที่ติดป้าย In Use เหล่านี้ด้วย
                  </span>
                </label>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                autoFocus
                disabled={deleting}
                onClick={() => confirmDialogRef.current?.close()}
                className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer font-heading"
              >
                ยกเลิก (เก็บไว้ก่อน)
              </button>

              <button
                type="button"
                disabled={
                  deleting || (selectedInUseItems.length > 0 && !ackInUseRisk)
                }
                onClick={() => void handleConfirmDelete()}
                className="min-h-[44px] px-5 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังลบออกจาก R2...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>ยืนยันลบถาวร ({selectedKeys.length} ไฟล์)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}
