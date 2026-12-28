'use client';

import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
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
} from 'lucide-react';
import { renderMarkdownBlocks } from '@/lib/markdownRenderer';
import { normalizeCategoryTag } from '@/lib/articleUtils';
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

  const syncSelection = () => {
    const el = textareaRef.current;
    if (!el) return;
    lastSelectionRef.current = {
      start: el.selectionStart ?? value.length,
      end: el.selectionEnd ?? value.length,
    };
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

      insertSnippet('![image|full](', ')', data.url, true);
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : 'อัปโหลดรูปแทรกไม่สำเร็จ');
    } finally {
      setUploadingInline(false);
      if (inlineFileRef.current) {
        inlineFileRef.current.value = '';
      }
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
          title="อัปโหลดรูปภาพขึ้น R2 แล้วแทรกลงในเนื้อหาอัตโนมัติ"
          className="min-h-[42px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 hover:border-emerald-600 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading"
        >
          {uploadingInline ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <UploadCloud className="w-3.5 h-3.5" />
          )}
          <span>{uploadingInline ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปแทรก'}</span>
        </button>
      </div>

      {inlineError && (
        <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          {inlineError}
        </p>
      )}

      {/* Split View: Desktop 50/50 | Mobile Tabbed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Left: Markdown Textarea */}
        <div
          className={`flex flex-col min-w-0 ${
            mobileMode === 'preview' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center justify-between font-heading">
            <span>Markdown Editor</span>
            <span>{value.length.toLocaleString()} ตัวอักษร</span>
          </div>
          <textarea
            ref={textareaRef}
            rows={16}
            required
            placeholder={
              'ย่อหน้าแรกจะแสดงใหญ่ขึ้นแบบ Lead นิตยสารอัตโนมัติ...\n\nกดปุ่ม "เต็ม / ซ้าย / ขวา" ใต้รูปด้านบนเพื่อแทรกรูปได้ทันที หรือใช้แถบปุ่มลัด Quote, Note, H2, CTA ขายของ ด้านบน'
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
            className="w-full flex-1 min-h-[380px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-2xl p-4 text-sm sm:text-[15px] leading-relaxed text-slate-800 outline-none transition-all placeholder:text-slate-400 font-sans resize-y"
          />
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
              <div className="w-full aspect-[16/10] rounded-xl overflow-hidden bg-[#F4F4F0] border border-[#E5E5E0]">
                <SafeImage
                  src={coverImgUrl}
                  alt={title || 'Cover preview'}
                  className="w-full h-full object-cover"
                />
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
                  เริ่มพิมพ์เนื้อหาหรือกดปุ่มลัดด้านบน เพื่อดูตัวอย่างการจัดหน้าแบบนิตยสารเรียลไทม์...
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
