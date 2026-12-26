'use client';

import React, { useRef, useState } from 'react';
import {
  Heading2,
  Heading3,
  Bold,
  List,
  Link2,
  ImagePlus,
  UploadCloud,
  Eye,
  PenLine,
  Loader2,
  Clock,
} from 'lucide-react';
import { renderMarkdownBlocks } from '@/lib/markdownRenderer';
import { normalizeCategoryTag } from '@/lib/articleUtils';
import { compressImageToWebP } from '@/lib/imageCompressor';
import SafeImage from '@/components/SafeImage';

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

export default function MarkdownArticleEditor({
  title,
  excerpt,
  category,
  readTime,
  coverImgUrl,
  value,
  onChange,
  adminPassword,
}: MarkdownArticleEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const inlineFileRef = useRef<HTMLInputElement>(null);
  const [mobileMode, setMobileMode] = useState<'write' | 'preview'>('write');
  const [uploadingInline, setUploadingInline] = useState(false);
  const [inlineError, setInlineError] = useState('');

  const insertSnippet = (
    prefix: string,
    suffix = '',
    placeholder = 'ข้อความ',
    blockLevel = false
  ) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${blockLevel && value ? '\n\n' : ''}${prefix}${placeholder}${suffix}`);
      return;
    }

    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholder;
    const before = value.slice(0, start);
    const after = value.slice(end);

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
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursorStart, cursorEnd);
    });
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
        maxWidth: 1000,
        quality: 0.75,
      });

      const formData = new FormData();
      formData.append('file', compressed.file);
      formData.append('folder', 'inline');

      const res = await fetch('/api/cms/upload', {
        method: 'POST',
        headers: { 'x-admin-password': adminPassword },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.url) {
        throw new Error(data.error || 'อัปโหลดรูปแทรกไม่สำเร็จ');
      }

      insertSnippet('![คำอธิบายรูป](', ')', data.url, true);
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : 'อัปโหลดรูปแทรกไม่สำเร็จ');
    } finally {
      setUploadingInline(false);
      if (inlineFileRef.current) {
        inlineFileRef.current.value = '';
      }
    }
  };

  const toolbarButtons = [
    {
      label: 'H2',
      title: 'หัวข้อย่อย H2',
      icon: Heading2,
      onClick: () => insertSnippet('## ', '', 'หัวข้อย่อยหลัก', true),
    },
    {
      label: 'H3',
      title: 'หัวข้อย่อย H3',
      icon: Heading3,
      onClick: () => insertSnippet('### ', '', 'หัวข้อย่อยรอง', true),
    },
    {
      label: 'ตัวหนา',
      title: 'ทำตัวหนา',
      icon: Bold,
      onClick: () => insertSnippet('**', '**', 'ข้อความเน้น'),
    },
    {
      label: 'ลิสต์',
      title: 'สร้างรายการ Bullet',
      icon: List,
      onClick: () => insertSnippet('- ', '', 'รายการจุดเด่น', true),
    },
    {
      label: 'ลิงก์',
      title: 'แทรกลิงก์',
      icon: Link2,
      onClick: () => insertSnippet('[', '](https://www.us2th.com)', 'คลิกดูรายละเอียด'),
    },
    {
      label: 'รูปแทรก',
      title: 'แทรกโค้ดรูปภาพด้วย URL',
      icon: ImagePlus,
      onClick: () => insertSnippet('![คำอธิบายรูป](', ')', 'https://example.com/image.jpg', true),
    },
  ];

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider font-heading">
          เนื้อหาบทความฉบับเต็ม (Markdown + Live Preview)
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

      {/* Markdown Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 p-2 bg-slate-50 border border-slate-200 rounded-2xl">
        {toolbarButtons.map((btn) => {
          const Icon = btn.icon;
          return (
            <button
              key={btn.label}
              type="button"
              onClick={btn.onClick}
              title={btn.title}
              className="min-h-[44px] px-3 rounded-xl bg-white hover:bg-slate-900 text-slate-700 hover:text-white border border-slate-200 hover:border-slate-900 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading"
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
          title="อัปโหลดรูปภาพแล้วแทรกลงในเนื้อหาอัตโนมัติ"
          className="min-h-[44px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 hover:border-emerald-600 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer font-heading"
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
              '## จุดเด่นของรุ่นนี้\n\nพิมพ์เนื้อหาบทความภาษาไทยที่นี่... ใช้ **ตัวหนา**, ลิสต์ (- รายการ), ลิงก์ [US2TH](https://www.us2th.com) หรือแทรกรูปได้ทันที'
            }
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full flex-1 min-h-[380px] bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 rounded-2xl p-4 text-sm sm:text-[15px] leading-relaxed text-slate-800 outline-none transition-all placeholder:text-slate-400 font-sans resize-y"
          />
        </div>

        {/* Right: Live Preview matching /journal/[slug] */}
        <div
          className={`flex flex-col min-w-0 ${
            mobileMode === 'write' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5 font-heading">
            <Eye className="w-3.5 h-3.5" />
            <span>Live Preview (ตัวอย่างหน้าบทความจริง)</span>
          </div>
          <div className="flex-1 min-h-[380px] max-h-[620px] overflow-y-auto bg-[#FBFBFA] border border-[#E5E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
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

            <div className="space-y-4 pt-1">
              {value.trim() ? (
                renderMarkdownBlocks(value)
              ) : (
                <p className="text-sm text-slate-400 italic">
                  เริ่มพิมพ์เนื้อหา Markdown ด้านซ้าย เพื่อดูตัวอย่างการจัดหน้าแบบเรียลไทม์...
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
