'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Mail,
  Send,
  RefreshCw,
  Check,
  ChevronUp,
  ChevronDown,
  X,
  Eye,
  Monitor,
  Smartphone,
  Users,
  UserMinus,
  CalendarClock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  Sparkles,
  History,
  ShieldCheck,
} from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import { formatThaiArticleDate, normalizeCategoryTag } from '@/lib/articleUtils';
import {
  buildNewsletterEmailHtml,
  type NewsletterArticleItem,
} from '@/lib/newsletterEmailTemplate';
import type { NewsletterCampaignRecord } from '@/app/api/cms/newsletter/route';

export interface NewsletterTabSummary {
  active: number;
  unsubscribed: number;
  campaignsCount: number;
}

interface NewsletterTabProps {
  adminPassword: string;
  onToast: (message: string) => void;
  onSummaryChange?: (summary: NewsletterTabSummary) => void;
}

interface NewsletterApiResponse {
  success: boolean;
  stats?: {
    active: number;
    unsubscribed: number;
    total: number;
  };
  articles?: NewsletterArticleItem[];
  campaigns?: NewsletterCampaignRecord[];
  subscribersTableMissing?: boolean;
  campaignsTableMissing?: boolean;
  envStatus?: {
    resendConfigured: boolean;
    fromConfigured: boolean;
    fromAddress: string | null;
  };
  error?: string;
}

const DEFAULT_SUBJECT = 'US2TH Weekly Digest — 5 ข่าวสนีกเกอร์เด่นประจำสัปดาห์';
const DEFAULT_INTRO =
  'สรุปข่าวสนีกเกอร์รุ่นเปิดตัวใหม่ ดรอปหายาก และดีลนำเข้าของแท้ 100% ที่ทีมงาน US2TH คัดมาให้คุณในสัปดาห์นี้ครับ';

function formatThaiDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return iso;
  }
}

