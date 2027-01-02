'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { isPromotionExpired } from '@/lib/promotionUtils';
import {
  ARTICLE_PLACEMENT_OPTIONS,
  formatImageCredit,
  formatThaiArticleDate,
  formatThaiDateTime,
  getArticleDisplayState,
  getArticleEffectiveDate,
  normalizeArticlePlacement,
  normalizeArticleStatus,
  normalizeCategoryTag,
  normalizeSortOrder,
  parsePublishedAtInput,
  toBangkokDateTimeLocalInput,
  type ArticlePlacement,
  type ArticleStatus,
} from '@/lib/articleUtils';
import {
  buildDealFacebookCaption,
  buildArticleFacebookCaption,
  buildQuickFacebookPostCaption,
  buildLineOpenChatCaption,
} from '@/lib/socialCaption';
import {
  parseFacebookPost,
  generateEnglishSlug,
  normalizeTagToken,
} from '@/lib/facebookPostParser';
import type { NormalizedInquiry } from '@/app/api/cms/inquiries/route';
import type { ReviewRecord } from '@/app/api/cms/reviews/route';
import type { DeliveryRecord } from '@/app/api/cms/deliveries/route';
import {
  getEventPopupDisplayState,
  type EventPopupRecord,
} from '@/lib/eventPopupUtils';
import ImageUploader from '@/components/cms/ImageUploader';
import DealGalleryUploader from '@/components/cms/DealGalleryUploader';
import SizeChartUploader from '@/components/cms/SizeChartUploader';
import MultiImageUploader, { type InlineImageLayout } from '@/components/cms/MultiImageUploader';
import MarkdownArticleEditor, {
  type MarkdownArticleEditorHandle,
} from '@/components/cms/MarkdownArticleEditor';
import InquiriesTab from '@/components/cms/InquiriesTab';
import ReviewsTab from '@/components/cms/ReviewsTab';
import NewsletterTab, { type NewsletterTabSummary } from '@/components/cms/NewsletterTab';
import PopupsTab from '@/components/cms/PopupsTab';
import R2StoragePanel, { type R2StorageSummary } from '@/components/cms/R2StoragePanel';
import SafeImage from '@/components/SafeImage';
import Link from 'next/link';
import {
  Lock,
  Trash2,
  Plus,
  Clock,
  CalendarClock,
  ArrowLeft,
  BookOpen,
  Zap,
  LogOut,
  CheckCircle,
  AlertCircle,
  Sparkles,
  RefreshCw,
  Pencil,
  X,
  Save,
  Copy,
  Files,
  Search,
  MessageSquareText,
  ExternalLink,
  Share2,
  Check,
  FileEdit,
  Globe,
  Star,
  Wand2,
  Hash,
  MessageCircle,
  Images,
  HardDrive,
  Mail,
  Loader2,
  Pause,
  Play,
} from 'lucide-react';

interface Promotion {
  id: number;
  title: string;
  deal_price: string;
  original_price: string | null;
  img_url: string | null;
  gallery_urls?: string[] | null;
  show_gallery?: boolean | null;
  gallery_layout?: 'row' | 'circle' | 'square' | null;
  affiliate_url: string | null;
  end_time: string | null;
  is_active: boolean;
  shipping_time: string | null;
  description: string | null;
  sizes: string | null;
  size_chart_url: string | null;
}

interface Article {
  id: number;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string | null;
  category: string | null;
  read_time: string | null;
  img_url: string | null;
  gallery_images?: string[] | null;
  tags?: string[] | null;
  featured: boolean;
  status?: string | null;
  published_at?: string | null;
  model_name?: string | null;
  style_code?: string | null;
  release_date?: string | null;
  retail_price?: string | null;
  show_release_specs?: boolean | null;
  show_image_credit?: boolean | null;
  image_credit?: string | null;
  placement?: ArticlePlacement | string | null;
  sort_order?: number | null;
  created_at: string;
}

interface SavedArticleSnapshot {
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  tags: string[];
  category: string;
  status: ArticleStatus;
  publishedAt?: string | null;
  isScheduled?: boolean;
}

const DEFAULT_SHIPPING_OPTIONS = [
  { value: '✈️ พรีออเดอร์ 20-30 วัน', label: '✈️ พรีออเดอร์ 20-30 วัน (USA/UK/EU)' },
  { value: '✈️ พรีออเดอร์ 15-20 วัน', label: '✈️ พรีออเดอร์ 15-20 วัน (JP/KR/CN)' },
  { value: '📦 พร้อมส่งในไทย 2-5 วัน', label: '📦 พร้อมส่งในไทย 2-5 วัน (สินค้าอยู่ไทย)' },
];

const DEFAULT_ARTICLE_CATEGORIES = [
  'FOOTWEAR',
  'DROP',
  'STREETWEAR',
  'SIZE GUIDE',
  'COLLECTIBLES',
];

function extractErrorMessage(err: unknown): string {
  if (!err) return 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ';
  if (typeof err === 'string') return err;
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'object') {
    const record = err as Record<string, unknown>;
    const primary =
      (typeof record.message === 'string' && record.message.trim()) ||
      (typeof record.error === 'string' && record.error.trim()) ||
      (typeof record.error_description === 'string' && record.error_description.trim());
    const details =
      typeof record.details === 'string' && record.details.trim() ? record.details.trim() : '';
    const hint =
      typeof record.hint === 'string' && record.hint.trim() ? record.hint.trim() : '';
    const code =
      typeof record.code === 'string' && record.code.trim() ? record.code.trim() : '';

    if (primary) {
      const extras = [code ? `code: ${code}` : '', details, hint].filter(Boolean);
      return extras.length > 0 ? `${primary} (${extras.join(' | ')})` : primary;
    }

    try {
      return JSON.stringify(err);
    } catch {
      return String(err);
    }
  }
  return String(err);
}

function formatDealExpiry(endTime: string | null): { label: string; expired: boolean } {
  if (!endTime) {
    return { label: 'ไม่กำหนดเวลาหมดอายุ', expired: false };
  }
  const date = new Date(endTime);
  if (Number.isNaN(date.getTime())) {
    return { label: 'ไม่กำหนดเวลาหมดอายุ', expired: false };
  }
  const expired = isPromotionExpired(endTime);
  const formatted = date.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  return {
    label: expired ? `หมดอายุ ${formatted}` : `ถึง ${formatted}`,
    expired,
  };
}

