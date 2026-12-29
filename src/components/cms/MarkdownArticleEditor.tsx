'use client';

import React, { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  Heading2,
  Heading3,
  Bold,
  List,
  Link2,
  UploadCloud,
  Eye,
  PenLine,
  Loader2,
  Clock,
  Quote,
  StickyNote,
  ShoppingBag,
  Images,
  Check,
  X,
  LayoutGrid,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from 'lucide-react';
import {
  renderMarkdownBlocks,
  type ImageAlign,
  type ImageSize,
} from '@/lib/markdownRenderer';
import { formatImageCredit, normalizeCategoryTag } from '@/lib/articleUtils';
import { compressImageToWebP } from '@/lib/imageCompressor';
import SafeImage from '@/components/SafeImage';

export interface MarkdownArticleEditorHandle {
  insertBlockAtCursor: (blockText: string) => void;
}

interface MarkdownArticleEditorProps {
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  coverImgUrl: string;
  showImageCredit?: boolean;
  imageCredit?: string | null;
  galleryImages?: string[];
  value: string;
  onChange: (nextValue: string) => void;
  adminPassword: string;
}

type ToolbarActionId = 'h2' | 'h3' | 'quote' | 'note' | 'cta' | 'bold' | 'list' | 'link';

const TOOLBAR_ITEMS: Array<{
  id: ToolbarActionId;
  label: string;
  title: string;
  accent?: 'emerald' | 'amber' | 'dark';
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'h2', label: 'H2', title: 'หัวข้อย่อย H2 (## หัวข้อ)', icon: Heading2 },
  { id: 'quote', label: 'Quote', title: 'คำคม / Pull Quote (> ข้อความเด่น)', icon: Quote },
  {
    id: 'note',
    label: 'Note',
    title: 'กล่องโน้ต / สเปกสไตล์กระดาษโน้ต (:::note)',
    accent: 'amber',
    icon: StickyNote,
  },
  {
    id: 'cta',
    label: 'CTA ขายของ',
    title: 'กล่องชวนทัก ฝากกด / เช็คราคาคู่นี้ (:::cta)',
    accent: 'dark',
    icon: ShoppingBag,
  },
  { id: 'h3', label: 'H3', title: 'หัวข้อย่อยรอง H3', icon: Heading3 },
  { id: 'bold', label: 'ตัวหนา', title: 'ทำตัวหนา', icon: Bold },
  { id: 'list', label: 'ลิสต์', title: 'สร้างรายการ Bullet', icon: List },
  { id: 'link', label: 'ลิงก์', title: 'แทรกลิงก์', icon: Link2 },
];

function buildImageMarkdownToken(
  url: string,
  align: ImageAlign,
  size: ImageSize,
  caption = '',
  credit = ''
): string {
  const cleanCaption = caption.trim();
  const formattedCredit = formatImageCredit(credit);
  const metaParts = [cleanCaption, formattedCredit].filter(Boolean);
  const altPrefix = metaParts.length > 0 ? metaParts.join(' | ') : 'image';
  const layoutSpec = size === 'full' ? 'full' : `${align}-${size}`;
  return `![${altPrefix}|${layoutSpec}](${url})`;
}

const MarkdownArticleEditor = forwardRef<
  MarkdownArticleEditorHandle,
  MarkdownArticleEditorProps