export default function NewsletterTab({
  adminPassword,
  onToast,
  onSummaryChange,
}: NewsletterTabProps) {
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [stats, setStats] = useState({ active: 0, unsubscribed: 0, total: 0 });
  const [articles, setArticles] = useState<NewsletterArticleItem[]>([]);
  const [campaigns, setCampaigns] = useState<NewsletterCampaignRecord[]>([]);
  const [subscribersTableMissing, setSubscribersTableMissing] = useState(false);
  const [campaignsTableMissing, setCampaignsTableMissing] = useState(false);
  const [envStatus, setEnvStatus] = useState<{
    resendConfigured: boolean;
    fromConfigured: boolean;
    fromAddress: string | null;
  }>({
    resendConfigured: false,
    fromConfigured: false,
    fromAddress: null,
  });

  // Section 1: Article curation & ordering
  const [articleSearch, setArticleSearch] = useState('');
  const [selectedArticleIds, setSelectedArticleIds] = useState<number[]>([]);
  const didAutoSelectRef = useRef(false);

  // Section 2: Subject, intro, and preview mode
  const [subject, setSubject] = useState(DEFAULT_SUBJECT);
  const [introNote, setIntroNote] = useState(DEFAULT_INTRO);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [showPreview, setShowPreview] = useState(true);

  // Section 3: Sending & Scheduling
  const [testEmail, setTestEmail] = useState('');
  const [enableSchedule, setEnableSchedule] = useState(false);
  const [scheduledLocal, setScheduledLocal] = useState('');
  const [sendingMode, setSendingMode] = useState<'test' | 'broadcast' | null>(null);
  const [showBroadcastConfirm, setShowBroadcastConfirm] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
    notice?: string | null;
  } | null>(null);

  const applyNewsletterResponse = useCallback(
    (data: NewsletterApiResponse) => {
      const nextStats = data.stats || { active: 0, unsubscribed: 0, total: 0 };
      const nextArticles = Array.isArray(data.articles) ? data.articles : [];
      const nextCampaigns = Array.isArray(data.campaigns) ? data.campaigns : [];

      setStats(nextStats);
      setArticles(nextArticles);
      setCampaigns(nextCampaigns);
      setSubscribersTableMissing(Boolean(data.subscribersTableMissing));
      setCampaignsTableMissing(Boolean(data.campaignsTableMissing));
      if (data.envStatus) {
        setEnvStatus(data.envStatus);
      }

      onSummaryChange?.({
        active: nextStats.active,
        unsubscribed: nextStats.unsubscribed,
        campaignsCount: nextCampaigns.length,
      });

      if (!didAutoSelectRef.current && nextArticles.length > 0) {
        didAutoSelectRef.current = true;
        setSelectedArticleIds(
          nextArticles.slice(0, Math.min(5, nextArticles.length)).map((a) => a.id)
        );
      }
    },
    [onSummaryChange]
  );

  const fetchNewsletterData = useCallback(async () => {
    if (!adminPassword) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/cms/newsletter', {
        headers: { 'x-admin-password': adminPassword },
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as NewsletterApiResponse;
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ไม่สามารถโหลดข้อมูล Newsletter ได้');
      }
      applyNewsletterResponse(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูล Newsletter ได้');
    } finally {
      setLoading(false);
    }
  }, [adminPassword, applyNewsletterResponse]);

  useEffect(() => {
    if (!adminPassword) return;
    let cancelled = false;

    const loadInitial = async () => {
      try {
        const res = await fetch('/api/cms/newsletter', {
          headers: { 'x-admin-password': adminPassword },
          cache: 'no-store',
        });
        const data = (await res.json().catch(() => ({}))) as NewsletterApiResponse;
        if (cancelled) return;
        if (!res.ok || !data.success) {
          setLoadError(data.error || 'ไม่สามารถโหลดข้อมูล Newsletter ได้');
          return;
        }
        setLoadError(null);
        applyNewsletterResponse(data);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูล Newsletter ได้'
          );
        }
      }
    };

    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [adminPassword, applyNewsletterResponse]);

  const articleById = useMemo(() => {
    return new Map(articles.map((a) => [a.id, a]));
  }, [articles]);

  const selectedArticles = useMemo(() => {
    return selectedArticleIds
      .map((id) => articleById.get(id))
      .filter((a): a is NewsletterArticleItem => Boolean(a));
  }, [selectedArticleIds, articleById]);

  const selectedRankMap = useMemo(() => {
    const map = new Map<number, number>();
    selectedArticleIds.forEach((id, idx) => {
      map.set(id, idx + 1);
    });
    return map;
  }, [selectedArticleIds]);

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    if (!q) return articles;
    return articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        normalizeCategoryTag(a.category).toLowerCase().includes(q) ||
        (a.excerpt || '').toLowerCase().includes(q)
    );
  }, [articles, articleSearch]);

  const previewHtml = useMemo(() => {
    return buildNewsletterEmailHtml({
      subject: subject.trim() || DEFAULT_SUBJECT,
      introNote,
      articles: selectedArticles,
      unsubscribeUrl: 'https://www.us2th.com/unsubscribe?token=preview-sample-token',
    });
  }, [subject, introNote, selectedArticles]);

  const handleToggleArticle = (id: number) => {
    setSelectedArticleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleMoveSelected = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= selectedArticleIds.length) return;
    setSelectedArticleIds((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleSelectLatestN = (count: number) => {
    const ids = articles.slice(0, Math.min(count, articles.length)).map((a) => a.id);
    setSelectedArticleIds(ids);
    if (ids.length > 0) {
      setSubject(`US2TH Weekly Digest — ${ids.length} ข่าวสนีกเกอร์เด่นประจำสัปดาห์`);
    }
  };

  const resolveScheduledIso = (): string | null => {
    if (!enableSchedule || !scheduledLocal.trim()) return null;
    const parsed = new Date(scheduledLocal);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toISOString();
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) {
      setSendFeedback({ type: 'error', text: 'กรุณากรอกหัวข้ออีเมล (Subject) ก่อนส่งทดสอบ' });
      return;
    }
    if (selectedArticles.length === 0) {
      setSendFeedback({ type: 'error', text: 'กรุณาคัดเลือกบทความอย่างน้อย 1 บทความก่อนส่งทดสอบ' });
      return;
    }
    if (!testEmail.trim()) {
      setSendFeedback({ type: 'error', text: 'กรุณากรอกอีเมลแอดมินสำหรับส่งทดสอบ' });
      return;
    }

    setSendingMode('test');
    setSendFeedback(null);
    try {
      const res = await fetch('/api/cms/newsletter/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify({
          mode: 'test',
          subject: subject.trim(),
          introNote: introNote.trim(),
          articleIds: selectedArticles.map((a) => a.id),
          testEmail: testEmail.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ส่งอีเมลทดสอบไม่สำเร็จ');
      }
      const msg = data.message || `ส่งอีเมลทดสอบไปที่ ${testEmail.trim()} สำเร็จแล้ว!`;
      setSendFeedback({ type: 'success', text: msg });
      onToast(msg);
    } catch (err) {
      setSendFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ส่งอีเมลทดสอบไม่สำเร็จ',
      });
    } finally {
      setSendingMode(null);
    }
  };

  const handleConfirmBroadcast = async () => {
    const scheduledAtIso = resolveScheduledIso();
    if (enableSchedule && !scheduledAtIso) {
      setShowBroadcastConfirm(false);
      setSendFeedback({ type: 'error', text: 'กรุณาเลือกวันและเวลาตั้งเวลาส่งให้ถูกต้อง' });
      return;
    }

    setShowBroadcastConfirm(false);
    setSendingMode('broadcast');
    setSendFeedback(null);
    try {
      const res = await fetch('/api/cms/newsletter/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': adminPassword,
        },
        body: JSON.stringify({
          mode: 'broadcast',
          subject: subject.trim(),
          introNote: introNote.trim(),
          articleIds: selectedArticles.map((a) => a.id),
          scheduledAt: scheduledAtIso,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        error?: string;
        campaignLogNotice?: string | null;
      };
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ส่งอีเมลหาสมาชิกทั้งหมดไม่สำเร็จ');
      }
      const msg = data.message || 'ส่ง US2TH Weekly Digest ให้สมาชิกทั้งหมดเรียบร้อยแล้ว!';
      setSendFeedback({
        type: 'success',
        text: msg,
        notice: data.campaignLogNotice || null,
      });
      onToast(msg);
      setEnableSchedule(false);
      setScheduledLocal('');
      void fetchNewsletterData();
    } catch (err) {
      setSendFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ส่งอีเมลหาสมาชิกทั้งหมดไม่สำเร็จ',
      });
    } finally {
      setSendingMode(null);
    }
  };

  const envReady = envStatus.resendConfigured && envStatus.fromConfigured;

  return (
    <div className="space-y-6 text-left">
      {/* ======================================================= */}
      {/* SECTION 4A: STATS & RESEND ENV STATUS BAR               */}
      {/* ======================================================= */}
      <div className="bg-[#FFFFFF] border border-[#E5E2DA] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DA] pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#1A3A2B]">
              <Mail className="w-3.5 h-3.5" />
              <span>US2TH WEEKLY DIGEST STUDIO</span>
            </span>
            <h2 className="text-xl font-bold text-[#111111] font-heading mt-0.5">
              คัดข่าว พรีวิว และส่งอีเมล Newsletter
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border font-sans ${
                envReady
                  ? 'bg-[#EEF2F0] border-[#1A3A2B]/25 text-[#1A3A2B]'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  envReady ? 'bg-[#1A3A2B]' : 'bg-amber-500'
                }`}
              />
              {envReady
                ? `Resend พร้อมส่ง (${envStatus.fromAddress})`
                : 'ยังไม่ได้ตั้งค่า RESEND_API_KEY / NEWSLETTER_FROM'}
            </span>

            <button
              type="button"
              onClick={() => void fetchNewsletterData()}
              disabled={loading}
              className="min-h-[40px] px-3.5 rounded-lg bg-[#FAFAFA] hover:bg-[#F5F4EF] border border-[#E5E2DA] text-[#111111] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรช</span>
            </button>
          </div>
        </div>

        {/* 3 KPI Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#F5F4EF] border border-[#E5E2DA] p-4 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#666666] block">
                ACTIVE SUBSCRIBERS
              </span>
              <p className="text-2xl font-bold text-[#1A3A2B] font-mono mt-1">
                {stats.active.toLocaleString('th-TH')}
              </p>
              <span className="text-xs text-[#666666] font-sans">สมาชิกที่พร้อมรับข่าว</span>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[#1A3A2B] text-white flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="rounded-xl bg-[#FAFAFA] border border-[#E5E2DA] p-4 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#666666] block">
                UNSUBSCRIBED (PDPA)
              </span>
              <p className="text-2xl font-bold text-[#666666] font-mono mt-1">
                {stats.unsubscribed.toLocaleString('th-TH')}
              </p>
              <span className="text-xs text-[#666666] font-sans">ยกเลิกรับข่าวแล้ว (กันส่งซ้ำ)</span>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[#FFFFFF] border border-[#E5E2DA] text-[#666666] flex items-center justify-center shrink-0">
              <UserMinus className="w-5 h-5" />
            </div>
          </div>

          <div className="rounded-xl bg-[#FAFAFA] border border-[#E5E2DA] p-4 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#666666] block">
                CAMPAIGNS SENT
              </span>
              <p className="text-2xl font-bold text-[#111111] font-mono mt-1">
                {campaigns.length.toLocaleString('th-TH')}
              </p>
              <span className="text-xs text-[#666666] font-sans">ฉบับที่บันทึกประวัติ</span>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[#111111] text-white flex items-center justify-center shrink-0">
              <History className="w-5 h-5" />
            </div>
          </div>
        </div>

        {loadError && (
          <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 p-3.5 text-xs sm:text-sm font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {(subscribersTableMissing || campaignsTableMissing) && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 text-amber-900 p-4 text-xs space-y-1">
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>พบตาราง Supabase ที่ยังไม่ได้สร้าง</span>
            </div>
            <p className="leading-relaxed">
              {subscribersTableMissing && (
                <>
                  • ยังไม่มีตาราง <code className="font-mono bg-white px-1 rounded">landing.newsletter_subscribers</code>{' '}
                </>
              )}
              {campaignsTableMissing && (
                <>
                  • ยังไม่มีตาราง <code className="font-mono bg-white px-1 rounded">landing.newsletter_campaigns</code>
                </>
              )}
              — กรุณารันคำสั่ง SQL สร้างตารางใน Supabase SQL Editor ก่อนส่งจริงครับ
            </p>
          </div>
        )}
      </div>

      {/* ======================================================= */}
      {/* MAIN STUDIO: LEFT (CURATE + COMPOSE + SEND) | RIGHT (PREVIEW) */}
      {/* ======================================================= */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (6 cols): Sections 1, 2 (inputs), 3 */}
        <div className="xl:col-span-6 space-y-6 min-w-0">
          {/* SECTION 1: CURATE & ORDER ARTICLES */}
          <div className="bg-[#FFFFFF] border border-[#E5E2DA] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2DA] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#111111] font-heading">
                  1. คัดเลือกบทความสำหรับฉบับนี้
                </h3>
                <p className="text-xs text-[#666666] mt-0.5 font-sans">
                  แนะนำ 3–5 บทความ • ติ๊กเลือกและจัดลำดับข่าวเด่น (#1 จะแสดงเป็น Featured Story)
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#EEF2F0] border border-[#1A3A2B]/20 text-[#1A3A2B] text-xs font-mono font-bold">
                เลือกแล้ว {selectedArticles.length} บทความ
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={articleSearch}
                  onChange={(e) => setArticleSearch(e.target.value)}
                  placeholder="ค้นหาชื่อบทความหรือหมวดหมู่..."
                  className="w-full min-h-[42px] pl-9 pr-3 bg-[#FAFAFA] border border-[#E5E2DA] focus:bg-[#FFFFFF] focus:border-[#1A3A2B] rounded-lg text-sm text-[#111111] placeholder-[#888888] outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSelectLatestN(5)}
                  className="min-h-[42px] px-3 rounded-lg bg-[#F5F4EF] hover:bg-[#EAE7DE] border border-[#E5E2DA] text-[#111111] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer font-heading"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#1A3A2B]" />
                  <span>5 ข่าวล่าสุด</span>
                </button>
                {selectedArticles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedArticleIds([])}
                    className="min-h-[42px] px-3 rounded-lg bg-[#FFFFFF] hover:bg-red-50 border border-[#E5E2DA] hover:border-red-200 text-[#666666] hover:text-red-600 text-xs font-semibold cursor-pointer font-heading"
                  >
                    ล้าง
                  </button>
                )}
              </div>
            </div>

            {/* Selected Order Reorder Box */}
            {selectedArticles.length > 0 && (
              <div className="rounded-xl bg-[#F5F4EF] border border-[#E5E2DA] p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase tracking-wider text-[#1A3A2B]">
                  <span>ลำดับที่จะแสดงในอีเมล ({selectedArticles.length})</span>
                  <span className="text-[#666666] font-sans normal-case font-medium">
                    กด ↑ ↓ เพื่อสลับลำดับ
                  </span>
                </div>
                <div className="space-y-1.5">
                  {selectedArticles.map((art, idx) => (
                    <div
                      key={`sel-${art.id}`}
                      className="flex items-center justify-between gap-2 bg-[#FFFFFF] border border-[#E5E2DA] rounded-lg px-2.5 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                            idx === 0
                              ? 'bg-[#1A3A2B] text-white'
                              : 'bg-[#111111] text-white'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <span className="text-xs font-semibold text-[#111111] truncate font-heading">
                          {art.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveSelected(idx, -1)}
                          aria-label={`เลื่อนบทความที่ ${idx + 1} ขึ้น`}
                          className="w-7 h-7 rounded-md text-[#555555] hover:bg-[#F5F4EF] hover:text-[#1A3A2B] disabled:opacity-25 flex items-center justify-center cursor-pointer"
                        >
                          <ChevronUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedArticles.length - 1}
                          onClick={() => handleMoveSelected(idx, 1)}
                          aria-label={`เลื่อนบทความที่ ${idx + 1} ลง`}
                          className="w-7 h-7 rounded-md text-[#555555] hover:bg-[#F5F4EF] hover:text-[#1A3A2B] disabled:opacity-25 flex items-center justify-center cursor-pointer"
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleArticle(art.id)}
                          aria-label={`นำบทความ ${art.title} ออก`}
                          className="w-7 h-7 rounded-md text-[#888888] hover:bg-red-50 hover:text-red-600 flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Published Articles Picker List */}
            <div className="max-h-[340px] overflow-y-auto pr-1 space-y-2">
              {loading && articles.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#666666]">
                  กำลังโหลดรายการบทความ...
                </div>
              ) : filteredArticles.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#666666] bg-[#FAFAFA] rounded-xl border border-dashed border-[#E5E2DA]">
                  ไม่พบบทความที่เผยแพร่แล้ว
                </div>
              ) : (
                filteredArticles.map((art) => {
                  const rank = selectedRankMap.get(art.id) ?? null;
                  const isSelected = rank !== null;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => handleToggleArticle(art.id)}
                      className={`w-full p-2.5 rounded-xl border flex items-center gap-3 text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#EEF2F0]/60 border-[#1A3A2B] ring-1 ring-[#1A3A2B]/25'
                          : 'bg-[#FAFAFA] border-[#E5E2DA] hover:bg-[#FFFFFF] hover:border-[#111111]/40'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#1A3A2B] border-[#1A3A2B] text-white'
                            : 'bg-[#FFFFFF] border-[#CFCBC0] text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>

                      <div className="w-16 aspect-[4/3] rounded-md overflow-hidden bg-[#FFFFFF] border border-[#E5E2DA] shrink-0">
                        <SafeImage
                          src={art.img_url}
                          alt={art.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <span className="font-mono font-bold uppercase tracking-wider text-[#1A3A2B]">
                            {normalizeCategoryTag(art.category)}
                          </span>
                          <span className="text-[#CCCCCC]">•</span>
                          <span className="text-[#666666] font-sans">
                            {formatThaiArticleDate(art.published_at || art.created_at)}
                          </span>
                          {isSelected && (
                            <span className="ml-auto px-1.5 py-0.5 rounded bg-[#1A3A2B] text-white font-mono font-bold">
                              #{rank}
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-[#111111] line-clamp-1 font-heading">
                          {art.title}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* SECTION 2: SUBJECT & INTRO NOTE */}
          <div className="bg-[#FFFFFF] border border-[#E5E2DA] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="border-b border-[#E5E2DA] pb-3">
              <h3 className="text-base font-bold text-[#111111] font-heading">
                2. หัวข้ออีเมล &amp; ข้อความเปิดฉบับ
              </h3>
              <p className="text-xs text-[#666666] mt-0.5 font-sans">
                แก้ไขแล้วดูผลลัพธ์ใน HTML Email Preview ด้านขวาได้ทันที
              </p>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#111111] uppercase tracking-wider mb-1.5 font-heading">
                  Subject (หัวข้ออีเมล) *
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="เช่น US2TH Weekly Digest — 5 ข่าวสนีกเกอร์เด่นประจำสัปดาห์"
                  className="w-full min-h-[46px] bg-[#FAFAFA] border border-[#E5E2DA] focus:bg-[#FFFFFF] focus:border-[#1A3A2B] rounded-lg px-3.5 text-sm font-semibold text-[#111111] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111111] uppercase tracking-wider mb-1.5 font-heading">
                  Intro Note (ข้อความนำสั้นๆ — Optional)
                </label>
                <textarea
                  rows={3}
                  value={introNote}
                  onChange={(e) => setIntroNote(e.target.value)}
                  placeholder="ข้อความเกริ่นนำก่อนเข้าสู่รายการบทความ..."
                  className="w-full bg-[#FAFAFA] border border-[#E5E2DA] focus:bg-[#FFFFFF] focus:border-[#1A3A2B] rounded-lg p-3.5 text-sm text-[#111111] leading-relaxed outline-none"
                />
              </div>
            </div>
          </div>

          {/* SECTION 3: SEND OPTIONS (TEST, SCHEDULE, BROADCAST) */}
          <div className="bg-[#FFFFFF] border border-[#E5E2DA] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="border-b border-[#E5E2DA] pb-3">
              <h3 className="text-base font-bold text-[#111111] font-heading">
                3. ส่งทดสอบ &amp; ส่งให้สมาชิกทั้งหมด
              </h3>
              <p className="text-xs text-[#666666] mt-0.5 font-sans">
                ทุกอีเมลที่ส่งจริงจะแนบลิงก์ยกเลิกเฉพาะบุคคลและ RFC 8058 One-Click Header ตาม PDPA อัตโนมัติ
              </p>
            </div>

            {sendFeedback && (
              <div
                role={sendFeedback.type === 'error' ? 'alert' : 'status'}
                className={`rounded-xl p-4 text-xs sm:text-sm font-medium space-y-1.5 ${
                  sendFeedback.type === 'success'
                    ? 'bg-[#EEF2F0] border border-[#1A3A2B]/25 text-[#1A3A2B]'
                    : 'bg-red-50 border border-red-200 text-red-700'
                }`}
              >
                <div className="flex items-start gap-2">
                  {sendFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{sendFeedback.text}</span>
                </div>
                {sendFeedback.notice && (
                  <p className="text-xs text-amber-800 pl-6">{sendFeedback.notice}</p>
                )}
              </div>
            )}

            {/* 3A. Test Send */}
            <form
              onSubmit={handleSendTest}
              className="rounded-xl bg-[#FAFAFA] border border-[#E5E2DA] p-4 space-y-2.5"
            >
              <label className="block text-xs font-bold text-[#111111] font-heading">
                ส่งทดสอบให้ฉัน (เช็กหน้าตาใน Inbox จริงก่อนส่ง)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="กรอกอีเมลแอดมิน เช่น you@example.com"
                  className="flex-1 min-w-0 min-h-[44px] bg-[#FFFFFF] border border-[#E5E2DA] focus:border-[#111111] rounded-lg px-3.5 text-sm text-[#111111] outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingMode !== null}
                  className="min-h-[44px] px-4 rounded-lg bg-[#111111] hover:bg-[#2A2A2A] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading shrink-0 tactile-btn"
                >
                  {sendingMode === 'test' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>กำลังส่งทดสอบ...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>ส่งทดสอบให้ฉัน</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* 3B. Optional Schedule */}
            <div className="rounded-xl bg-[#F5F4EF] border border-[#E5E2DA] p-4 space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#111111] font-heading">
                  <CalendarClock className="w-4 h-4 text-[#1A3A2B]" />
                  <span>ตั้งเวลาส่งล่วงหน้า (Resend scheduled_at)</span>
                </span>
                <input
                  type="checkbox"
                  checked={enableSchedule}
                  onChange={(e) => setEnableSchedule(e.target.checked)}
                  className="w-4 h-4 accent-[#1A3A2B] cursor-pointer"
                />
              </label>

              {enableSchedule && (
                <div className="space-y-1.5 pt-1">
                  <input
                    type="datetime-local"
                    value={scheduledLocal}
                    onChange={(e) => setScheduledLocal(e.target.value)}
                    className="w-full min-h-[44px] bg-[#FFFFFF] border border-[#E5E2DA] focus:border-[#1A3A2B] rounded-lg px-3.5 text-sm text-[#111111] font-mono outline-none"
                  />
                  <p className="text-[11px] text-[#666666] font-sans">
                    ตั้งเวลาล่วงหน้าได้สูงสุด 30 วัน ระบบจะแปลงเป็น ISO 8601 และส่งค่า `scheduled_at` ไปที่ Resend API
                  </p>
                </div>
              )}
            </div>

            {/* 3C. Broadcast Trigger */}
            <div className="space-y-2">
              <button
                type="button"
                disabled={
                  sendingMode !== null ||
                  selectedArticles.length === 0 ||
                  !subject.trim() ||
                  stats.active === 0
                }
                onClick={() => setShowBroadcastConfirm(true)}
                className="w-full min-h-[50px] px-5 rounded-lg bg-[#1A3A2B] hover:bg-[#132B20] disabled:opacity-45 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading tracking-wide shadow-sm tactile-btn"
              >
                {sendingMode === 'broadcast' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังส่งอีเมลให้สมาชิกทั้งหมด...</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    <span>
                      {enableSchedule
                        ? `ตั้งเวลาส่งให้สมาชิกทั้งหมด (${stats.active} คน)`
                        : `ส่งให้สมาชิกทั้งหมด (${stats.active} คน)`}
                    </span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-[#666666] flex items-center justify-center gap-1.5 font-sans">
                <ShieldCheck className="w-3.5 h-3.5 text-[#1A3A2B]" />
                <span>ดึงเฉพาะสมาชิกที่ status = &apos;active&apos; เท่านั้น • แนบลิงก์ PDPA Unsubscribe ทุกฉบับ</span>
              </p>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (6 cols): LIVE HTML EMAIL PREVIEW */}
        <div className="xl:col-span-6 bg-[#FFFFFF] border border-[#E5E2DA] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4 min-w-0 xl:sticky xl:top-20">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2DA] pb-3">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#1A3A2B]" />
              <h3 className="text-base font-bold text-[#111111] font-heading">
                HTML Email Preview
              </h3>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border cursor-pointer font-heading ${
                  previewDevice === 'desktop'
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-[#FAFAFA] text-[#555555] border-[#E5E2DA] hover:text-[#111111]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border cursor-pointer font-heading ${
                  previewDevice === 'mobile'
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-[#FAFAFA] text-[#555555] border-[#E5E2DA] hover:text-[#111111]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold bg-[#F5F4EF] hover:bg-[#EAE7DE] border border-[#E5E2DA] text-[#111111] cursor-pointer font-heading"
              >
                {showPreview ? 'ซ่อน' : 'แสดง'}
              </button>
            </div>
          </div>

          {showPreview && (
            <div className="space-y-2.5">
              {/* Mock Email Envelope Header */}
              <div className="rounded-xl bg-[#FAFAFA] border border-[#E5E2DA] px-4 py-3 text-xs space-y-1 font-sans">
                <div className="flex gap-2">
                  <span className="text-[#666666] w-16 shrink-0">From:</span>
                  <span className="font-mono text-[#111111] truncate">
                    {envStatus.fromAddress || 'US2TH Weekly Digest <digest@us2th.com>'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="text-[#666666] w-16 shrink-0">Subject:</span>
                  <span className="font-bold text-[#111111] truncate">
                    {subject.trim() || DEFAULT_SUBJECT}
                  </span>
                </div>
              </div>

              {/* Sandboxed Live HTML Preview */}
              <div className="rounded-xl bg-[#F5F4EF] border border-[#E5E2DA] p-2 sm:p-3 flex justify-center overflow-x-auto">
                <iframe
                  title="ตัวอย่างอีเมล US2TH Weekly Digest"
                  srcDoc={previewHtml}
                  sandbox="allow-popups allow-popups-to-escape-sandbox"
                  className={`bg-[#FAFAFA] border border-[#E5E2DA] rounded-lg transition-all duration-200 ${
                    previewDevice === 'mobile'
                      ? 'w-[375px] h-[680px]'
                      : 'w-full h-[760px]'
                  }`}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ======================================================= */}
      {/* SECTION 4B: CAMPAIGN HISTORY                            */}
      {/* ======================================================= */}
      <div className="bg-[#FFFFFF] border border-[#E5E2DA] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[#E5E2DA] pb-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#1A3A2B]" />
            <h3 className="text-base font-bold text-[#111111] font-heading">
              4. ประวัติฉบับที่เคยส่งแล้ว ({campaigns.length})
            </h3>
          </div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#666666]">
            landing.newsletter_campaigns
          </span>
        </div>

        {campaigns.length === 0 ? (
          <div className="py-10 text-center text-xs sm:text-sm text-[#666666] bg-[#FAFAFA] rounded-xl border border-dashed border-[#E5E2DA]">
            ยังไม่มีประวัติการส่ง Newsletter ในระบบ
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#E5E2DA] text-[11px] font-mono uppercase tracking-wider text-[#666666]">
                  <th className="py-2.5 pr-4">หัวข้อฉบับ (Subject)</th>
                  <th className="py-2.5 px-3 text-center">บทความ</th>
                  <th className="py-2.5 px-3 text-center">ผู้รับ</th>
                  <th className="py-2.5 px-3 text-center">สถานะ</th>
                  <th className="py-2.5 pl-3 text-right">เวลาส่ง / ตั้งเวลา</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2DA]/70">
                {campaigns.map((camp) => {
                  const statusTone =
                    camp.status === 'sent'
                      ? 'bg-[#EEF2F0] text-[#1A3A2B] border-[#1A3A2B]/25'
                      : camp.status === 'scheduled'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : camp.status === 'partial'
                      ? 'bg-amber-50 text-amber-900 border-amber-300'
                      : 'bg-red-50 text-red-700 border-red-200';

                  const statusLabel =
                    camp.status === 'sent'
                      ? 'ส่งแล้ว'
                      : camp.status === 'scheduled'
                      ? 'ตั้งเวลาส่ง'
                      : camp.status === 'partial'
                      ? 'ส่งบางส่วน'
                      : 'ล้มเหลว';

                  return (
                    <tr key={camp.id} className="hover:bg-[#FAFAFA]">
                      <td className="py-3 pr-4 font-semibold text-[#111111] font-heading max-w-[320px] truncate">
                        {camp.subject}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-[#555555]">
                        {Array.isArray(camp.article_ids) ? camp.article_ids.length : 0}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-[#111111]">
                        {camp.recipient_count.toLocaleString('th-TH')}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border font-heading ${statusTone}`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right font-mono text-xs text-[#666666] whitespace-nowrap">
                        {formatThaiDateTime(camp.scheduled_at || camp.sent_at || camp.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Broadcast Confirmation Modal */}
      {showBroadcastConfirm && (
        <div
          onClick={() => setShowBroadcastConfirm(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111111]/65 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#FFFFFF] border border-[#E5E2DA] rounded-2xl p-6 shadow-2xl space-y-5 text-left"
          >
            <div className="space-y-1.5">
              <span className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#1A3A2B]">
                CONFIRM BROADCAST
              </span>
              <h3 className="text-xl font-bold text-[#111111] font-heading">
                ยืนยันการส่ง US2TH Weekly Digest
              </h3>
            </div>

            <div className="rounded-xl bg-[#F5F4EF] border border-[#E5E2DA] p-4 space-y-2 text-xs sm:text-sm font-sans">
              <div className="flex justify-between gap-2">
                <span className="text-[#666666]">หัวข้ออีเมล:</span>
                <span className="font-bold text-[#111111] text-right truncate max-w-[230px]">
                  {subject.trim()}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#666666]">จำนวนบทความ:</span>
                <span className="font-mono font-bold text-[#111111]">
                  {selectedArticles.length} บทความ
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#666666]">ผู้รับทั้งหมด (Active):</span>
                <span className="font-mono font-bold text-[#1A3A2B]">
                  {stats.active.toLocaleString('th-TH')} คน
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#666666]">กำหนดส่ง:</span>
                <span className="font-mono font-semibold text-[#111111]">
                  {enableSchedule && scheduledLocal
                    ? formatThaiDateTime(resolveScheduledIso())
                    : 'ส่งทันที'}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#666666] leading-relaxed font-sans">
              ระบบจะส่งเฉพาะสมาชิกที่มีสถานะ <strong>active</strong> พร้อมแนบลิงก์ยกเลิกเฉพาะบุคคลและ header <code className="font-mono">List-Unsubscribe</code> ตามมาตรฐาน PDPA ครับ
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowBroadcastConfirm(false)}
                className="min-h-[44px] px-4 rounded-lg bg-[#FAFAFA] hover:bg-[#F5F4EF] border border-[#E5E2DA] text-[#111111] text-sm font-semibold cursor-pointer font-heading"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmBroadcast()}
                className="min-h-[44px] px-5 rounded-lg bg-[#1A3A2B] hover:bg-[#132B20] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer font-heading tactile-btn"
              >
                <Send className="w-4 h-4" />
                <span>ยืนยันส่งเลย</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