function computeFutureIsoTime(hours: number): string {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function computeFutureBangkokInputFromMinutes(minutes: number): string {
  return toBangkokDateTimeLocalInput(
    new Date(Date.now() + minutes * 60 * 1000).toISOString()
  );
}

const DEAL_QUICK_TIMER_PRESETS = [
  { label: '+45 นาที', minutes: 45 },
  { label: '+2 ชม.', minutes: 120 },
  { label: '+6 ชม.', minutes: 360 },
  { label: '+12 ชม.', minutes: 720 },
  { label: '+1 วัน', minutes: 1440 },
  { label: '+3 วัน', minutes: 4320 },
] as const;

function computeBangkokSchedulePreset(
  preset: 'plus1h' | 'tomorrow9' | 'tomorrow18'
): string {
  const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
  if (preset === 'plus1h') {
    return toBangkokDateTimeLocalInput(new Date(Date.now() + 60 * 60 * 1000).toISOString());
  }
  const bkkNow = new Date(Date.now() + BANGKOK_OFFSET_MS);
  const targetHour = preset === 'tomorrow9' ? 9 : 18;
  const bkkTomorrowUtcMs = Date.UTC(
    bkkNow.getUTCFullYear(),
    bkkNow.getUTCMonth(),
    bkkNow.getUTCDate() + 1,
    targetHour,
    0,
    0,
    0
  );
  return toBangkokDateTimeLocalInput(new Date(bkkTomorrowUtcMs - BANGKOK_OFFSET_MS).toISOString());
}

export default function Us2thCmsPage() {
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [password, setPassword] = useState('');
  const [storedAdminKey, setStoredAdminKey] = useState('');
  const [authError, setAuthError] = useState('');
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Tabs: 'deals' | 'articles' | 'popups' | 'inquiries' | 'reviews' | 'newsletter' | 'media'
  const [activeTab, setActiveTab] = useState<'deals' | 'articles' | 'popups' | 'inquiries' | 'reviews' | 'newsletter' | 'media'>('deals');
  const [r2Summary, setR2Summary] = useState<R2StorageSummary | null>(null);
  const [newsletterSummary, setNewsletterSummary] = useState<NewsletterTabSummary | null>(null);

  // Toast feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 3000);
  }, []);

  // Supabase lists
  const [deals, setDeals] = useState<Promotion[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [inquiries, setInquiries] = useState<NormalizedInquiry[]>([]);
  const [inquiryWarnings, setInquiryWarnings] = useState<string[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [reviewsTableMissing, setReviewsTableMissing] = useState(false);
  const [deliveries, setDeliveries] = useState<DeliveryRecord[]>([]);
  const [deliveriesTableMissing, setDeliveriesTableMissing] = useState(false);
  const [deliveriesSortOrderMissing, setDeliveriesSortOrderMissing] = useState(false);
  const [popups, setPopups] = useState<EventPopupRecord[]>([]);
  const [popupsTableMissing, setPopupsTableMissing] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [loadingDeliveries, setLoadingDeliveries] = useState(false);
  const [loadingPopups, setLoadingPopups] = useState(false);

  // Search & Filter states
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [dealSearch, setDealSearch] = useState('');
  const [dealFilter, setDealFilter] = useState<'all' | 'active' | 'paused' | 'expired'>('all');
  const [articleSearch, setArticleSearch] = useState('');
  const [articleFilter, setArticleFilter] = useState<'all' | 'published' | 'scheduled' | 'draft'>('all');

  // Action feedback states
  const [quickExtendingId, setQuickExtendingId] = useState<number | null>(null);
  const [togglingDealId, setTogglingDealId] = useState<number | null>(null);
  const [quickPublishingId, setQuickPublishingId] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Form states - Deals
  const [editingDealId, setEditingDealId] = useState<number | null>(null);
  const [editingDealEndTime, setEditingDealEndTime] = useState<string | null>(null);
  const [dealEndTimeInput, setDealEndTimeInput] = useState<string>(() =>
    computeFutureBangkokInputFromMinutes(24 * 60)
  );
  const [dealTitle, setDealTitle] = useState('');
  const [dealPrice, setDealPrice] = useState('');
  const [dealOrigPrice, setDealOrigPrice] = useState('');
  const [dealImgUrl, setDealImgUrl] = useState('');
  const [dealGalleryUrls, setDealGalleryUrls] = useState<string[]>([]);
  const [dealShowGallery, setDealShowGallery] = useState(true);
  const [dealGalleryLayout, setDealGalleryLayout] = useState<'row' | 'circle' | 'square'>('row');
  const [dealAffiliateUrl, setDealAffiliateUrl] = useState('');
  const [dealShippingTime, setDealShippingTime] = useState('✈️ พรีออเดอร์ 20-30 วัน');
  const [dealDescription, setDealDescription] = useState('');
  const [dealSizes, setDealSizes] = useState('');
  const [dealSizeChartUrl, setDealSizeChartUrl] = useState('');
  const [dealSaveLoading, setDealSaveLoading] = useState(false);
  const [dealSuccessMsg, setDealSuccessMsg] = useState('');
  const [dealAiCaption, setDealAiCaption] = useState('');
  const [dealAiParsing, setDealAiParsing] = useState(false);
  const [dealAiStatus, setDealAiStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Form states - Articles
  const [editingArticleId, setEditingArticleId] = useState<number | null>(null);
  const [editingArticleOriginalSlug, setEditingArticleOriginalSlug] = useState<string | null>(null);
  const [fbRawPost, setFbRawPost] = useState('');
  const [artTitle, setArtTitle] = useState('');
  const [artSlug, setArtSlug] = useState('');
  const [artCategory, setArtCategory] = useState('FOOTWEAR');
  const [artStatus, setArtStatus] = useState<ArticleStatus>('published');
  const [artPublishedAt, setArtPublishedAt] = useState('');
  const [artReadTime, setArtReadTime] = useState('5 min read');
  const [artImgUrl, setArtImgUrl] = useState('');
  const [artGalleryImages, setArtGalleryImages] = useState<string[]>([]);
  const [artTags, setArtTags] = useState<string[]>([]);
  const [artTagInput, setArtTagInput] = useState('');
  const [artExcerpt, setArtExcerpt] = useState('');
  const [artContent, setArtContent] = useState('');
  const [artModelName, setArtModelName] = useState('');
  const [artStyleCode, setArtStyleCode] = useState('');
  const [artReleaseDate, setArtReleaseDate] = useState('');
  const [artRetailPrice, setArtRetailPrice] = useState('');
  const [artShowReleaseSpecs, setArtShowReleaseSpecs] = useState(false);
  const [artShowImageCredit, setArtShowImageCredit] = useState(false);
  const [artImageCredit, setArtImageCredit] = useState('');
  const [artPlacement, setArtPlacement] = useState<ArticlePlacement>('standard');
  const [artSortOrder, setArtSortOrder] = useState('0');
  const [artSaveLoading, setArtSaveLoading] = useState(false);
  const [artSuccessMsg, setArtSuccessMsg] = useState('');
  const [lastSavedArticle, setLastSavedArticle] = useState<SavedArticleSnapshot | null>(null);
  const [statusColumnNotice, setStatusColumnNotice] = useState('');

  // AI News Agent state
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiResultMsg, setAiResultMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const dealFormRef = useRef<HTMLFormElement>(null);
  const articleFormRef = useRef<HTMLFormElement>(null);
  const markdownEditorRef = useRef<MarkdownArticleEditorHandle>(null);

  const activeAdminPassword = storedAdminKey || password;

  const fetchInquiries = useCallback(async (adminKeyOverride?: string) => {
    const keyToUse = adminKeyOverride || storedAdminKey || password;
    if (!keyToUse) return;
    setLoadingInquiries(true);
    try {
      const res = await fetch('/api/cms/inquiries', {
        headers: { 'x-admin-password': keyToUse },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
        setInquiryWarnings(Array.isArray(data.warnings) ? data.warnings : []);
      }
    } catch (err) {
      console.error('Error fetching inquiries:', err);
    } finally {
      setLoadingInquiries(false);
    }
  }, [storedAdminKey, password]);

  const fetchReviews = useCallback(async (adminKeyOverride?: string) => {
    const keyToUse = adminKeyOverride || storedAdminKey || password;
    if (!keyToUse) return;
    setLoadingReviews(true);
    try {
      const res = await fetch('/api/cms/reviews', {
        headers: { 'x-admin-password': keyToUse },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setReviewsTableMissing(Boolean(data.tableMissing));
      }
    } catch (err) {
      console.error('Error fetching reviews:', err);
    } finally {
      setLoadingReviews(false);
    }
  }, [storedAdminKey, password]);

  const fetchDeliveries = useCallback(async (adminKeyOverride?: string) => {
    const keyToUse = adminKeyOverride || storedAdminKey || password;
    if (!keyToUse) return;
    setLoadingDeliveries(true);
    try {
      const res = await fetch('/api/cms/deliveries', {
        headers: { 'x-admin-password': keyToUse },
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDeliveries(Array.isArray(data.deliveries) ? data.deliveries : []);
        setDeliveriesTableMissing(Boolean(data.tableMissing));
        setDeliveriesSortOrderMissing(Boolean(data.sortOrderColumnMissing));
      }
    } catch (err) {
      console.error('Error fetching deliveries:', err);
    } finally {
      setLoadingDeliveries(false);
    }
  }, [storedAdminKey, password]);

  const fetchPopups = useCallback(async (adminKeyOverride?: string) => {
    const keyToUse = adminKeyOverride || storedAdminKey || password;
    if (!keyToUse) return;
    setLoadingPopups(true);
    try {
      const res = await fetch('/api/cms/popups', {
        headers: { 'x-admin-password': keyToUse },
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setPopups(Array.isArray(data.popups) ? (data.popups as EventPopupRecord[]) : []);
        setPopupsTableMissing(Boolean(data.tableMissing));
      }
    } catch (err) {
      console.error('Error fetching event popups:', err);
    } finally {
      setLoadingPopups(false);
    }
  }, [storedAdminKey, password]);

  const fetchData = useCallback(async (adminKeyOverride?: string) => {
    const keyToUse = adminKeyOverride || storedAdminKey || password;
    if (!keyToUse) return;
    setLoadingList(true);
    try {
      const [dealsRes, articlesRes] = await Promise.all([
        fetch('/api/cms/promotions', {
          headers: { 'x-admin-password': keyToUse },
          cache: 'no-store',
        }),
        fetch('/api/cms/articles', {
          headers: { 'x-admin-password': keyToUse },
          cache: 'no-store',
        }),
      ]);

      const [dealsJson, articlesJson] = await Promise.all([
        dealsRes.json().catch(() => ({})),
        articlesRes.json().catch(() => ({})),
      ]);

      if (dealsRes.ok && dealsJson.success && Array.isArray(dealsJson.promotions)) {
        setDeals(dealsJson.promotions as Promotion[]);
      } else if (!dealsRes.ok) {
        console.error('Error fetching promotions:', dealsJson.error || dealsRes.status);
      }

      if (articlesRes.ok && articlesJson.success && Array.isArray(articlesJson.articles)) {
        setArticles(articlesJson.articles as Article[]);
      } else if (!articlesRes.ok) {
        console.error('Error fetching articles:', articlesJson.error || articlesRes.status);
      }
    } catch (err) {
      console.error('Error fetching CMS data:', err);
    } finally {
      setLoadingList(false);
    }
    void fetchInquiries(adminKeyOverride);
    void fetchReviews(adminKeyOverride);
    void fetchDeliveries(adminKeyOverride);
    void fetchPopups(adminKeyOverride);
  }, [storedAdminKey, password, fetchInquiries, fetchReviews, fetchDeliveries, fetchPopups]);

  const hasRestoredSessionRef = useRef(false);

  useEffect(() => {
    if (hasRestoredSessionRef.current) return;
    hasRestoredSessionRef.current = true;
    const timer = window.setTimeout(() => {
      const session = sessionStorage.getItem('us2th_admin_session');
      const savedKey = sessionStorage.getItem('us2th_admin_key') || '';
      if (session === 'authorized') {
        setIsAuthorized(true);
        setStoredAdminKey(savedKey);
        void fetchData(savedKey);
      }
      setCheckingAuth(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchData]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const resetDealForm = () => {
    setEditingDealId(null);
    setEditingDealEndTime(null);
    setDealEndTimeInput(computeFutureBangkokInputFromMinutes(24 * 60));
    setDealTitle('');
    setDealPrice('');
    setDealOrigPrice('');
    setDealImgUrl('');
    setDealGalleryUrls([]);
    setDealShowGallery(true);
    setDealGalleryLayout('row');
    setDealAffiliateUrl('');
    setDealShippingTime('✈️ พรีออเดอร์ 20-30 วัน');
    setDealDescription('');
    setDealSizes('');
    setDealSizeChartUrl('');
    setDealAiCaption('');
    setDealAiStatus(null);
  };

  const resetArticleForm = () => {
    setEditingArticleId(null);
    setEditingArticleOriginalSlug(null);
    setFbRawPost('');
    setArtTitle('');
    setArtSlug('');
    setArtCategory('FOOTWEAR');
    setArtStatus('published');
    setArtPublishedAt('');
    setArtReadTime('5 min read');
    setArtImgUrl('');
    setArtGalleryImages([]);
    setArtTags([]);
    setArtTagInput('');
    setArtExcerpt('');
    setArtContent('');
    setArtModelName('');
    setArtStyleCode('');
    setArtReleaseDate('');
    setArtRetailPrice('');
    setArtShowReleaseSpecs(false);
    setArtShowImageCredit(false);
    setArtImageCredit('');
    setArtPlacement('standard');
    setArtSortOrder('0');
  };

  const handleGalleryImagesChange = (nextUrls: string[]) => {
    const cleaned = Array.from(
      new Set(nextUrls.map((u) => u.trim()).filter(Boolean))
    );
    setArtGalleryImages(cleaned);
    setArtImgUrl(cleaned[0] || '');
  };

  const handleInsertGalleryImage = (url: string, layout: InlineImageLayout) => {
    const snippet = `![image|${layout}](${url})`;
    if (markdownEditorRef.current) {
      markdownEditorRef.current.insertBlockAtCursor(snippet);
    } else {
      setArtContent((prev) => (prev.trim() ? `${prev.trimEnd()}\n\n${snippet}\n\n` : `${snippet}\n\n`));
    }
    const labelMap: Record<InlineImageLayout, string> = {
      full: 'เต็มความกว้าง',
      left: 'ลอยชิดซ้าย',
      right: 'ลอยชิดขวา',
    };
    showToast(`แทรกรูปแบบ${labelMap[layout]}ลงในเนื้อหาแล้ว!`);
  };

  const handleConvertFacebookPost = () => {
    if (!fbRawPost.trim()) {
      showToast('กรุณาวางข้อความจากโพสต์ Facebook ก่อนกดแปลง');
      return;
    }

    const parsed = parseFacebookPost(fbRawPost);
    if (!parsed.title) {
      showToast('ไม่พบหัวข้อในข้อความที่วาง กรุณาตรวจสอบอีกครั้ง');
      return;
    }

    setArtTitle(parsed.title);
    setArtSlug(parsed.slug);
    setArtTags(parsed.tags);
    setArtContent(parsed.content || parsed.title);
    setArtExcerpt(parsed.excerpt);
    setArtStatus('published');

    // Estimate read time based on Thai/English character count
    const charCount = (parsed.content || parsed.title).length;
    const estMinutes = Math.max(1, Math.min(10, Math.ceil(charCount / 750)));
    setArtReadTime(`${estMinutes} min read`);

    showToast(
      `แปลงโพสต์ Facebook สำเร็จ! ดึงหัวข้อ, slug (${parsed.slug}) และ ${parsed.tags.length} แท็กเรียบร้อย`
    );
  };

  const handleAddManualTag = () => {
    const cleaned = normalizeTagToken(artTagInput);
    if (!cleaned) return;
    if (!artTags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setArtTags((prev) => [...prev, cleaned]);
    }
    setArtTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setArtTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        sessionStorage.setItem('us2th_admin_session', 'authorized');
        sessionStorage.setItem('us2th_admin_key', password);
        setStoredAdminKey(password);
        setIsAuthorized(true);
        void fetchData(password);
      } else {
        setAuthError('รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
      }
    } catch {
      setAuthError('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('us2th_admin_session');
    sessionStorage.removeItem('us2th_admin_key');
    setStoredAdminKey('');
    setIsAuthorized(false);
    setPassword('');
  };

  // --- DEALS HANDLERS ---
  const handleParseDealCaption = async () => {
    const trimmed = dealAiCaption.trim();
    if (!trimmed) {
      setDealAiStatus({
        type: 'error',
        text: 'กรุณาวางข้อความแคปชั่นจากโพสต์ Facebook ก่อนกดวิเคราะห์ด้วย AI',
      });
      return;
    }

    if (!activeAdminPassword) {
      setDealAiStatus({
        type: 'error',
        text: 'กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนใช้งาน AI',
      });
      return;
    }

    setDealAiParsing(true);
    setDealAiStatus(null);
    setDealSuccessMsg('');

    try {
      const res = await fetch('/api/cms/parse-deal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': activeAdminPassword,
        },
        body: JSON.stringify({ postText: trimmed }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.data) {
        const errDetail = json.details ? ` (${json.details})` : '';
        throw new Error(
          (json.error || `HTTP ${res.status}: ไม่สามารถวิเคราะห์แคปชั่นด้วย AI ได้`) + errDetail
        );
      }

      const parsed = json.data as {
        title?: string;
        deal_price?: string;
        original_price?: string;
        description?: string;
        sizes?: string;
        shipping_type?: string;
        size_chart_url?: string;
      };

      // Populate form state as Draft only (do not save to DB automatically)
      if (parsed.title) setDealTitle(parsed.title);
      if (parsed.deal_price) setDealPrice(parsed.deal_price);
      setDealOrigPrice(parsed.original_price || '');
      setDealDescription(parsed.description || '');
      setDealSizes(parsed.sizes || '');
      if (parsed.shipping_type) setDealShippingTime(parsed.shipping_type);
      setDealSizeChartUrl(parsed.size_chart_url || '');

      setDealAiStatus({
        type: 'success',
        text: 'AI แยกฟิลด์เติมลงฟอร์มเรียบร้อยแล้ว (Draft — ยังไม่บันทึกลงฐานข้อมูล) กรุณาตรวจแก้ข้อมูลก่อนกดบันทึกดีล',
      });
      showToast('เติมข้อมูลดีลจากแคปชั่น FB ลงฟอร์ม (Draft) แล้ว');
    } catch (err) {
      setDealAiStatus({
        type: 'error',
        text: extractErrorMessage(err),
      });
    } finally {
      setDealAiParsing(false);
    }
  };

  const handleStartEditDeal = (deal: Promotion) => {
    setActiveTab('deals');
    setDealSuccessMsg('');
    setDealAiStatus(null);
    setEditingDealId(deal.id);
    setEditingDealEndTime(deal.end_time || null);
    setDealEndTimeInput(
      deal.end_time
        ? toBangkokDateTimeLocalInput(deal.end_time)
        : computeFutureBangkokInputFromMinutes(24 * 60)
    );
    setDealTitle(deal.title || '');
    setDealPrice((deal.deal_price || '').replace(/^฿/, '').trim());
    setDealOrigPrice((deal.original_price || '').replace(/^฿/, '').trim());
    setDealImgUrl(deal.img_url || '');
    setDealGalleryUrls(Array.isArray(deal.gallery_urls) ? deal.gallery_urls : []);
    setDealShowGallery(deal.show_gallery !== false);
    setDealGalleryLayout(
      deal.gallery_layout === 'circle' || deal.gallery_layout === 'square'
        ? deal.gallery_layout
        : 'row'
    );
    setDealAffiliateUrl(deal.affiliate_url || '');
    setDealDescription(deal.description || '');
    setDealSizes(deal.sizes || '');
    setDealSizeChartUrl(deal.size_chart_url || '');
    setDealShippingTime(deal.shipping_time || '✈️ พรีออเดอร์ 20-30 วัน');
    setTimeout(() => {
      dealFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleDuplicateDeal = (deal: Promotion) => {
    setActiveTab('deals');
    setDealSuccessMsg('');
    setEditingDealId(null);
    setEditingDealEndTime(null);
    setDealEndTimeInput(computeFutureBangkokInputFromMinutes(24 * 60));
    setDealTitle(`${deal.title} (สำเนา)`);
    setDealPrice((deal.deal_price || '').replace(/^฿/, '').trim());
    setDealOrigPrice((deal.original_price || '').replace(/^฿/, '').trim());
    setDealImgUrl(deal.img_url || '');
    setDealGalleryUrls(Array.isArray(deal.gallery_urls) ? deal.gallery_urls : []);
    setDealShowGallery(deal.show_gallery !== false);
    setDealGalleryLayout(
      deal.gallery_layout === 'circle' || deal.gallery_layout === 'square'
        ? deal.gallery_layout
        : 'row'
    );
    setDealAffiliateUrl(deal.affiliate_url || '');
    setDealDescription(deal.description || '');
    setDealSizes(deal.sizes || '');
    setDealSizeChartUrl(deal.size_chart_url || '');
    setDealShippingTime(deal.shipping_time || '✈️ พรีออเดอร์ 20-30 วัน');
    showToast('คัดลอกข้อมูลดีลลงฟอร์มแล้ว ปรับแก้และกดบันทึกได้เลย');
    setTimeout(() => {
      dealFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleToggleDealActive = async (deal: Promotion) => {
    const nextActive = !deal.is_active;
    setTogglingDealId(deal.id);
    try {
      if (!activeAdminPassword) {
        throw new Error('กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนเปลี่ยนสถานะดีล');
      }

      const res = await fetch('/api/cms/promotions', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': activeAdminPassword,
        },
        body: JSON.stringify({
          id: deal.id,
          is_active: nextActive,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `HTTP ${res.status}: ไม่สามารถเปลี่ยนสถานะดีลได้`);
      }

      // Optimistic local state update so tab counter & badge reflect immediately
      setDeals((prev) =>
        prev.map((d) => (d.id === deal.id ? { ...d, is_active: nextActive } : d))
      );

      if (nextActive) {
        const isAlreadyExpired = isPromotionExpired(deal.end_time);
        showToast(
          isAlreadyExpired
            ? `เปิดใช้งาน "${deal.title}" แล้ว (ดีลนี้หมดเวลาแล้ว กดต่อเวลาด่วนเพื่อให้แสดงบนหน้าแรก)`
            : `เปิดขายดีล "${deal.title}" อีกครั้งแล้ว — แสดงบนหน้าแรกทันที`
        );
      } else {
        showToast(`พักดีล "${deal.title}" ชั่วคราวแล้ว — ซ่อนจากหน้าแรกทันที (ไม่ลบข้อมูล/รูป)`);
      }

      await fetchData();
    } catch (err) {
      alert(`Error toggling deal status: ${extractErrorMessage(err)}`);
    } finally {
      setTogglingDealId(null);
    }
  };

  const handleQuickExtendDeal = async (deal: Promotion, hours: number, label: string) => {
    setQuickExtendingId(deal.id);
    try {
      if (!activeAdminPassword) {
        throw new Error('กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนต่อเวลาดีล');
      }
      const nextEndTime = computeFutureIsoTime(hours);
      const res = await fetch('/api/cms/promotions', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': activeAdminPassword,
        },
        body: JSON.stringify({
          id: deal.id,
          end_time: nextEndTime,
          is_active: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `HTTP ${res.status}: ไม่สามารถต่อเวลาดีลได้`);
      }
      showToast(`ต่อเวลา "${deal.title}" (${label}) สำเร็จแล้ว`);
      await fetchData();
    } catch (err) {
      alert(`Error extending deal: ${extractErrorMessage(err)}`);
    } finally {
      setQuickExtendingId(null);
    }
  };

  const handleSaveDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setDealSaveLoading(true);
    setDealSuccessMsg('');
    try {
      if (!activeAdminPassword) {
        throw new Error('กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนบันทึกดีล');
      }

      const normalizedPrice = dealPrice.trim().startsWith('฿')
        ? dealPrice.trim()
        : `฿${dealPrice.trim()}`;
      const normalizedOrigPrice = dealOrigPrice.trim()
        ? dealOrigPrice.trim().startsWith('฿')
          ? dealOrigPrice.trim()
          : `฿${dealOrigPrice.trim()}`
        : null;

      const parsedEndTime = parsePublishedAtInput(dealEndTimeInput);
      if (parsedEndTime.error) {
        throw new Error(`วัน-เวลาสิ้นสุดดีลไม่ถูกต้อง: ${parsedEndTime.error}`);
      }
      const resolvedEndTime =
        parsedEndTime.value ||
        (editingDealId !== null ? editingDealEndTime : computeFutureIsoTime(24));

      if (editingDealId !== null) {
        const res = await fetch('/api/cms/promotions', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-password': activeAdminPassword,
          },
          body: JSON.stringify({
            id: editingDealId,
            title: dealTitle.trim(),
            deal_price: normalizedPrice,
            original_price: normalizedOrigPrice,
            img_url: dealImgUrl.trim() || null,
            gallery_urls: dealGalleryUrls,
            show_gallery: dealShowGallery,
            gallery_layout: dealGalleryLayout,
            affiliate_url: dealAffiliateUrl.trim() || null,
            end_time: resolvedEndTime,
            is_active: true,
            shipping_time: dealShippingTime,
            description: dealDescription.trim() || null,
            sizes: dealSizes.trim() || null,
            size_chart_url: dealSizeChartUrl.trim() || null,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.error || `HTTP ${res.status}: ไม่สามารถอัปเดตดีลได้`);
        }

        const missingCols = [
          data.galleryUrlsColumnMissing ? 'gallery_urls' : '',
          data.showGalleryColumnMissing ? 'show_gallery' : '',
          data.galleryLayoutColumnMissing ? 'gallery_layout' : '',
        ].filter(Boolean);
        setDealSuccessMsg(
          missingCols.length > 0
            ? `อัปเดตข้อมูลดีลและรีเฟรชหน้าแรกสำเร็จแล้ว! (หมายเหตุ: ยังไม่มีคอลัมน์ ${missingCols.join(', ')} ใน Supabase — กรุณารัน SQL เพิ่มคอลัมน์)`
            : 'อัปเดตข้อมูลดีลและรีเฟรชหน้าแรกสำเร็จแล้ว!'
        );
        resetDealForm();
        await fetchData();
      } else {
        const res = await fetch('/api/cms/promotions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-password': activeAdminPassword,
          },
          body: JSON.stringify({
            title: dealTitle.trim(),
            deal_price: normalizedPrice,
            original_price: normalizedOrigPrice,
            img_url: dealImgUrl.trim() || null,
            gallery_urls: dealGalleryUrls,
            show_gallery: dealShowGallery,
            gallery_layout: dealGalleryLayout,
            affiliate_url: dealAffiliateUrl.trim() || null,
            end_time: resolvedEndTime,
            is_active: true,
            shipping_time: dealShippingTime,
            description: dealDescription.trim() || null,
            sizes: dealSizes.trim() || null,
            size_chart_url: dealSizeChartUrl.trim() || null,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.error || `HTTP ${res.status}: ไม่สามารถสร้างดีลได้`);
        }

        const missingCols = [
          data.galleryUrlsColumnMissing ? 'gallery_urls' : '',
          data.showGalleryColumnMissing ? 'show_gallery' : '',
          data.galleryLayoutColumnMissing ? 'gallery_layout' : '',
        ].filter(Boolean);
        setDealSuccessMsg(
          missingCols.length > 0
            ? `บันทึกโปรโมชั่นด่วนสำเร็จแล้ว! (หมายเหตุ: ยังไม่มีคอลัมน์ ${missingCols.join(', ')} ใน Supabase — กรุณารัน SQL เพิ่มคอลัมน์)`
            : 'บันทึกโปรโมชั่นด่วนและเผยแพร่ขึ้นหน้าแรกสำเร็จแล้ว!'
        );
        resetDealForm();
        await fetchData();
      }
    } catch (err) {
      alert(`Error saving promotion: ${extractErrorMessage(err)}`);
    } finally {
      setDealSaveLoading(false);
    }
  };

  const handleDeleteDeal = async (id: number) => {
    if (!confirm('ยืนยันที่จะลบโปรโมชั่นนี้ใช่หรือไม่?')) return;
    try {
      if (!activeAdminPassword) {
        throw new Error('กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนลบดีล');
      }

      const res = await fetch('/api/cms/promotions', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': activeAdminPassword,
        },
        body: JSON.stringify({ id }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `HTTP ${res.status}: ไม่สามารถลบดีลได้`);
      }

      if (editingDealId === id) resetDealForm();
      showToast('ลบรายการดีลและรีเฟรชหน้าแรกเรียบร้อยแล้ว');
      await fetchData();
    } catch (err) {
      alert(`Error deleting deal: ${extractErrorMessage(err)}`);
    }
  };

  // --- ARTICLES HANDLERS ---
  const handleStartEditArticle = (art: Article) => {
    setActiveTab('articles');
    setArtSuccessMsg('');
    setLastSavedArticle(null);
    setStatusColumnNotice('');
    setEditingArticleId(art.id);
    setEditingArticleOriginalSlug(art.slug);
    setFbRawPost('');
    setArtTitle(art.title || '');
    setArtSlug(art.slug || '');
    setArtCategory(normalizeCategoryTag(art.category));
    setArtStatus(normalizeArticleStatus(art.status));
    setArtPublishedAt(toBangkokDateTimeLocalInput(art.published_at));
    setArtReadTime(art.read_time || '5 min read');

    const combinedGallery: string[] = [];
    if (Array.isArray(art.gallery_images)) {
      for (const url of art.gallery_images) {
        if (typeof url === 'string' && url.trim() && !combinedGallery.includes(url.trim())) {
          combinedGallery.push(url.trim());
        }
      }
    }
    if (art.img_url?.trim() && !combinedGallery.includes(art.img_url.trim())) {
      combinedGallery.unshift(art.img_url.trim());
    }

    setArtGalleryImages(combinedGallery);
    setArtImgUrl(combinedGallery[0] || art.img_url || '');
    setArtTags(
      Array.isArray(art.tags)
        ? art.tags.map((t) => normalizeTagToken(String(t))).filter(Boolean)
        : []
    );
    setArtTagInput('');
    setArtExcerpt(art.excerpt || '');
    setArtContent(art.content || '');
    setArtModelName(art.model_name || '');
    setArtStyleCode(art.style_code || '');
    setArtReleaseDate(art.release_date || '');
    setArtRetailPrice(art.retail_price || '');
    setArtShowReleaseSpecs(Boolean(art.show_release_specs));
    setArtShowImageCredit(Boolean(art.show_image_credit));
    setArtImageCredit(art.image_credit || '');
    setArtPlacement(normalizeArticlePlacement(art.placement));
    setArtSortOrder(String(normalizeSortOrder(art.sort_order)));
    setTimeout(() => {
      articleFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    setArtSaveLoading(true);
    setArtSuccessMsg('');
    setStatusColumnNotice('');

    try {
      if (!activeAdminPassword) {
        throw new Error('กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนบันทึกบทความ');
      }

      let finalSlug = artSlug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      if (!finalSlug) {
        finalSlug =
          editingArticleOriginalSlug ||
          `${generateEnglishSlug(artTitle, {
            tags: artTags,
            fallbackText: artContent,
            maxLength: 48,
          })}-${Date.now().toString().slice(-4)}`;
      }

      const normalizedGallery = Array.from(
        new Set(artGalleryImages.map((u) => u.trim()).filter(Boolean))
      );
      const coverUrl = normalizedGallery[0] || artImgUrl.trim() || null;
      const cleanTags = Array.from(
        new Set(artTags.map((t) => normalizeTagToken(t)).filter(Boolean))
      );

      const parsedPublishedAt = parsePublishedAtInput(artPublishedAt);
      if (parsedPublishedAt.error) {
        throw new Error(parsedPublishedAt.error);
      }

      const method = editingArticleId !== null ? 'PATCH' : 'POST';
      const res = await fetch('/api/cms/articles', {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': activeAdminPassword,
        },
        body: JSON.stringify({
          ...(editingArticleId !== null
            ? { id: editingArticleId, originalSlug: editingArticleOriginalSlug }
            : {}),
          title: artTitle.trim(),
          slug: finalSlug,
          category: artCategory,
          read_time: artReadTime.trim() || '5 min read',
          img_url: coverUrl,
          gallery_images: normalizedGallery,
          tags: cleanTags,
          excerpt: artExcerpt.trim() || null,
          content: artContent,
          status: artStatus,
          published_at: parsedPublishedAt.value,
          model_name: artModelName.trim() || null,
          style_code: artStyleCode.trim() || null,
          release_date: artReleaseDate.trim() || null,
          retail_price: artRetailPrice.trim() || null,
          show_release_specs: artShowReleaseSpecs,
          show_image_credit: artShowImageCredit,
          image_credit: artImageCredit.trim() || null,
          placement: artPlacement,
          sort_order: normalizeSortOrder(artSortOrder),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `HTTP ${res.status}: ไม่สามารถบันทึกบทความได้`);
      }

      const savedSlug =
        (typeof data.article?.slug === 'string' && data.article.slug) || finalSlug;
      const missingColumns: string[] = Array.isArray(data.missingColumns)
        ? data.missingColumns
        : [];

      const statusSaved = !missingColumns.includes('status');
      const publishedAtSaved = !missingColumns.includes('published_at');
      const isFutureScheduled =
        artStatus === 'published' &&
        publishedAtSaved &&
        Boolean(parsedPublishedAt.value) &&
        new Date(parsedPublishedAt.value as string).getTime() > Date.now();

      const savedSnapshot: SavedArticleSnapshot = {
        title: artTitle.trim(),
        slug: savedSlug,
        content: artContent,
        excerpt: artExcerpt.trim(),
        tags: cleanTags,
        category: artCategory,
        status: artStatus,
        publishedAt: parsedPublishedAt.value,
        isScheduled: isFutureScheduled,
      };
      setLastSavedArticle(savedSnapshot);

      if (artStatus === 'draft' && statusSaved) {
        setArtSuccessMsg(
          editingArticleId !== null
            ? 'บันทึกบทความเป็นฉบับร่าง (Draft) สำเร็จแล้ว!'
            : 'สร้างบทความฉบับร่าง (Draft) สำเร็จแล้ว!'
        );
      } else if (isFutureScheduled && parsedPublishedAt.value) {
        setArtSuccessMsg(
          `ตั้งเวลาเผยแพร่บทความไว้สำหรับ ${formatThaiDateTime(parsedPublishedAt.value)} สำเร็จแล้ว! (บทความจะแสดงบนหน้าเว็บอัตโนมัติเมื่อถึงเวลา)`
        );
      } else if (editingArticleId !== null) {
        setArtSuccessMsg(
          'อัปเดตบทความและรีเฟรชหน้าเว็บ (/ , /journal , /sitemap.xml) สำเร็จแล้ว!'
        );
      } else {
        setArtSuccessMsg(
          'เผยแพร่บทความใหม่และรีเฟรชหน้าเว็บ (/ , /journal , /sitemap.xml) สำเร็จแล้ว!'
        );
      }

      if (typeof data.columnNotice === 'string' && data.columnNotice) {
        setStatusColumnNotice(data.columnNotice);
      }

      resetArticleForm();
      await fetchData();
    } catch (err) {
      alert(`Error saving article: ${extractErrorMessage(err)}`);
    } finally {
      setArtSaveLoading(false);
    }
  };

  const handleDeleteArticle = async (art: Article) => {
    if (!confirm('ยืนยันที่จะลบบทความนี้ออกจากเว็บไซต์ใช่หรือไม่?')) return;
    try {
      if (!activeAdminPassword) {
        throw new Error('กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนลบบทความ');
      }

      const res = await fetch('/api/cms/articles', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': activeAdminPassword,
        },
        body: JSON.stringify({ id: art.id, slug: art.slug }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `HTTP ${res.status}: ไม่สามารถลบบทความได้`);
      }

      if (editingArticleId === art.id) resetArticleForm();
      showToast('ลบบทความและรีเฟรชหน้าเว็บเรียบร้อยแล้ว');
      await fetchData();
    } catch (err) {
      alert(`Error deleting article: ${extractErrorMessage(err)}`);
    }
  };

  const handleQuickPublishNow = async (art: Article) => {
    if (!confirm(`ยืนยันเปลี่ยนบทความ "${art.title}" เป็นเผยแพร่ทันทีใช่หรือไม่?`)) return;
    setQuickPublishingId(art.id);
    try {
      if (!activeAdminPassword) {
        throw new Error('กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนเผยแพร่บทความ');
      }

      const res = await fetch('/api/cms/articles', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': activeAdminPassword,
        },
        body: JSON.stringify({
          id: art.id,
          originalSlug: art.slug,
          action: 'publish_now',
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `HTTP ${res.status}: ไม่สามารถเปลี่ยนเป็นเผยแพร่ทันทีได้`);
      }

      if (editingArticleId === art.id) {
        setArtStatus('published');
        setArtPublishedAt('');
      }
      showToast(`เผยแพร่ "${art.title}" ขึ้นหน้าเว็บทันทีเรียบร้อยแล้ว!`);
      await fetchData();
    } catch (err) {
      alert(`Error publishing article now: ${extractErrorMessage(err)}`);
    } finally {
      setQuickPublishingId(null);
    }
  };

  // --- AI NEWS AGENT ---
  const handleGenerateAiArticle = async () => {
    setAiGenerating(true);
    setAiResultMsg(null);
    try {
      if (!activeAdminPassword) {
        throw new Error('กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่เพื่อยืนยันสิทธิ์ก่อนดึงข่าว AI');
      }
      const res = await fetch('/api/cron/fetch-news', {
        method: 'POST',
        headers: { 'x-admin-password': activeAdminPassword },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ไม่สามารถดึงข้อมูลข่าวสารได้');
      }
      if (data.skipped) {
        setAiResultMsg({
          type: 'success',
          text: data.message || 'ข่าวทั้งหมดจาก RSS ถูกเผยแพร่แล้ว ยังไม่มีข่าวใหม่',
        });
      } else {
        setAiResultMsg({
          type: 'success',
          text: `สร้างบทความสำเร็จ: "${data.article?.title}" เผยแพร่ลงหน้าเว็บเรียบร้อยแล้ว!`,
        });
        await fetchData();
      }
    } catch (err) {
      setAiResultMsg({
        type: 'error',
        text: `เกิดข้อผิดพลาด: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setAiGenerating(false);
    }
  };

  // --- SOCIAL CAPTION COPY ---
  const handleCopyCaption = async (key: string, caption: string, label: string) => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopiedKey(key);
      showToast(`คัดลอกข้อความสำหรับ ${label} แล้ว พร้อมวางโพสต์ทันที!`);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      alert('เบราว์เซอร์ไม่อนุญาตให้คัดลอกอัตโนมัติ กรุณาลองอีกครั้ง');
    }
  };

  // --- COMPUTED LISTS & COUNTS ---
  const dealCounts = useMemo(() => {
    let active = 0;
    let paused = 0;
    let expired = 0;
    for (const d of deals) {
      const timeExpired = isPromotionExpired(d.end_time, nowMs);
      if (!d.is_active) paused += 1;
      else if (timeExpired) expired += 1;
      else active += 1;
    }
    return { all: deals.length, active, paused, expired };
  }, [deals, nowMs]);

  const filteredDeals = useMemo(() => {
    const q = dealSearch.trim().toLowerCase();
    return deals.filter((deal) => {
      const timeExpired = isPromotionExpired(deal.end_time, nowMs);
      const isPaused = !deal.is_active;
      const isActiveLive = deal.is_active && !timeExpired;
      const isTimeExpiredOnly = deal.is_active && timeExpired;
      if (dealFilter === 'active' && !isActiveLive) return false;
      if (dealFilter === 'paused' && !isPaused) return false;
      if (dealFilter === 'expired' && !isTimeExpiredOnly) return false;
      if (!q) return true;
      return (
        deal.title.toLowerCase().includes(q) ||
        (deal.description || '').toLowerCase().includes(q) ||
        (deal.sizes || '').toLowerCase().includes(q) ||
        deal.deal_price.toLowerCase().includes(q)
      );
    });
  }, [deals, dealSearch, dealFilter, nowMs]);

  const articleCounts = useMemo(() => {
    let published = 0;
    let scheduled = 0;
    let draft = 0;
    for (const a of articles) {
      const state = getArticleDisplayState(a, nowMs);
      if (state === 'draft') draft += 1;
      else if (state === 'scheduled') scheduled += 1;
      else published += 1;
    }
    return { all: articles.length, published, scheduled, draft };
  }, [articles, nowMs]);

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    return articles.filter((art) => {
      const state = getArticleDisplayState(art, nowMs);
      if (articleFilter === 'published' && state !== 'published') return false;
      if (articleFilter === 'scheduled' && state !== 'scheduled') return false;
      if (articleFilter === 'draft' && state !== 'draft') return false;
      if (!q) return true;
      return (
        art.title.toLowerCase().includes(q) ||
        art.slug.toLowerCase().includes(q) ||
        (art.category || '').toLowerCase().includes(q)
      );
    });
  }, [articles, articleSearch, articleFilter, nowMs]);

  const editorPublishedAtPreview = useMemo(() => {
    const parsed = parsePublishedAtInput(artPublishedAt);
    if (!parsed.value || parsed.error) {
      return {
        iso: null as string | null,
        isFuture: false,
        isScheduledActive: false,
      };
    }
    const isFuture = new Date(parsed.value).getTime() > nowMs;
    return {
      iso: parsed.value,
      isFuture,
      isScheduledActive: artStatus === 'published' && isFuture,
    };
  }, [artPublishedAt, artStatus, nowMs]);

  const pendingInquiriesCount = useMemo(
    () => inquiries.filter((i) => (i.status || 'pending').toLowerCase() === 'pending').length,
    [inquiries]
  );

  const visibleReviewsAndDeliveriesCount = useMemo(
    () =>
      reviews.filter((r) => r.is_visible).length +
      deliveries.filter((d) => d.is_visible).length,
    [reviews, deliveries]
  );

  const activePopupsCount = useMemo(
    () =>
      popups.filter((p) => {
        const st = getEventPopupDisplayState(p, nowMs);
        return st === 'live' || st === 'scheduled';
      }).length,
    [popups, nowMs]
  );

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm font-semibold text-slate-400">
        กำลังตรวจสอบความปลอดภัย...
      </div>
    );
  }

  // --- Password Lock Screen ---
  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 font-sans overflow-x-hidden">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-7 sm:p-8 shadow-md">
          <div className="flex flex-col items-center mb-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center mb-4 shadow-sm">
              <Lock className="w-6 h-6" />
            </div>
            <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold px-2.5 py-0.5 rounded-full uppercase tracking-widest mb-2">
              CONTENT STUDIO
            </span>
            <h1 className="text-xl font-bold text-slate-900 font-heading">US2TH CMS</h1>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              กรุณากรอกรหัสผ่านเพื่อเข้าใช้งานระบบจัดการคอนเทนต์
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <input
                type="password"
                required
                placeholder="ป้อนรหัสผ่าน CMS"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[48px] bg-slate-50 border border-slate-200 rounded-xl px-4 text-sm text-slate-800 focus:bg-white focus:border-slate-900 outline-none transition-all placeholder:text-slate-400 font-semibold"
              />
            </div>

            {authError && (
              <p className="text-xs text-red-600 font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[48px] bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer font-heading shadow-md"
            >
              เข้าสู่ระบบ US2TH CMS
            </button>
          </form>

          <div className="mt-8 border-t border-slate-100 pt-6 text-center">
            <Link
              href="/"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 transition-colors font-heading"
            >
              <ArrowLeft className="w-4 h-4" /> กลับสู่หน้าหลักร้านค้า
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // --- Authenticated US2TH CMS Studio ---
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans antialiased text-slate-800 overflow-x-clip">
      {/* Floating Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-2.5 text-xs sm:text-sm font-bold">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="leading-snug">{toastMsg}</span>
        </div>
      )}

      {/* Header bar */}
      <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-heading font-black text-xs shrink-0">
              CMS
            </div>
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-base sm:text-lg font-bold text-slate-900 font-heading leading-none">
                US2TH <span className="text-emerald-600">CMS</span>
              </span>
              <span className="text-[10px] bg-slate-100 text-slate-600 border border-slate-200 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                CONTENT STUDIO
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              className="hidden sm:inline-flex min-h-[44px] px-3 items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors font-heading"
            >
              <ArrowLeft className="w-4 h-4" /> ดูหน้าเว็บจริง
            </Link>
            <button
              type="button"
              onClick={() => void fetchData()}
              className="min-h-[44px] min-w-[44px] px-3 border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
              title="รีเฟรชข้อมูลทั้งหมด"
            >
              <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">รีเฟรช</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] px-3 border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
            >
              <LogOut className="w-4 h-4 text-slate-500" />
              <span className="hidden sm:inline">ออกระบบ</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Mobile-First 7-Tab Navigation */}
        <nav
          aria-label="เมนูจัดการคอนเทนต์"
          className="bg-white border border-slate-200 rounded-2xl p-2 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2"
        >
          <button
            type="button"
            onClick={() => {
              setActiveTab('deals');
              setDealSuccessMsg('');
              setArtSuccessMsg('');
            }}
            className={`min-h-[48px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer font-heading ${
              activeTab === 'deals'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 hover:text-slate-900'
            }`}
          >
            <Zap className="w-4 h-4 shrink-0" />
            <span>ดีลโปรโมชั่นด่วน</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-mono ${
                activeTab === 'deals'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {dealCounts.active}/{dealCounts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('articles');
              setDealSuccessMsg('');
              setArtSuccessMsg('');
            }}
            className={`min-h-[48px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer font-heading ${
              activeTab === 'articles'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>บทความ / ข่าว</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-mono ${
                activeTab === 'articles'
                  ? 'bg-white/15 text-white'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {articleCounts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('popups');
              void fetchPopups();
            }}
            className={`min-h-[48px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer font-heading ${
              activeTab === 'popups'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Pop-up</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-mono ${
                activeTab === 'popups'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : activePopupsCount > 0
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {activePopupsCount}/{popups.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('inquiries');
              void fetchInquiries();
            }}
            className={`min-h-[48px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer font-heading ${
              activeTab === 'inquiries'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 hover:text-slate-900'
            }`}
          >
            <MessageSquareText className="w-4 h-4 shrink-0" />
            <span>คำขอฝากหาของ</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-mono ${
                activeTab === 'inquiries'
                  ? 'bg-amber-400/20 text-amber-300'
                  : pendingInquiriesCount > 0
                  ? 'bg-amber-100 text-amber-800 border border-amber-200'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {pendingInquiriesCount > 0 ? `${pendingInquiriesCount} รอ` : inquiries.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('reviews');
              void fetchReviews();
              void fetchDeliveries();
            }}
            className={`min-h-[48px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer font-heading ${
              activeTab === 'reviews'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 hover:text-slate-900'
            }`}
          >
            <Star className="w-4 h-4 shrink-0" />
            <span>รีวิว &amp; ส่งมอบ</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-mono ${
                activeTab === 'reviews'
                  ? 'bg-amber-400/20 text-amber-300'
                  : 'bg-white text-slate-600 border border-slate-200'
              }`}
            >
              {visibleReviewsAndDeliveriesCount}/{reviews.length + deliveries.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('newsletter');
              setDealSuccessMsg('');
              setArtSuccessMsg('');
            }}
            className={`min-h-[48px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer font-heading ${
              activeTab === 'newsletter'
                ? 'bg-[#1A3A2B] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 hover:text-slate-900'
            }`}
          >
            <Mail className="w-4 h-4 shrink-0" />
            <span>Newsletter</span>
            {newsletterSummary && (
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-mono ${
                  activeTab === 'newsletter'
                    ? 'bg-white/15 text-white'
                    : 'bg-[#EEF2F0] text-[#1A3A2B] border border-[#1A3A2B]/20'
                }`}
              >
                {newsletterSummary.active}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('media');
              setDealSuccessMsg('');
              setArtSuccessMsg('');
            }}
            className={`min-h-[48px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer font-heading ${
              activeTab === 'media'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 hover:text-slate-900'
            }`}
          >
            <HardDrive className="w-4 h-4 shrink-0" />
            <span>คลังภาพ &amp; พื้นที่ R2</span>
            {r2Summary && (
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-mono inline-flex items-center gap-1 ${
                  r2Summary.status === 'red'
                    ? 'bg-red-500/20 text-red-500'
                    : r2Summary.status === 'yellow'
                    ? 'bg-amber-400/20 text-amber-500'
                    : activeTab === 'media'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    r2Summary.status === 'red'
                      ? 'bg-red-500'
                      : r2Summary.status === 'yellow'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                />
                {r2Summary.percentUsed.toFixed(r2Summary.percentUsed < 1 ? 1 : 0)}%
              </span>
            )}
          </button>
        </nav>

        {/* ======================================================= */}
        {/* TAB 1: FLASH SALE DEALS                                 */}
        {/* ======================================================= */}
        {activeTab === 'deals' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
            {/* Left: Create / Edit Deal Form */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-3xl p-4 sm:p-6 lg:p-7 shadow-sm min-w-0">
              <form ref={dealFormRef} onSubmit={handleSaveDeal} className="space-y-5 scroll-mt-24">
                <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 font-heading">
                      {editingDealId !== null
                        ? `แก้ไขดีล Flash Sale (#${editingDealId})`
                        : 'สร้างดีล Flash Sale ชิ้นใหม่'}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5 font-medium">
                      {editingDealId !== null
                        ? 'ปรับข้อมูลเดิมและเลือกต่อเวลานับถอยหลังใหม่ได้ทันที ระบบจะอัปเดตหน้าแรกอัตโนมัติ'
                        : 'ข้อมูลจะอัปเดตและเริ่มตัวจับเวลาบนหน้าแรกของเว็บไซต์ทันที'}
                    </p>
                  </div>
                  {editingDealId !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        resetDealForm();
                        setDealSuccessMsg('');
                      }}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer font-heading"
                    >
                      <X className="w-4 h-4" />
                      ยกเลิกการแก้ไข
                    </button>
                  )}
                </div>

                {dealSuccessMsg && (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold p-4 rounded-xl flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>{dealSuccessMsg}</span>
                  </div>
                )}

                {/* AI Facebook Caption Parser (Draft Fill Only) */}
                <div className="rounded-2xl border border-violet-200/90 bg-gradient-to-br from-violet-50/80 via-white to-indigo-50/50 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="deal-ai-caption-textarea"
                      className="text-xs font-bold text-violet-950 font-heading flex items-center gap-1.5"
                    >
                      <Sparkles className="w-4 h-4 text-violet-600 shrink-0" />
                      <span>วางแคปชั่นโพสต์ Facebook เพื่อแยกฟิลด์อัตโนมัติด้วย AI</span>
                    </label>
                    <span className="text-[11px] font-semibold text-violet-700 bg-violet-100/80 px-2.5 py-0.5 rounded-full">
                      เติมลงฟอร์มเป็น Draft เท่านั้น
                    </span>
                  </div>

                  <textarea
                    id="deal-ai-caption-textarea"
                    rows={4}
                    value={dealAiCaption}
                    onChange={(e) => setDealAiCaption(e.target.value)}
                    disabled={dealAiParsing}
                    placeholder={`วางข้อความแคปชั่นจากเพจ Facebook ที่นี่...\nตัวอย่าง: ลดแรง Nike Air Jordan 1 Retro High OG ราคาพิเศษ 5,990.- จากปกติ 12,900 มีไซส์ US 7-13 พรีออเดอร์ USA 20-30 วัน`}
                    className="w-full bg-white border border-violet-200 focus:border-violet-500 focus:ring-2 focus:ring-violet-100 rounded-xl p-3 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 resize-y disabled:opacity-60"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={dealAiParsing || !dealAiCaption.trim()}
                      onClick={() => void handleParseDealCaption()}
                      className="min-h-[42px] px-4 py-2 bg-violet-600 hover:bg-violet-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed font-heading shadow-xs"
                    >
                      {dealAiParsing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Gemini AI กำลังวิเคราะห์แคปชั่น...</span>
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-4 h-4" />
                          <span>วิเคราะห์ด้วย AI</span>
                        </>
                      )}
                    </button>

                    {dealAiCaption.trim() && (
                      <button
                        type="button"
                        disabled={dealAiParsing}
                        onClick={() => {
                          setDealAiCaption('');
                          setDealAiStatus(null);
                        }}
                        className="min-h-[42px] px-3.5 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50 font-heading"
                      >
                        ล้างข้อความ
                      </button>
                    )}
                  </div>

                  {dealAiStatus && (
                    <div
                      className={`p-3 rounded-xl text-xs font-semibold flex items-start gap-2 ${
                        dealAiStatus.type === 'success'
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                          : 'bg-red-50 border border-red-200 text-red-700'
                      }`}
                    >
                      {dealAiStatus.type === 'success' ? (
                        <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      )}
                      <span className="break-words">{dealAiStatus.text}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      ชื่อสินค้า / แบรนด์ (หัวข้อโปรโมชั่น)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="เช่น Nike Air Jordan 1 Retro High OG"
                      value={dealTitle}
                      onChange={(e) => setDealTitle(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      ราคาดีลพิเศษ (THB)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="เช่น 5990"
                      value={dealPrice}
                      onChange={(e) => setDealPrice(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      ราคาปกติ (ถ้ามี)
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น 12900"
                      value={dealOrigPrice}
                      onChange={(e) => setDealOrigPrice(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 font-semibold"
                    />
                  </div>

                  {/* Direct Cloudflare R2 Image Uploader (Optional + Auto WebP + URL Import + Clipboard Paste + Magazine Cutout Studio) */}
                  <div className="sm:col-span-2">
                    <ImageUploader
                      label="ภาพพื้นหลัง / ภาพปกดีล (อัปโหลดขึ้น Cloudflare R2 หรือวางลิงก์)"
                      value={dealImgUrl}
                      onChange={setDealImgUrl}
                      folder="deals"
                      adminPassword={activeAdminPassword}
                      enableBgStudio
                      enableUrlImport
                      enableClipboardPaste
                      helperText="วางลิงก์รูปแล้วกด 'ดึงรูปเก็บขึ้น R2' เพื่อป้องกันลิงก์ Facebook หมดอายุ, กด Ctrl+V / Cmd+V วางรูปจาก Clipboard, เลือกไฟล์จากเครื่อง/มือถือ หรือกด 'ไดคัท / แต่งพื้นหลัง' ได้ทันที"
                    />
                  </div>

                  {/* Additional Product Gallery Photos (up to 6 images -> Showcase & Lightbox) */}
                  <div className="sm:col-span-2 space-y-2.5">
                    <DealGalleryUploader
                      values={dealGalleryUrls}
                      onChange={setDealGalleryUrls}
                      adminPassword={activeAdminPassword}
                      maxImages={6}
                    />

                    {/* Toggle: Show/Hide Gallery Thumbnails on FLASH DEAL Card */}
                    <label className="flex items-start gap-3 p-3.5 min-h-[48px] rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 cursor-pointer select-none transition-colors min-w-0">
                      <input
                        type="checkbox"
                        checked={dealShowGallery}
                        onChange={(e) => setDealShowGallery(e.target.checked)}
                        className="w-5 h-5 mt-0.5 accent-emerald-600 cursor-pointer shrink-0"
                      />
                      <span className="min-w-0 flex-1 break-words">
                        <span className="block text-xs sm:text-[13px] font-bold text-slate-800 font-heading leading-snug">
                          แสดงรูปสินค้าเพิ่มเติม (Thumbnails) บนการ์ด FLASH DEAL
                        </span>
                        <span className="block text-[11px] text-slate-500 mt-0.5 leading-snug">
                          หากปิดไว้ ระบบจะยังเก็บรูปทั้งหมดไว้ในฐานข้อมูล/R2 แต่ซ่อนแถว Thumbnail บนการ์ดหน้าแรก (ลูกค้ายังคลิกพื้นที่การ์ดเพื่อเปิด Lightbox ดูรูปใหญ่ได้เหมือนเดิม)
                        </span>
                      </span>
                    </label>

                    {/* Gallery Layout Mode Selector (row | circle | square) */}
                    {dealShowGallery && (
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 min-w-0">
                        <span className="block text-xs font-bold text-slate-700 font-heading">
                          รูปแบบการแสดงผลภาพสินค้าบนการ์ด FLASH DEAL
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {[
                            {
                              value: 'row' as const,
                              title: 'แถว Thumbnail (1–6 รูป)',
                              desc: 'เรียงแถวเดียวปรับขนาดอัตโนมัติ',
                            },
                            {
                              value: 'circle' as const,
                              title: 'วงกลมวงเดียวเด่น',
                              desc: 'วงกลมใหญ่ชิดซ้าย (Auto-slide ถ้า >1 รูป)',
                            },
                            {
                              value: 'square' as const,
                              title: 'สี่เหลี่ยมจัตุรัสเด่น',
                              desc: '1:1 มุมมนชิดซ้าย (Auto-slide ถ้า >1 รูป)',
                            },
                          ].map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setDealGalleryLayout(opt.value)}
                              className={`min-h-[52px] p-3 rounded-xl border text-left transition-all cursor-pointer min-w-0 ${
                                dealGalleryLayout === opt.value
                                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                              }`}
                            >
                              <span className="block text-xs font-bold font-heading leading-snug">
                                {opt.title}
                              </span>
                              <span
                                className={`block text-[11px] mt-0.5 leading-snug break-words ${
                                  dealGalleryLayout === opt.value
                                    ? 'text-slate-300'
                                    : 'text-slate-500'
                                }`}
                              >
                                {opt.desc}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      ลิงก์โพสต์ต้นฉบับบน Facebook Page (ถ้ามี)
                    </label>
                    <input
                      type="text"
                      placeholder="https://www.facebook.com/us2th/posts/..."
                      value={dealAffiliateUrl}
                      onChange={(e) => setDealAffiliateUrl(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 font-semibold"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      คำอธิบายดีลสั้นๆ (ถ้ามี)
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น มี 2 สี ดำ/ขาว หรือ สินค้าพร้อมส่งในไทย"
                      value={dealDescription}
                      onChange={(e) => setDealDescription(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 font-semibold"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      ขนาดไซส์ที่มี (Sizes)
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น XL 2XL 3XL หรือ US 9 - 14"
                      value={dealSizes}
                      onChange={(e) => setDealSizes(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 font-semibold"
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[
                        { label: 'เสื้อ S-2XL', val: 'S M L XL 2XL' },
                        { label: 'เสื้อ XL-4XL', val: 'XL 2XL 3XL 4XL' },
                        { label: 'รองเท้า US 7-13', val: 'US 7 / 8 / 8.5 / 9 / 9.5 / 10 / 10.5 / 11 / 12 / 13' },
                        { label: 'ไซส์ใหญ่ US 11-15', val: 'US 11 / 12 / 13 / 14 / 15' },
                        { label: 'One Size', val: 'One Size' },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setDealSizes(preset.val)}
                          className="min-h-[38px] text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 px-3 rounded-lg transition-colors cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <SizeChartUploader
                      value={dealSizeChartUrl}
                      onChange={setDealSizeChartUrl}
                      adminPassword={activeAdminPassword}
                    />
                  </div>

                  {/* Deal Expiration Date/Time + Quick Timer Presets (+45m .. +3d) */}
                  <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-2xl p-3.5 sm:p-4 space-y-3 min-w-0 overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                      <label
                        htmlFor="deal-end-time-input"
                        className="text-xs font-bold text-slate-700 uppercase tracking-wider font-heading flex items-center gap-1.5 min-w-0"
                      >
                        <Clock className="w-4 h-4 text-slate-600 shrink-0" />
                        <span className="break-words">กำหนดวัน-เวลาสิ้นสุดดีล (เวลาไทย)</span>
                      </label>
                      {editingDealId !== null && editingDealEndTime && (() => {
                        const info = formatDealExpiry(editingDealEndTime);
                        return (
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full max-w-full truncate ${
                              info.expired
                                ? 'bg-red-100 text-red-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            เดิม: {info.label}
                          </span>
                        );
                      })()}
                    </div>

                    <div className="w-full min-w-0 overflow-hidden">
                      <input
                        id="deal-end-time-input"
                        type="datetime-local"
                        required
                        value={dealEndTimeInput}
                        onChange={(e) => setDealEndTimeInput(e.target.value)}
                        className="block w-full max-w-full min-w-0 appearance-none min-h-[44px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3 sm:px-3.5 text-base sm:text-sm text-slate-800 outline-none font-mono font-semibold"
                      />
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <span className="block text-[11px] font-bold text-slate-500 font-heading">
                        ตั้งเวลาด่วนนับจากตอนนี้ (Quick Timer Presets):
                      </span>
                      <div className="grid grid-cols-2 min-[360px]:grid-cols-3 sm:grid-cols-6 gap-2">
                        {DEAL_QUICK_TIMER_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() =>
                              setDealEndTimeInput(
                                computeFutureBangkokInputFromMinutes(preset.minutes)
                              )
                            }
                            className="min-h-[44px] px-2 rounded-xl bg-white hover:bg-slate-900 active:bg-slate-800 text-slate-700 hover:text-white border border-slate-200 hover:border-slate-900 text-xs font-bold transition-colors cursor-pointer font-heading whitespace-nowrap"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {dealEndTimeInput && (() => {
                      const preview = parsePublishedAtInput(dealEndTimeInput);
                      if (!preview.value) return null;
                      return (
                        <p className="text-[11px] text-emerald-700 font-semibold break-words">
                          จะปิดดีลอัตโนมัติ: {formatThaiDateTime(preview.value)} น.
                        </p>
                      );
                    })()}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      ประเภทการจัดส่ง
                    </label>
                    <select
                      value={dealShippingTime}
                      onChange={(e) => setDealShippingTime(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none font-semibold"
                    >
                      {DEFAULT_SHIPPING_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                      {dealShippingTime &&
                        !DEFAULT_SHIPPING_OPTIONS.some((o) => o.value === dealShippingTime) && (
                          <option value={dealShippingTime}>{dealShippingTime}</option>
                        )}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <button
                    type="submit"
                    disabled={dealSaveLoading}
                    className={`flex-1 min-h-[48px] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer font-heading shadow-md ${
                      editingDealId !== null
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-slate-900 hover:bg-slate-800'
                    }`}
                  >
                    {editingDealId !== null ? (
                      <Save className="w-4 h-4" />
                    ) : (
                      <Plus className="w-5 h-5" />
                    )}
                    <span>
                      {dealSaveLoading
                        ? 'กำลังบันทึก...'
                        : editingDealId !== null
                        ? 'อัปเดตข้อมูลดีล'
                        : 'บันทึกดีลสินค้าและเปิดขาย'}
                    </span>
                  </button>
                  {editingDealId !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        resetDealForm();
                        setDealSuccessMsg('');
                      }}
                      disabled={dealSaveLoading}
                      className="sm:w-44 min-h-[48px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer font-heading border border-slate-200"
                    >
                      <X className="w-4 h-4" />
                      ยกเลิกการแก้ไข
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Right: Flash Sale Deals List with Search, Status Filters, Quick Extend, Duplicate, FB Caption */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5 min-w-0">
              <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 font-heading">
                    รายการดีล Flash Sale ({filteredDeals.length})
                  </h2>
                  <p className="text-xs text-slate-500 font-medium">
                    ต่อเวลาด่วน ทำสำเนา หรือก๊อปปี้แคปชันโพสต์ Facebook ได้ทันที
                  </p>
                </div>
              </div>

              {/* Search & Status Filter */}
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={dealSearch}
                    onChange={(e) => setDealSearch(e.target.value)}
                    placeholder="ค้นหาชื่อรุ่น ราคา หรือไซส์..."
                    className="w-full min-h-[44px] pl-10 pr-4 bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl text-sm text-slate-800 outline-none placeholder:text-slate-400"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'all' as const, label: `ทั้งหมด (${dealCounts.all})` },
                    { id: 'active' as const, label: `กำลังแสดง (${dealCounts.active})` },
                    { id: 'paused' as const, label: `พักไว้ (${dealCounts.paused})` },
                    { id: 'expired' as const, label: `หมดอายุ (${dealCounts.expired})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setDealFilter(f.id)}
                      className={`min-h-[44px] px-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-heading ${
                        dealFilter === f.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Deal Cards */}
              {loadingList ? (
                <div className="text-center py-10 text-xs font-bold text-slate-400">
                  กำลังโหลดรายการดีล...
                </div>
              ) : filteredDeals.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500 font-semibold bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  ไม่พบรายการดีลที่ตรงกับเงื่อนไข
                </div>
              ) : (
                <div className="space-y-3.5 lg:max-h-[760px] lg:overflow-y-auto lg:pr-1">
                  {filteredDeals.map((deal) => {
                    const isEditing = editingDealId === deal.id;
                    const expiryInfo = formatDealExpiry(deal.end_time);
                    const isPaused = !deal.is_active;
                    const isExpired = deal.is_active && expiryInfo.expired;
                    const isExtending = quickExtendingId === deal.id;
                    const isToggling = togglingDealId === deal.id;
                    const captionKey = `deal-fb-${deal.id}`;

                    return (
                      <div
                        key={deal.id}
                        className={`p-4 rounded-2xl border transition-all space-y-3 min-w-0 ${
                          isEditing
                            ? 'bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500/20'
                            : isPaused
                            ? 'bg-amber-50/45 border-amber-200/90'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        {/* Top Info */}
                        <div className="flex items-start gap-3 min-w-0">
                          <SafeImage
                            src={deal.img_url}
                            alt={deal.title}
                            loading="lazy"
                            className={`w-16 h-16 object-cover rounded-xl border border-slate-200 bg-white shrink-0 ${
                              isPaused ? 'opacity-70 grayscale-[35%]' : ''
                            }`}
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full font-heading ${
                                  isPaused
                                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                    : isExpired
                                    ? 'bg-red-100 text-red-700 border border-red-200'
                                    : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                }`}
                              >
                                {isPaused
                                  ? 'พักไว้ (Paused)'
                                  : isExpired
                                  ? 'หมดอายุ (Expired)'
                                  : 'กำลังแสดง (Active)'}
                              </span>
                              <span className="text-[10px] text-slate-500 font-medium">
                                {expiryInfo.label}
                              </span>
                            </div>

                            <h3 className="text-sm font-bold text-slate-900 leading-snug font-heading break-words">
                              {deal.title}
                            </h3>

                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="text-sm font-black text-emerald-700 font-mono">
                                {deal.deal_price}
                              </span>
                              {deal.original_price && (
                                <span className="text-xs text-slate-400 line-through font-mono">
                                  {deal.original_price}
                                </span>
                              )}
                              {deal.sizes && (
                                <span className="text-[11px] text-slate-600 font-medium truncate max-w-full">
                                  • ไซส์: {deal.sizes}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Pause / Activate + Quick Extend Row (Touch-Friendly >= 44px) */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
                          <button
                            type="button"
                            disabled={isToggling || isExtending}
                            onClick={() => void handleToggleDealActive(deal)}
                            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer font-heading disabled:opacity-50 ${
                              isPaused
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-xs'
                                : 'bg-amber-50 hover:bg-amber-500 text-amber-900 hover:text-white border-amber-300 hover:border-amber-500'
                            }`}
                          >
                            {isToggling ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>กำลังอัปเดต...</span>
                              </>
                            ) : isPaused ? (
                              <>
                                <Play className="w-3.5 h-3.5" />
                                <span>เปิดขายอีกครั้ง</span>
                              </>
                            ) : (
                              <>
                                <Pause className="w-3.5 h-3.5" />
                                <span>พักชั่วคราว</span>
                              </>
                            )}
                          </button>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-slate-500 mr-0.5 inline-flex items-center gap-1 font-heading">
                              <Clock className="w-3.5 h-3.5" /> ต่อเวลาด่วน:
                            </span>
                            {[
                              { hours: 24, label: '+24 ชม.' },
                              { hours: 72, label: '+3 วัน' },
                              { hours: 168, label: '+7 วัน' },
                            ].map((ext) => (
                              <button
                                key={ext.hours}
                                type="button"
                                disabled={isExtending || isToggling}
                                onClick={() => void handleQuickExtendDeal(deal, ext.hours, ext.label)}
                                className="min-h-[44px] px-3 rounded-xl bg-white hover:bg-emerald-600 text-slate-700 hover:text-white border border-slate-200 hover:border-emerald-600 text-xs font-bold transition-colors cursor-pointer font-heading disabled:opacity-50"
                              >
                                {isExtending ? '...' : ext.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Action Buttons Row (Touch-Friendly >= 44px) */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <button
                            type="button"
                            onClick={() => handleStartEditDeal(deal)}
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
                            onClick={() => handleDuplicateDeal(deal)}
                            className="min-h-[44px] px-3 rounded-xl bg-white hover:bg-slate-900 text-slate-800 hover:text-white border border-slate-200 hover:border-slate-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
                          >
                            <Files className="w-3.5 h-3.5" />
                            <span>ทำสำเนา</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyCaption(
                                captionKey,
                                buildDealFacebookCaption(deal),
                                'ดีล'
                              )
                            }
                            className="min-h-[44px] px-3 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-800 hover:text-white border border-blue-200 hover:border-blue-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
                          >
                            {copiedKey === captionKey ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>คัดลอกแล้ว</span>
                              </>
                            ) : (
                              <>
                                <Share2 className="w-3.5 h-3.5" />
                                <span>คัดลอกโพสต์ FB</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleDeleteDeal(deal.id)}
                            className="min-h-[44px] px-3 rounded-xl bg-white hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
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
        {/* TAB 2: ARTICLES / JOURNAL STUDIO (WIDE SPLIT EDITOR)    */}
        {/* ======================================================= */}
        {activeTab === 'articles' && (
          <div className="space-y-6">
            {/* AI Auto-News Generator Banner */}
            <div className="bg-slate-900 text-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-800">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold mb-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    AI NEWS AGENT
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold !text-white font-heading">
                    ดึงข่าวสตรีทแวร์และเขียนบทความอัตโนมัติด้วย AI
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
                    ระบบจะดึงข่าวสนีกเกอร์เปิดตัวใหม่จาก Hypebeast และ Sneaker News แปลและเรียบเรียงเป็นบทความภาษาไทยให้อัตโนมัติ
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateAiArticle}
                  disabled={aiGenerating}
                  className="min-h-[48px] px-5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm shrink-0 w-full md:w-auto font-heading"
                >
                  {aiGenerating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>AI กำลังเขียนข่าว...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>ดึงข่าวและสร้างบทความใหม่ทันที</span>
                    </>
                  )}
                </button>
              </div>

              {aiResultMsg && (
                <div
                  className={`mt-4 p-3.5 rounded-xl text-xs sm:text-sm font-semibold flex items-start gap-2 ${
                    aiResultMsg.type === 'success'
                      ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-300'
                      : 'bg-red-500/20 border border-red-500/30 text-red-200'
                  }`}
                >
                  {aiResultMsg.type === 'success' ? (
                    <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span className="break-words">{aiResultMsg.text}</span>
                </div>
              )}
            </div>

            {/* Full-Width Article Studio Editor */}
            <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-8 shadow-sm min-w-0">
              <form
                ref={articleFormRef}
                onSubmit={handleSaveArticle}
                className="space-y-6 scroll-mt-24"
              >
                <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900 font-heading">
                      {editingArticleId !== null
                        ? `แก้ไขบทความ SEO (#${editingArticleId})`
                        : 'เขียนบทความ / ข่าวใหม่ (Markdown Studio)'}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5 font-medium">
                      รองรับโหมด Quick Post จาก Facebook, อัปโหลดหลายรูปขึ้น Cloudflare R2, Draft/Published และดูตัวอย่างหน้าบทความจริง
                    </p>
                  </div>
                  {editingArticleId !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        resetArticleForm();
                        setArtSuccessMsg('');
                        setLastSavedArticle(null);
                      }}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer font-heading"
                    >
                      <X className="w-4 h-4" />
                      ยกเลิกการแก้ไข
                    </button>
                  )}
                </div>

                {artSuccessMsg && (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-4 sm:p-5 rounded-2xl space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                        <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                        <span>{artSuccessMsg}</span>
                      </div>
                      {lastSavedArticle &&
                        lastSavedArticle.status === 'published' &&
                        !lastSavedArticle.isScheduled && (
                          <Link
                            href={`/journal/${lastSavedArticle.slug}`}
                            target="_blank"
                            className="text-xs font-bold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1 shrink-0 underline underline-offset-2 font-heading"
                          >
                            <span>เปิดดูบทความ</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        )}
                    </div>

                    {lastSavedArticle && (
                      <div className="pt-3 border-t border-emerald-200/80 space-y-2.5">
                        <p className="text-xs font-bold text-emerald-800 font-heading">
                          แชร์บทความด่วนสำหรับ &ldquo;{lastSavedArticle.title}&rdquo;
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyCaption(
                                'saved-fb',
                                buildQuickFacebookPostCaption(lastSavedArticle),
                                'Facebook'
                              )
                            }
                            className="min-h-[46px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shadow-xs"
                          >
                            {copiedKey === 'saved-fb' ? (
                              <>
                                <Check className="w-4 h-4" />
                                <span>คัดลอกสำหรับ Facebook แล้ว!</span>
                              </>
                            ) : (
                              <>
                                <Share2 className="w-4 h-4" />
                                <span>คัดลอกสำหรับ Facebook</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyCaption(
                                'saved-line',
                                buildLineOpenChatCaption(lastSavedArticle),
                                'LINE OpenChat'
                              )
                            }
                            className="min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shadow-xs"
                          >
                            {copiedKey === 'saved-line' ? (
                              <>
                                <Check className="w-4 h-4" />
                                <span>คัดลอกสำหรับ LINE OpenChat แล้ว!</span>
                              </>
                            ) : (
                              <>
                                <MessageCircle className="w-4 h-4" />
                                <span>คัดลอกสำหรับ LINE OpenChat</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {statusColumnNotice && (
                  <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold p-3.5 rounded-xl flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{statusColumnNotice}</span>
                  </div>
                )}

                {/* Quick Post from Facebook Parser Box */}
                <div className="bg-blue-50/70 border border-blue-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest bg-blue-600 text-white px-2.5 py-0.5 rounded-full mb-1">
                        <Wand2 className="w-3 h-3" />
                        QUICK POST MODE
                      </span>
                      <label
                        htmlFor="fb-quick-post-textarea"
                        className="block text-sm font-bold text-slate-900 font-heading"
                      >
                        วางข้อความจากโพสต์ Facebook
                      </label>
                      <p className="text-xs text-slate-600 mt-0.5">
                        ระบบจะแยกบรรทัดแรกเป็นหัวข้อ, สร้าง URL slug ภาษาอังกฤษ, ดึง #tags ออกจากเนื้อหา และคงการเว้นบรรทัดเดิมให้อัตโนมัติ
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleConvertFacebookPost}
                      disabled={!fbRawPost.trim()}
                      className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer font-heading shrink-0 shadow-xs"
                    >
                      <Wand2 className="w-4 h-4" />
                      <span>แปลงเป็นบทความ</span>
                    </button>
                  </div>

                  <textarea
                    id="fb-quick-post-textarea"
                    rows={5}
                    placeholder={
                      'วางข้อความโพสต์ Facebook ที่นี่...\n\nตัวอย่าง:\nNike Air Jordan 1 Low OG สีใหม่เข้าแล้ว ไซส์ใหญ่มีครบ!\n\nรายละเอียดรุ่นใหม่ล่าสุด วัสดุหนังแท้ทั้งคู่...\n\n#US2TH #Nike #Jordan1 #รองเท้าไซส์ใหญ่'
                    }
                    value={fbRawPost}
                    onChange={(e) => setFbRawPost(e.target.value)}
                    className="w-full bg-white border border-blue-200 focus:border-blue-600 rounded-xl p-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 leading-relaxed font-sans resize-y"
                  />
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-8">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      หัวข้อบทความ (Article Title)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="เช่น รีวิว Nike Air Max รุ่นใหม่ล่าสุด พร้อมวิธีเช็คไซส์ก่อนสั่ง"
                      value={artTitle}
                      onChange={(e) => setArtTitle(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
                    />
                  </div>

                  {/* Draft / Published Status Selector */}
                  <div className="md:col-span-4">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      สถานะบทความ (Status)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setArtStatus('published')}
                        className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer font-heading ${
                          artStatus === 'published'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        เผยแพร่
                      </button>
                      <button
                        type="button"
                        onClick={() => setArtStatus('draft')}
                        className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer font-heading ${
                          artStatus === 'draft'
                            ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <FileEdit className="w-3.5 h-3.5" />
                        ฉบับร่าง
                      </button>
                    </div>
                  </div>

                  {/* Schedule Publish (published_at in Asia/Bangkok time) */}
                  <div className="md:col-span-12 bg-indigo-50/60 border border-indigo-200/80 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <label
                          htmlFor="article-published-at-input"
                          className="text-xs font-bold text-slate-800 uppercase tracking-wider font-heading flex items-center gap-1.5"
                        >
                          <CalendarClock className="w-4 h-4 text-indigo-600 shrink-0" />
                          <span>วัน-เวลาเผยแพร่ (Schedule Publish — เวลาไทย)</span>
                        </label>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          ปล่อยว่างไว้เพื่อ<strong>เผยแพร่ทันที</strong> หรือเลือกวัน-เวลาในอนาคตเพื่อตั้งเวลาขึ้นหน้าเว็บอัตโนมัติ (UTC+7)
                        </p>
                      </div>

                      {artPublishedAt && (
                        <button
                          type="button"
                          onClick={() => setArtPublishedAt('')}
                          className="min-h-[38px] px-3 rounded-xl bg-white hover:bg-emerald-600 text-slate-700 hover:text-white border border-slate-200 hover:border-emerald-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading shrink-0"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>เผยแพร่ทันที (ล้างเวลา)</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
                      <input
                        id="article-published-at-input"
                        type="datetime-local"
                        value={artPublishedAt}
                        onChange={(e) => setArtPublishedAt(e.target.value)}
                        className="w-full lg:w-72 min-h-[44px] bg-white border border-indigo-200 focus:border-indigo-600 rounded-xl px-3.5 text-sm text-slate-800 outline-none font-mono font-semibold"
                      />

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-500 mr-0.5">
                          ตั้งเวลาด่วน:
                        </span>
                        {(
                          [
                            { id: 'plus1h', label: '+1 ชม.' },
                            { id: 'tomorrow9', label: 'พรุ่งนี้ 09:00 น.' },
                            { id: 'tomorrow18', label: 'พรุ่งนี้ 18:00 น.' },
                          ] as const
                        ).map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setArtStatus('published');
                              setArtPublishedAt(computeBangkokSchedulePreset(preset.id));
                            }}
                            className="min-h-[36px] px-2.5 rounded-lg bg-white hover:bg-indigo-600 text-slate-700 hover:text-white border border-indigo-200 hover:border-indigo-600 text-[11px] font-bold transition-colors cursor-pointer font-heading"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="text-xs font-semibold flex flex-wrap items-center gap-2">
                      {artStatus === 'draft' ? (
                        <span className="inline-flex items-center gap-1.5 text-amber-800 bg-amber-100/80 border border-amber-200 px-2.5 py-1 rounded-lg">
                          <FileEdit className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            สถานะเป็น ฉบับร่าง — บทความจะยังไม่แสดงบนหน้าเว็บ
                            {editorPublishedAtPreview.iso
                              ? ` (บันทึกเวลาตั้งไว้: ${formatThaiDateTime(editorPublishedAtPreview.iso)})`
                              : ''}
                          </span>
                        </span>
                      ) : editorPublishedAtPreview.isScheduledActive &&
                        editorPublishedAtPreview.iso ? (
                        <span className="inline-flex items-center gap-1.5 text-indigo-800 bg-indigo-100 border border-indigo-200 px-2.5 py-1 rounded-lg">
                          <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            ตั้งเวลาไว้ — จะขึ้นหน้าเว็บอัตโนมัติในวันที่{' '}
                            {formatThaiDateTime(editorPublishedAtPreview.iso)}
                          </span>
                        </span>
                      ) : editorPublishedAtPreview.iso ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-800 bg-emerald-100/80 border border-emerald-200 px-2.5 py-1 rounded-lg">
                          <Globe className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            ถึงเวลาแล้ว — เผยแพร่ทันที (อ้างอิงวันเผยแพร่:{' '}
                            {formatThaiDateTime(editorPublishedAtPreview.iso)})
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-emerald-800 bg-white border border-emerald-200 px-2.5 py-1 rounded-lg">
                          <Globe className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                          <span>ไม่ระบุเวลา = เผยแพร่ทันทีเหมือนเดิม</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="md:col-span-5">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      ลิงก์ Slug (ภาษาอังกฤษ)
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น nike-air-max-review (ปล่อยว่างจะสร้างให้อัตโนมัติ)"
                      value={artSlug}
                      onChange={(e) => setArtSlug(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      หมวดหมู่ (Category)
                    </label>
                    <select
                      value={artCategory}
                      onChange={(e) => setArtCategory(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none font-semibold"
                    >
                      {DEFAULT_ARTICLE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      {artCategory && !DEFAULT_ARTICLE_CATEGORIES.includes(artCategory) && (
                        <option value={artCategory}>{artCategory}</option>
                      )}
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      เวลาอ่าน (Read Time)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="เช่น 4 min read"
                      value={artReadTime}
                      onChange={(e) => setArtReadTime(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl px-4 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-semibold"
                    />
                  </div>

                  {/* WordPress-style Placement & Sort Order Selector */}
                  <div className="md:col-span-12 bg-slate-50 border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    <div className="md:col-span-8">
                      <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                        ตำแหน่งจัดวางบนหน้าเว็บ (Placement)
                      </label>
                      <select
                        value={artPlacement}
                        onChange={(e) =>
                          setArtPlacement(normalizeArticlePlacement(e.target.value))
                        }
                        className="w-full min-h-[44px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none font-semibold"
                      >
                        {ARTICLE_PLACEMENT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-4">
                      <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                        ลำดับการแสดงผล (Sort Order)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={artSortOrder}
                        onChange={(e) => setArtSortOrder(e.target.value)}
                        placeholder="0"
                        className="w-full min-h-[44px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none font-mono font-bold"
                      />
                    </div>

                    <p className="md:col-span-12 text-[11px] text-slate-500 -mt-1">
                      ใส่เลขน้อยขึ้นก่อน เช่น <strong className="text-slate-700">1, 2, 3</strong> เพื่อล็อกลำดับในโซนที่เลือก (ค่า <code className="font-mono text-slate-700">0</code> = เรียงตามเวลาล่าสุดอัตโนมัติ)
                    </p>
                  </div>

                  {/* Multi-Image Uploader (Cover + Gallery -> Cloudflare R2 + Magazine Cutout Studio + 1-click insert) */}
                  <div className="md:col-span-12">
                    <MultiImageUploader
                      label="รูปปกและแกลเลอรีบทความ (Cover & Gallery Images)"
                      values={artGalleryImages}
                      onChange={handleGalleryImagesChange}
                      onInsertImage={handleInsertGalleryImage}
                      folder="articles"
                      adminPassword={activeAdminPassword}
                      currentCredit={artImageCredit}
                      onCreditChange={(credit) => {
                        if (credit.trim()) {
                          setArtImageCredit(credit.trim());
                          setArtShowImageCredit(true);
                        }
                      }}
                      helperText="รองรับอัปโหลดหลายรูปพร้อมกัน รูปแรกจะเป็นภาพปกอัตโนมัติ กด 'ไดคัท / แต่งพื้นหลัง' เพื่อตัดฉากหลังรองเท้าสไตล์นิตยสาร หรือกด 'เต็ม / ซ้าย / ขวา' ใต้รูปเพื่อแทรกลงเนื้อหา"
                    />
                  </div>

                  {/* Optional Image Credit (Magazine plain text Photo: / Image:, NO watermark, NO link) */}
                  <div className="md:col-span-12 bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={artShowImageCredit}
                          onChange={(e) => setArtShowImageCredit(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 cursor-pointer"
                        />
                        <span className="text-xs sm:text-sm font-bold text-slate-900 font-heading">
                          แสดงเครดิตรูปภาพ (Photo: / Image:)
                        </span>
                      </label>
                      <span className="text-[11px] text-slate-500">
                        แสดงข้อความจางๆ ใต้ภาพสไตล์นิตยสาร (plain text ไม่มีลิงก์ ไม่มีลายน้ำ)
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-500 mr-1">
                        เติมคำนำหน้าด่วน:
                      </span>
                      {(
                        [
                          { label: 'Photo: @username', value: 'Photo: @' },
                          { label: 'Image: Brand', value: 'Image: ' },
                          { label: 'Image: Via Social Media', value: 'Image: Via Social Media' },
                        ] as const
                      ).map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setArtShowImageCredit(true);
                            if (preset.value === 'Image: Via Social Media') {
                              setArtImageCredit(preset.value);
                            } else {
                              const stripped = artImageCredit
                                .trim()
                                .replace(/^(?:photo\s*[:：]|image\s*[:：]|cr(?:\.|\s*[:：]|\s+)|credit\s*[:：]?)\s*/i, '')
                                .replace(/^@+/, '');
                              setArtImageCredit(
                                stripped ? `${preset.value}${stripped}` : preset.value
                              );
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-900 text-slate-700 hover:text-white border border-slate-200 hover:border-slate-900 text-[11px] font-mono font-semibold transition-colors cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <input
                        type="text"
                        placeholder="เช่น Photo: @username, Image: Brand, Image: Via Social Media"
                        value={artImageCredit}
                        onChange={(e) => setArtImageCredit(e.target.value)}
                        className="flex-1 min-w-0 min-h-[42px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-medium"
                      />
                      {artShowImageCredit && formatImageCredit(artImageCredit) && (
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 bg-white border border-slate-200 px-3 py-2 rounded-xl shrink-0">
                          <span>แสดงจริง:</span>
                          <span className="text-[11px] text-neutral-400 tracking-wide font-sans">
                            {formatImageCredit(artImageCredit)}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Extracted / Editable Hashtags */}
                  <div className="md:col-span-12 bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wider font-heading flex items-center gap-1.5">
                        <Hash className="w-3.5 h-3.5 text-emerald-600" />
                        <span>แท็กบทความ (#Tags สำหรับแชร์ Facebook)</span>
                      </label>
                      <span className="text-[11px] text-slate-500">
                        ดึงอัตโนมัติจากโหมด Quick Post หรือพิมพ์เพิ่มได้
                      </span>
                    </div>

                    {artTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {artTags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700"
                          >
                            <span>#{tag}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveTag(tag)}
                              aria-label={`ลบแท็ก ${tag}`}
                              className="text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="เพิ่มแท็ก เช่น US2TH หรือ NikeDunk แล้วกด Enter"
                        value={artTagInput}
                        onChange={(e) => setArtTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddManualTag();
                          }
                        }}
                        className="flex-1 min-w-0 min-h-[42px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-medium"
                      />
                      <button
                        type="button"
                        onClick={handleAddManualTag}
                        disabled={!artTagInput.trim()}
                        className="min-h-[42px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>เพิ่มแท็ก</span>
                      </button>
                    </div>
                  </div>

                  <div className="md:col-span-12">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-heading">
                      บทนำย่อสั้นๆ (Excerpt - แสดงในการ์ดหน้าแรกและ Google)
                    </label>
                    <textarea
                      rows={2}
                      required={editingArticleId === null}
                      placeholder="สรุปจุดเด่นของบทความ 1-2 ประโยค..."
                      value={artExcerpt}
                      onChange={(e) => setArtExcerpt(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl p-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-medium"
                    />
                  </div>

                  {/* Optional Toggleable Release Specs Table Config */}
                  <div className="md:col-span-12 bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 font-heading">
                          ตารางข้อมูลรุ่นท้ายบทความ (Release Specs — Optional)
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          เปิด/ปิดการแสดงตารางข้อมูลรุ่นได้รายบทความ • รหัสสินค้าและราคาป้ายต่างประเทศจะ<strong>ไม่ถูกใส่</strong>ในปุ่ม &ldquo;คัดลอกโพสต์ FB&rdquo;
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setArtShowReleaseSpecs((v) => !v)}
                        className={`min-h-[44px] px-4 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-heading shrink-0 ${
                          artShowReleaseSpecs
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {artShowReleaseSpecs ? 'เปิดแสดงตาราง (ON)' : 'ปิดแสดงตาราง (OFF)'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider font-heading">
                          ชื่อรุ่น (Model Name)
                        </label>
                        <input
                          type="text"
                          placeholder="เช่น Air Jordan 1 Low OG"
                          value={artModelName}
                          onChange={(e) => setArtModelName(e.target.value)}
                          className="w-full min-h-[44px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-medium"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider font-heading">
                          รหัสสินค้า (Style Code)
                        </label>
                        <input
                          type="text"
                          placeholder="เช่น CZ0790-100"
                          value={artStyleCode}
                          onChange={(e) => setArtStyleCode(e.target.value)}
                          className="w-full min-h-[44px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider font-heading">
                          วันวางจำหน่าย (Release Date)
                        </label>
                        <input
                          type="text"
                          placeholder="เช่น 15 ก.พ. 2027"
                          value={artReleaseDate}
                          onChange={(e) => setArtReleaseDate(e.target.value)}
                          className="w-full min-h-[44px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-medium"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase tracking-wider font-heading">
                          ราคาป้ายต่างประเทศ (Retail Price)
                        </label>
                        <input
                          type="text"
                          placeholder="เช่น $140 USD"
                          value={artRetailPrice}
                          onChange={(e) => setArtRetailPrice(e.target.value)}
                          className="w-full min-h-[44px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Wide Split Magazine Markdown Editor + Live Preview */}
                <MarkdownArticleEditor
                  ref={markdownEditorRef}
                  title={artTitle}
                  excerpt={artExcerpt}
                  category={artCategory}
                  readTime={artReadTime}
                  coverImgUrl={artImgUrl}
                  showImageCredit={artShowImageCredit}
                  imageCredit={artImageCredit}
                  galleryImages={artGalleryImages}
                  value={artContent}
                  onChange={setArtContent}
                  adminPassword={activeAdminPassword}
                />

                {/* Submit / Cancel Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={artSaveLoading}
                    className={`flex-1 min-h-[48px] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer font-heading shadow-md ${
                      artStatus === 'draft'
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : editorPublishedAtPreview.isScheduledActive
                        ? 'bg-indigo-600 hover:bg-indigo-700'
                        : editingArticleId !== null
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-slate-900 hover:bg-slate-800'
                    }`}
                  >
                    {editorPublishedAtPreview.isScheduledActive ? (
                      <CalendarClock className="w-4 h-4" />
                    ) : editingArticleId !== null ? (
                      <Save className="w-4 h-4" />
                    ) : (
                      <Plus className="w-5 h-5" />
                    )}
                    <span>
                      {artSaveLoading
                        ? 'กำลังบันทึกบทความ...'
                        : artStatus === 'draft'
                        ? editingArticleId !== null
                          ? 'บันทึกเป็นฉบับร่าง (Draft)'
                          : 'สร้างบทความฉบับร่าง (Draft)'
                        : editorPublishedAtPreview.isScheduledActive
                        ? editingArticleId !== null
                          ? 'อัปเดตเวลาเผยแพร่บทความ'
                          : 'ตั้งเวลาเผยแพร่บทความ'
                        : editingArticleId !== null
                        ? 'อัปเดตบทความ'
                        : 'เผยแพร่บทความขึ้นเว็บไซต์'}
                    </span>
                  </button>

                  {editingArticleId !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        resetArticleForm();
                        setArtSuccessMsg('');
                      }}
                      disabled={artSaveLoading}
                      className="sm:w-48 min-h-[48px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer font-heading border border-slate-200"
                    >
                      <X className="w-4 h-4" />
                      ยกเลิกการแก้ไข
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Article Library Grid */}
            <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-sm space-y-5 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 font-heading">
                    คลังบทความทั้งหมด ({filteredArticles.length})
                  </h2>
                  <p className="text-xs text-slate-500 font-medium">
                    กดแก้ไขเพื่อดึงเข้าสู่ Markdown Studio ด้านบน หรือกดคัดลอกโพสต์ไปวางบน Facebook ได้ทันที
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'all' as const, label: `ทั้งหมด (${articleCounts.all})` },
                    { id: 'published' as const, label: `เผยแพร่แล้ว (${articleCounts.published})` },
                    { id: 'scheduled' as const, label: `ตั้งเวลาไว้ (${articleCounts.scheduled})` },
                    { id: 'draft' as const, label: `ฉบับร่าง (${articleCounts.draft})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setArticleFilter(f.id)}
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-heading ${
                        articleFilter === f.id
                          ? f.id === 'scheduled'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={articleSearch}
                  onChange={(e) => setArticleSearch(e.target.value)}
                  placeholder="ค้นหาหัวข้อบทความ, slug หรือหมวดหมู่..."
                  className="w-full min-h-[44px] pl-10 pr-4 bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-xl text-sm text-slate-800 outline-none placeholder:text-slate-400"
                />
              </div>

              {loadingList ? (
                <div className="text-center py-10 text-xs font-bold text-slate-400">
                  กำลังโหลดบทความ...
                </div>
              ) : filteredArticles.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500 font-semibold bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  ไม่พบบทความที่ตรงกับเงื่อนไข
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredArticles.map((art) => {
                    const isEditing = editingArticleId === art.id;
                    const displayState = getArticleDisplayState(art, nowMs);
                    const isQuickPublishing = quickPublishingId === art.id;
                    const fbCaptionKey = `art-fb-${art.id}`;
                    const lineCaptionKey = `art-line-${art.id}`;
                    const galleryCount = Array.isArray(art.gallery_images)
                      ? art.gallery_images.filter(Boolean).length
                      : 0;
                    const placement = normalizeArticlePlacement(art.placement);
                    const sortOrderVal = normalizeSortOrder(art.sort_order);
                    const placementMeta = ARTICLE_PLACEMENT_OPTIONS.find(
                      (o) => o.value === placement
                    );

                    return (
                      <div
                        key={art.id}
                        className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 transition-all min-w-0 ${
                          isEditing
                            ? 'bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500/20'
                            : displayState === 'scheduled'
                            ? 'bg-indigo-50/40 border-indigo-200'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="space-y-3 min-w-0">
                          <div className="flex items-start gap-3 min-w-0">
                            <SafeImage
                              src={art.img_url}
                              alt={art.title}
                              loading="lazy"
                              className="w-16 h-16 object-cover rounded-xl border border-slate-200 bg-white shrink-0"
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full font-heading inline-flex items-center gap-1 ${
                                    displayState === 'draft'
                                      ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                      : displayState === 'scheduled'
                                      ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  }`}
                                >
                                  {displayState === 'scheduled' && (
                                    <CalendarClock className="w-3 h-3 shrink-0" />
                                  )}
                                  {displayState === 'draft'
                                    ? 'ฉบับร่าง (Draft)'
                                    : displayState === 'scheduled'
                                    ? 'ตั้งเวลาไว้'
                                    : 'เผยแพร่ (Published)'}
                                </span>
                                <span className="text-[10px] font-mono font-bold text-slate-500 uppercase">
                                  {normalizeCategoryTag(art.category)}
                                </span>
                                {placement !== 'standard' && (
                                  <span
                                    className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                                      placement === 'hero_slide'
                                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                                        : placement === 'dark_band'
                                        ? 'bg-zinc-900 text-white border-zinc-800'
                                        : 'bg-purple-50 text-purple-700 border-purple-200'
                                    }`}
                                  >
                                    {placementMeta?.shortLabel || placement}
                                    {sortOrderVal > 0 ? ` #${sortOrderVal}` : ''}
                                  </span>
                                )}
                                {placement === 'standard' && sortOrderVal > 0 && (
                                  <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                                    #{sortOrderVal}
                                  </span>
                                )}
                                {galleryCount > 1 && (
                                  <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded inline-flex items-center gap-0.5">
                                    <Images className="w-3 h-3" />
                                    {galleryCount}
                                  </span>
                                )}
                              </div>
                              <h3 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug font-heading break-words">
                                {art.title}
                              </h3>
                              <div className="text-[11px] text-slate-500 truncate">
                                /{art.slug} •{' '}
                                {formatThaiArticleDate(getArticleEffectiveDate(art))}
                              </div>
                            </div>
                          </div>

                          {displayState === 'scheduled' && art.published_at && (
                            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-100/80 border border-indigo-200 text-[11px] font-bold text-indigo-900">
                              <span className="inline-flex items-center gap-1.5">
                                <CalendarClock className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
                                <span>
                                  ขึ้นหน้าเว็บ: {formatThaiDateTime(art.published_at)}
                                </span>
                              </span>
                              <button
                                type="button"
                                disabled={isQuickPublishing}
                                onClick={() => void handleQuickPublishNow(art)}
                                className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-emerald-600 disabled:opacity-50 text-white text-[11px] font-bold transition-colors cursor-pointer font-heading shrink-0"
                              >
                                {isQuickPublishing ? 'กำลังเผยแพร่...' : 'เผยแพร่ทันที'}
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Action Buttons (Touch-Friendly >= 44px) */}
                        <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-200/80">
                          <button
                            type="button"
                            onClick={() => handleStartEditArticle(art)}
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
                            onClick={() =>
                              void handleCopyCaption(
                                fbCaptionKey,
                                art.tags && art.tags.length > 0
                                  ? buildQuickFacebookPostCaption(art)
                                  : buildArticleFacebookCaption(art),
                                'Facebook'
                              )
                            }
                            className="min-h-[44px] px-3 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-800 hover:text-white border border-blue-200 hover:border-blue-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
                          >
                            {copiedKey === fbCaptionKey ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>คัดลอกแล้ว</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>คัดลอก FB</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyCaption(
                                lineCaptionKey,
                                buildLineOpenChatCaption(art),
                                'LINE OpenChat'
                              )
                            }
                            className="min-h-[44px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 hover:border-emerald-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading"
                          >
                            {copiedKey === lineCaptionKey ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>คัดลอกแล้ว</span>
                              </>
                            ) : (
                              <>
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>LINE OpenChat</span>
                              </>
                            )}
                          </button>

                          <div className="grid grid-cols-2 gap-1.5">
                            {displayState === 'published' ? (
                              <Link
                                href={`/journal/${art.slug}`}
                                target="_blank"
                                title="ดูหน้าจริง"
                                className="min-h-[44px] px-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold inline-flex items-center justify-center transition-colors font-heading"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </Link>
                            ) : displayState === 'scheduled' ? (
                              <span
                                title={
                                  art.published_at
                                    ? `ตั้งเวลาไว้: ${formatThaiDateTime(art.published_at)}`
                                    : 'ตั้งเวลาไว้'
                                }
                                className="min-h-[44px] px-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold inline-flex items-center justify-center font-heading"
                              >
                                <CalendarClock className="w-3.5 h-3.5" />
                              </span>
                            ) : (
                              <span
                                title="ยังไม่เผยแพร่"
                                className="min-h-[44px] px-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold inline-flex items-center justify-center font-heading"
                              >
                                <FileEdit className="w-3.5 h-3.5" />
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => void handleDeleteArticle(art)}
                              title="ลบบทความ"
                              className="min-h-[44px] px-2 rounded-xl bg-white hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 text-xs font-bold inline-flex items-center justify-center transition-colors cursor-pointer font-heading"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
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
        {/* TAB 2B: SPECIAL EVENT / HOLIDAY POP-UP                  */}
        {/* ======================================================= */}
        {activeTab === 'popups' && (
          <PopupsTab
            popups={popups}
            loading={loadingPopups}
            tableMissing={popupsTableMissing}
            adminPassword={activeAdminPassword}
            onRefresh={() => void fetchPopups()}
            onToast={showToast}
          />
        )}

        {/* ======================================================= */}
        {/* TAB 3: SOURCING INQUIRIES                               */}
        {/* ======================================================= */}
        {activeTab === 'inquiries' && (
          <InquiriesTab
            inquiries={inquiries}
            loading={loadingInquiries}
            warnings={inquiryWarnings}
            adminPassword={activeAdminPassword}
            onRefresh={() => void fetchInquiries()}
            onToast={showToast}
          />
        )}

        {/* ======================================================= */}
        {/* TAB 4: REVIEWS & DELIVERIES                             */}
        {/* ======================================================= */}
        {activeTab === 'reviews' && (
          <ReviewsTab
            reviews={reviews}
            loadingReviews={loadingReviews}
            reviewsTableMissing={reviewsTableMissing}
            deliveries={deliveries}
            loadingDeliveries={loadingDeliveries}
            deliveriesTableMissing={deliveriesTableMissing}
            deliveriesSortOrderMissing={deliveriesSortOrderMissing}
            adminPassword={activeAdminPassword}
            onRefreshReviews={() => void fetchReviews()}
            onRefreshDeliveries={() => void fetchDeliveries()}
            onToast={showToast}
          />
        )}

        {/* ======================================================= */}
        {/* TAB 5: NEWSLETTER (US2TH WEEKLY DIGEST)                 */}
        {/* ======================================================= */}
        {activeTab === 'newsletter' && (
          <NewsletterTab
            adminPassword={activeAdminPassword}
            onToast={showToast}
            onSummaryChange={setNewsletterSummary}
          />
        )}

        {/* ======================================================= */}
        {/* TAB 6: CLOUDFLARE R2 STORAGE & MEDIA MANAGER            */}
        {/* ======================================================= */}
        {activeTab === 'media' && (
          <R2StoragePanel
            adminPassword={activeAdminPassword}
            onToast={showToast}
            onSummaryChange={setR2Summary}
          />
        )}
      </main>

      {/* Footer bar */}
      <footer className="w-full bg-white border-t border-slate-200 py-5 px-4 text-center text-xs text-slate-400 mt-10">
        &copy; {new Date().getFullYear()} US2TH CMS — Content Studio. แยกการจัดการคอนเทนต์ออกจากระบบบัญชีอย่างชัดเจน
      </footer>
    </div>
  );
}