>(function MarkdownArticleEditor(
  {
    title,
    excerpt,
    category,
    readTime,
    coverImgUrl,
    showImageCredit = false,
    imageCredit = null,
    galleryImages,
    value,
    onChange,
    adminPassword,
  },
  ref
) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const inlineFileRef = useRef<HTMLInputElement>(null);
  const lastSelectionRef = useRef<{ start: number; end: number } | null>(null);
  const [mobileMode, setMobileMode] = useState<'write' | 'preview'>('write');
  const [uploadingInline, setUploadingInline] = useState(false);
  const [inlineError, setInlineError] = useState('');
  const [dragOverEditor, setDragOverEditor] = useState(false);

  // Mini Gallery Picker state (pick from already-uploaded post images without re-uploading)
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);
  const [pickSize, setPickSize] = useState<ImageSize>('md');
  const [pickAlign, setPickAlign] = useState<ImageAlign>('center');
  const [pickGridCols, setPickGridCols] = useState<2 | 3>(2);
  const [pickCaption, setPickCaption] = useState('');
  const [pickCredit, setPickCredit] = useState('');

  const formattedCoverCredit = showImageCredit ? formatImageCredit(imageCredit) : '';

  const availableImages = useMemo(() => {
    const merged: string[] = [];
    if (Array.isArray(galleryImages)) {
      for (const u of galleryImages) {
        const trimmed = (u || '').trim();
        if (trimmed && !merged.includes(trimmed)) merged.push(trimmed);
      }
    }
    const cover = (coverImgUrl || '').trim();
    if (cover && !merged.includes(cover)) {
      merged.unshift(cover);
    }
    return merged;
  }, [galleryImages, coverImgUrl]);

  const activeSelectedUrls = useMemo(
    () => selectedUrls.filter((u) => availableImages.includes(u)),
    [selectedUrls, availableImages]
  );

  const syncSelection = () => {
    const el = textareaRef.current;
    if (!el) return;
    lastSelectionRef.current = {
      start: el.selectionStart ?? value.length,
      end: el.selectionEnd ?? value.length,
    };
  };

  const insertBlockText = (blockText: string) => {
    setMobileMode('write');
    const el = textareaRef.current;
    const savedSel = lastSelectionRef.current;
    const pos =
      el && document.activeElement === el
        ? (el.selectionStart ?? value.length)
        : (savedSel?.end ?? value.length);
    const safePos = Math.max(0, Math.min(pos, value.length));
    const before = value.slice(0, safePos);
    const after = value.slice(safePos);

    const leading =
      before.length > 0 && !before.endsWith('\n\n')
        ? before.endsWith('\n')
          ? '\n'
          : '\n\n'
        : '';
    const trailing =
      after.length > 0 && !after.startsWith('\n\n')
        ? after.startsWith('\n')
          ? '\n'
          : '\n\n'
        : '\n\n';

    const nextText = `${before}${leading}${blockText}${trailing}${after}`;
    onChange(nextText);

    const nextCursor = before.length + leading.length + blockText.length + trailing.length;
    lastSelectionRef.current = { start: nextCursor, end: nextCursor };

    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const insertSnippet = (
    prefix: string,
    suffix = '',
    placeholder = 'ข้อความ',
    blockLevel = false
  ) => {
    const el = textareaRef.current;
    const savedSel = lastSelectionRef.current;
    const start =
      el && document.activeElement === el
        ? (el.selectionStart ?? value.length)
        : (savedSel?.start ?? value.length);
    const end =
      el && document.activeElement === el
        ? (el.selectionEnd ?? value.length)
        : (savedSel?.end ?? value.length);

    const safeStart = Math.max(0, Math.min(start, value.length));
    const safeEnd = Math.max(safeStart, Math.min(end, value.length));

    const selected = value.slice(safeStart, safeEnd) || placeholder;
    const before = value.slice(0, safeStart);
    const after = value.slice(safeEnd);

    const needsLeadingBreak =
      blockLevel && before.length > 0 && !before.endsWith('\n\n')
        ? before.endsWith('\n')
          ? '\n'
          : '\n\n'
        : '';
    const needsTrailingBreak =
      blockLevel && after.length > 0 && !after.startsWith('\n\n')
        ? after.startsWith('\n')
          ? '\n'
          : '\n\n'
        : '';

    const inserted = `${needsLeadingBreak}${prefix}${selected}${suffix}${needsTrailingBreak}`;
    const nextText = `${before}${inserted}${after}`;
    onChange(nextText);

    const cursorStart = before.length + needsLeadingBreak.length + prefix.length;
    const cursorEnd = cursorStart + selected.length;
    lastSelectionRef.current = { start: cursorEnd, end: cursorEnd };

    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(cursorStart, cursorEnd);
      }
    });
  };

  useImperativeHandle(ref, () => ({
    insertBlockAtCursor: (blockText: string) => {
      insertBlockText(blockText);
    },
  }));

  const handleToolbarClick = (actionId: ToolbarActionId) => {
    switch (actionId) {
      case 'h2':
        insertSnippet('## ', '', 'หัวข้อย่อยหลัก', true);
        break;
      case 'h3':
        insertSnippet('### ', '', 'หัวข้อย่อยรอง', true);
        break;
      case 'quote':
        insertSnippet('> ', '', 'ประโยคเด่นหรือคำคมจากรุ่นนี้', true);
        break;
      case 'note':
        insertSnippet(
          ':::note ข้อมูลรุ่น / สเปก\n',
          '\n:::',
          '- วันวางจำหน่าย: ...\n- ไซส์ที่เปิดรับ: US 7 - 15\n- ราคาเหมาจ่าย: ทักเช็คกับแอดมิน',
          true
        );
        break;
      case 'cta':
        insertSnippet(
          ':::cta ฝากกด / เช็คราคาคู่นี้\n',
          '\n:::',
          'สนใจคู่นี้หรือหาไซส์ใหญ่ไม่เจอ? ส่งชื่อรุ่นให้ US2TH ช่วยเช็คราคาเหมาจ่ายจบหน้าบ้านได้ฟรี',
          true
        );
        break;
      case 'bold':
        insertSnippet('**', '**', 'ข้อความเน้น');
        break;
      case 'list':
        insertSnippet('- ', '', 'รายการจุดเด่น', true);
        break;
      case 'link':
        insertSnippet('[', '](https://www.us2th.com)', 'คลิกดูรายละเอียด');
        break;
    }
  };

  const handleToggleSelectGalleryImage = (url: string) => {
    setSelectedUrls((prev) => {
      const validPrev = prev.filter((item) => availableImages.includes(item));
      if (validPrev.includes(url)) {
        return validPrev.filter((item) => item !== url);
      }
      const next = [...validPrev, url];
      if (next.length >= 3) {
        setPickGridCols(3);
      } else if (next.length === 2) {
        setPickGridCols(2);
      }
      return next;
    });
  };

  const handleInsertPickedImages = () => {
    if (activeSelectedUrls.length === 0) return;

    if (activeSelectedUrls.length === 1) {
      const token = buildImageMarkdownToken(
        activeSelectedUrls[0],
        pickAlign,
        pickSize,
        pickCaption,
        pickCredit
      );
      insertBlockText(token);
    } else {
      const formattedGridCredit = formatImageCredit(pickCredit);
      const lines = activeSelectedUrls.map((u) => `![image](${u})`).join('\n');
      const gridBody = formattedGridCredit ? `${lines}\n${formattedGridCredit}` : lines;
      insertBlockText(`:::grid ${pickGridCols}\n${gridBody}\n:::`);
    }

    setSelectedUrls([]);
    setPickCaption('');
    setPickCredit('');
    setPickerOpen(false);
  };

  const handleInlineImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setInlineError('');

    if (!adminPassword) {
      setInlineError('กรุณาเข้าสู่ระบบใหม่เพื่ออัปโหลดรูปแทรก');
      return;
    }

    setUploadingInline(true);
    try {
      const compressed = await compressImageToWebP(file, {
        maxWidth: 1200,
        quality: 0.8,
      });

      const formData = new FormData();
      formData.append('file', compressed.file);
      formData.append('folder', 'inline');

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'x-admin-password': adminPassword },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.url) {
        throw new Error(data.error || 'อัปโหลดรูปแทรกไม่สำเร็จ');
      }

      insertBlockText(`![image|full](${data.url})`);
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : 'อัปโหลดรูปแทรกไม่สำเร็จ');
    } finally {
      setUploadingInline(false);
      if (inlineFileRef.current) {
        inlineFileRef.current.value = '';
      }
    }
  };

  const handleEditorDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    const types = Array.from(e.dataTransfer.types || []);
    if (types.includes('application/x-us2th-image-url') || types.includes('text/plain')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!dragOverEditor) setDragOverEditor(true);
    }
  };

  const handleEditorDrop = (e: React.DragEvent<HTMLDivElement>) => {
    setDragOverEditor(false);
    const customUrl = e.dataTransfer.getData('application/x-us2th-image-url').trim();
    const plainText = e.dataTransfer.getData('text/plain').trim();
    const droppedUrl =
      customUrl ||
      (availableImages.includes(plainText) ? plainText : '');

    if (droppedUrl) {
      e.preventDefault();
      insertBlockText(buildImageMarkdownToken(droppedUrl, pickAlign, pickSize));
    }
  };

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider font-heading">
          เนื้อหาบทความฉบับเต็ม (Magazine Markdown + Live Preview)
        </label>

        {/* Mobile Switcher (< lg) */}
        <div className="flex lg:hidden bg-slate-100 p-1 rounded-xl border border-slate-200 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setMobileMode('write')}
            className={`flex-1 sm:flex-initial min-h-[44px] px-4 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer font-heading ${
              mobileMode === 'write'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PenLine className="w-3.5 h-3.5" />
            เขียน (Markdown)
          </button>
          <button
            type="button"
            onClick={() => setMobileMode('preview')}
            className={`flex-1 sm:flex-initial min-h-[44px] px-4 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer font-heading ${
              mobileMode === 'preview'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            ดูตัวอย่าง
          </button>
        </div>
      </div>

      {/* 1-Click Magazine Formatting Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 p-2 bg-slate-50 border border-slate-200 rounded-2xl">
        {TOOLBAR_ITEMS.map((btn) => {
          const Icon = btn.icon;
          const colorClasses =
            btn.accent === 'amber'
              ? 'bg-[#FFFDF5] hover:bg-amber-500 text-amber-900 hover:text-white border-[#E5DAB5] hover:border-amber-500'
              : btn.accent === 'dark'
              ? 'bg-zinc-900 hover:bg-emerald-600 text-white border-zinc-900 hover:border-emerald-600'
              : 'bg-white hover:bg-slate-900 text-slate-700 hover:text-white border-slate-200 hover:border-slate-900';

          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => handleToolbarClick(btn.id)}
              title={btn.title}
              className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading ${colorClasses}`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{btn.label}</span>
            </button>
          );
        })}

        {/* Pick Image(s) from Uploaded Gallery Above (No Re-Upload Needed!) */}
        <button
          type="button"
          onClick={() => setPickerOpen((prev) => !prev)}
          title="เลือกรูปจากแกลเลอรีที่อัปโหลดไว้ด้านบน (รองรับเลือกหลายรูปวางเป็น Grid)"
          className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading ${
            pickerOpen
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
              : 'bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border-emerald-200 hover:border-emerald-600'
          }`}
        >
          <Images className="w-3.5 h-3.5" />
          <span>เลือกรูปจากด้านบน</span>
          {availableImages.length > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                pickerOpen ? 'bg-white/20 text-white' : 'bg-white text-emerald-700'
              }`}
            >
              {availableImages.length}
            </span>
          )}
        </button>

        {/* Optional direct inline file upload */}
        <input
          ref={inlineFileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          onChange={handleInlineImageUpload}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploadingInline}
          onClick={() => inlineFileRef.current?.click()}
          title="อัปโหลดรูปใหม่จากเครื่องขึ้น R2 แล้วแทรกลงในเนื้อหาทันที"
          className="min-h-[42px] px-3 rounded-xl bg-white hover:bg-slate-900 text-slate-700 hover:text-white border border-slate-200 hover:border-slate-900 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading"
        >
          {uploadingInline ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <UploadCloud className="w-3.5 h-3.5" />
          )}
          <span>{uploadingInline ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปเพิ่ม'}</span>
        </button>
      </div>

      {/* Mini Gallery Picker Popover Panel */}
      {pickerOpen && (
        <div className="bg-white border-2 border-emerald-500/40 rounded-2xl p-4 sm:p-5 shadow-md space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 font-heading flex items-center gap-1.5">
                <Images className="w-4 h-4 text-emerald-600" />
                <span>เลือกรูปจากคลังด้านบนมาแทรกลงเนื้อหา</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                แตะเลือก 1 รูปเพื่อปรับขนาด/ตำแหน่ง (เล็ก-กลาง-ใหญ่ / ซ้าย-กลาง-ขวา) หรือเลือก 2 รูปขึ้นไปเพื่อวางเป็นตาราง Grid
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              aria-label="ปิดหน้าต่างเลือกรูป"
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {availableImages.length === 0 ? (
            <div className="py-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 px-4">
              <p className="text-xs font-bold text-slate-600 font-heading">
                ยังไม่มีรูปในแกลเลอรีด้านบน
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                อัปโหลดรูปในช่อง &ldquo;รูปปกและแกลเลอรีบทความ&rdquo; ด้านบนก่อน แล้วรูปทั้งหมดจะขึ้นมาให้กดเลือกที่นี่ทันที
              </p>
            </div>
          ) : (
            <>
              {/* Clickable Thumbnail Selector Grid */}
              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
                {availableImages.map((url, idx) => {
                  const selOrder = activeSelectedUrls.indexOf(url);
                  const isSelected = selOrder !== -1;

                  return (
                    <button
                      key={`pick-${url}-${idx}`}
                      type="button"
                      onClick={() => handleToggleSelectGalleryImage(url)}
                      className={`group relative aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-slate-100 ${
                        isSelected
                          ? 'border-emerald-600 ring-2 ring-emerald-500/25 scale-[0.98]'
                          : 'border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <SafeImage
                        src={url}
                        alt={`รูปที่ ${idx + 1}`}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      <span
                        className={`absolute top-1.5 left-1.5 min-w-5 h-5 px-1 rounded-full text-[10px] font-mono font-bold flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-black/55 text-white/90'
                        }`}
                      >
                        {isSelected ? selOrder + 1 : `#${idx + 1}`}
                      </span>
                      {isSelected && (
                        <span className="absolute inset-0 bg-emerald-600/20 flex items-center justify-center">
                          <span className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow">
                            <Check className="w-4 h-4" />
                          </span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Layout & Size Controls */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 sm:p-4 space-y-3">
                {activeSelectedUrls.length <= 1 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Size Selector */}
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider font-heading">
                        ขนาดรูปภาพ (Size)
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'sm', label: 'เล็ก (sm)' },
                            { id: 'md', label: 'กลาง (md)' },
                            { id: 'full', label: 'ใหญ่ (full)' },
                          ] as const
                        ).map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setPickSize(s.id);
                              if (s.id === 'full') setPickAlign('center');
                            }}
                            className={`min-h-[38px] px-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-heading ${
                              pickSize === s.id
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Alignment Selector */}
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider font-heading">
                        ตำแหน่งจัดวาง (Alignment)
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'left', label: 'ชิดซ้าย', icon: AlignLeft },
                            { id: 'center', label: 'กึ่งกลาง', icon: AlignCenter },
                            { id: 'right', label: 'ชิดขวา', icon: AlignRight },
                          ] as const
                        ).map((a) => {
                          const Icon = a.icon;
                          const isActive =
                            pickSize === 'full' ? a.id === 'center' : pickAlign === a.id;
                          return (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => {
                                setPickAlign(a.id);
                                if (a.id !== 'center' && pickSize === 'full') {
                                  setPickSize('md');
                                }
                              }}
                              className={`min-h-[38px] px-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1 transition-colors cursor-pointer font-heading ${
                                isActive
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              <span>{a.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Multi-Image Grid Mode (2+ selected) */
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider font-heading flex items-center gap-1.5">
                      <LayoutGrid className="w-3.5 h-3.5 text-emerald-600" />
                      <span>โหมดตารางหลายรูป (เลือกไว้ {activeSelectedUrls.length} รูป)</span>
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { cols: 2 as const, label: 'ตารางคู่ 2 คอลัมน์ (:::grid 2)' },
                          { cols: 3 as const, label: 'ตาราง 3 คอลัมน์ (:::grid 3)' },
                        ]
                      ).map((opt) => (
                        <button
                          key={opt.cols}
                          type="button"
                          onClick={() => setPickGridCols(opt.cols)}
                          className={`min-h-[42px] px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-heading ${
                            pickGridCols === opt.cols
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Optional Editorial Caption & Credit (Photo: / Image:) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200/80">
                  {activeSelectedUrls.length <= 1 && (
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider font-heading">
                        คำบรรยายภาพ (Caption — ไม่บังคับ)
                      </label>
                      <input
                        type="text"
                        placeholder="เช่น ดีเทลพื้นยางและโลโก้รุ่นพิเศษ"
                        value={pickCaption}
                        onChange={(e) => setPickCaption(e.target.value)}
                        className="w-full min-h-[38px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3 text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
                      />
                    </div>
                  )}

                  <div
                    className={`space-y-1 ${
                      activeSelectedUrls.length > 1 ? 'md:col-span-2' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider font-heading">
                        เครดิตภาพ (Photo: / Image: — ไม่บังคับ)
                      </label>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { label: 'Photo:', val: 'Photo: @' },
                            { label: 'Image:', val: 'Image: ' },
                            { label: 'Via Social Media', val: 'Image: Via Social Media' },
                          ] as const
                        ).map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() => setPickCredit(p.val)}
                            className="px-1.5 py-0.5 rounded bg-white hover:bg-slate-900 text-slate-600 hover:text-white border border-slate-200 text-[10px] font-mono font-semibold transition-colors cursor-pointer"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      placeholder="เช่น Photo: @username, Image: Brand, Image: Via Social Media"
                      value={pickCredit}
                      onChange={(e) => setPickCredit(e.target.value)}
                      className="w-full min-h-[38px] bg-white border border-slate-200 focus:border-slate-900 rounded-xl px-3 text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
                    />
                  </div>
                </div>

                {/* Confirm / Clear Action Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
                  <span className="text-[11px] font-mono text-slate-500 truncate">
                    {activeSelectedUrls.length === 0
                      ? 'คลิกเลือกรูปด้านบนอย่างน้อย 1 รูป'
                      : activeSelectedUrls.length === 1
                      ? `โค้ด: ${buildImageMarkdownToken('...', pickAlign, pickSize, pickCaption, pickCredit)}`
                      : `โค้ด: :::grid ${pickGridCols} (${activeSelectedUrls.length} รูป)`}
                  </span>

                  <div className="flex items-center gap-2 shrink-0">
                    {activeSelectedUrls.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedUrls([])}
                        className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 text-xs font-bold cursor-pointer font-heading"
                      >
                        ล้างที่เลือก
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={activeSelectedUrls.length === 0}
                      onClick={handleInsertPickedImages}
                      className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-heading shadow-xs"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {activeSelectedUrls.length > 1
                          ? `แทรกตาราง ${activeSelectedUrls.length} รูป`
                          : 'แทรกรูปลงเนื้อหา'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {inlineError && (
        <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          {inlineError}
        </p>
      )}

      {/* Split View: Desktop 50/50 | Mobile Tabbed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Left: Markdown Textarea (supports Drag & Drop from Gallery above) */}
        <div
          onDragOver={handleEditorDragOver}
          onDragLeave={() => setDragOverEditor(false)}
          onDrop={handleEditorDrop}
          className={`relative flex flex-col min-w-0 ${
            mobileMode === 'preview' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center justify-between font-heading">
            <span>Markdown Editor (ลากรูปจากด้านบนมาวางได้)</span>
            <span>{value.length.toLocaleString()} ตัวอักษร</span>
          </div>

          <textarea
            ref={textareaRef}
            rows={16}
            required
            placeholder={
              'ย่อหน้าแรกจะแสดงใหญ่ขึ้นแบบ Lead นิตยสารอัตโนมัติ...\n\nกด "เลือกรูปจากด้านบน" เพื่อแทรก 1 รูป (เล็ก/กลาง/ใหญ่ + ซ้าย/กลาง/ขวา) หรือเลือกหลายรูปวางเป็นตาราง Grid\n\nตัวอย่างใส่คำบรรยายและเครดิตภาพ:\n![ดีเทลรองเท้าคู่สีใหม่ | Photo: @username|full](https://...)\n![Image: Brand|left-md](https://...)\n![Image: Via Social Media|full](https://...)'
            }
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              syncSelection();
            }}
            onSelect={syncSelection}
            onKeyUp={syncSelection}
            onClick={syncSelection}
            onBlur={syncSelection}
            className={`w-full flex-1 min-h-[380px] rounded-2xl p-4 text-sm sm:text-[15px] leading-relaxed text-slate-800 outline-none transition-all placeholder:text-slate-400 font-sans resize-y border ${
              dragOverEditor
                ? 'bg-emerald-50/50 border-emerald-500 ring-2 ring-emerald-500/30'
                : 'bg-slate-50 border-slate-200 focus:bg-white focus:border-slate-900'
            }`}
          />

          {dragOverEditor && (
            <div className="pointer-events-none absolute inset-x-3 bottom-3 top-8 rounded-xl bg-emerald-600/10 border-2 border-dashed border-emerald-500 flex items-center justify-center">
              <span className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold font-heading shadow-md">
                ปล่อยเมาส์เพื่อแทรกรูปลงในบทความ
              </span>
            </div>
          )}
        </div>

        {/* Right: Live Preview matching /journal/[slug] 100% */}
        <div
          className={`flex flex-col min-w-0 ${
            mobileMode === 'write' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5 font-heading">
            <Eye className="w-3.5 h-3.5" />
            <span>Live Preview (ตรงกับหน้าบทความจริง 100%)</span>
          </div>
          <div className="flex-1 min-h-[380px] max-h-[680px] overflow-y-auto bg-[#FBFBFA] border border-[#E5E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="bg-[#111111] text-white px-2.5 py-1 rounded text-[10px] font-mono font-semibold uppercase tracking-widest">
                {normalizeCategoryTag(category)}
              </span>
              <span className="text-[#666666] inline-flex items-center gap-1 font-sans">
                <Clock className="w-3.5 h-3.5" />
                {readTime || '4 min read'}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-[#111111] leading-[1.35] font-heading break-words">
              {title.trim() || 'พาดหัวบทความของคุณจะแสดงที่นี่...'}
            </h2>

            {coverImgUrl.trim() && (
              <div>
                <div className="w-full aspect-[16/10] rounded-none overflow-hidden bg-neutral-50 border border-neutral-200/80">
                  <SafeImage
                    src={coverImgUrl}
                    alt={title || 'Cover preview'}
                    className="block w-full h-full object-cover"
                  />
                </div>
                {formattedCoverCredit && (
                  <p className="mt-2 text-[11px] text-neutral-400 tracking-wide font-sans text-left">
                    {formattedCoverCredit}
                  </p>
                )}
              </div>
            )}

            {excerpt.trim() && (
              <div className="border-l-2 border-[#059669] bg-white px-4 py-3 rounded-r-xl text-[#444444] text-sm leading-[1.7] font-sans break-words">
                {excerpt}
              </div>
            )}

            <div className="flow-root space-y-4 pt-1">
              {value.trim() ? (
                renderMarkdownBlocks(value)
              ) : (
                <p className="text-sm text-slate-400 italic">
                  เริ่มพิมพ์เนื้อหาหรือกดปุ่ม &ldquo;เลือกรูปจากด้านบน&rdquo; เพื่อดูตัวอย่างการจัดหน้าแบบนิตยสารเรียลไทม์...
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default MarkdownArticleEditor;
