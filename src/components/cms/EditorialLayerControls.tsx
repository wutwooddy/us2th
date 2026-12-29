'use client';

import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Trash2,
  Type,
  UploadCloud,
} from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import type {
  BackTextStyle,
  EditorialLayerState,
  StoryBlendMode,
} from '@/lib/editorialStudioLayers';

type LayerSubTab = 'story' | 'text' | 'finish';

interface EditorialLayerControlsProps {
  layers: EditorialLayerState;
  onChange: (updater: (prev: EditorialLayerState) => EditorialLayerState) => void;
  galleryImages: string[];
  onPickStoryGalleryUrl: (url: string, index: number) => void;
  onUploadStoryFile: (file: File) => void;
  disabled?: boolean;
}

const BLEND_MODE_OPTIONS: Array<{ id: StoryBlendMode; label: string }> = [
  { id: 'normal', label: 'Normal' },
  { id: 'multiply', label: 'Multiply' },
  { id: 'screen', label: 'Screen' },
  { id: 'overlay', label: 'Overlay' },
  { id: 'soft-light', label: 'Soft Light' },
];

const QUICK_HEADLINES = ['TOKYO', 'NEW YORK', 'KOBE', '2026', 'US2TH'];

export default function EditorialLayerControls({
  layers,
  onChange,
  galleryImages,
  onPickStoryGalleryUrl,
  onUploadStoryFile,
  disabled = false,
}: EditorialLayerControlsProps) {
  const [subTab, setSubTab] = useState<LayerSubTab>('story');
  const storyFileRef = useRef<HTMLInputElement>(null);

  const hasStoryBg = Boolean(layers.story.imageElement);
  const hasBackText = Boolean(layers.backText.text.trim());
  const hasGrain = layers.finish.filmGrainEnabled && layers.finish.filmGrainAmount > 0;

  return (
    <div className="bg-white border border-neutral-200 rounded-sm p-4 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-2.5">
        <span className="text-xs font-bold text-neutral-900 font-heading inline-flex items-center gap-1.5">
          <Layers className="w-4 h-4 text-emerald-600" />
          <span>Editorial Layer Studio (Mini Photoshop)</span>
        </span>
        <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
          BEHIND CUTOUT
        </span>
      </div>

      {/* Sub-Tabs: Story BG | Back Text | Magazine Finish */}
      <div className="grid grid-cols-3 gap-1">
        {(
          [
            { id: 'story' as const, label: 'ฉากหลังซ้อน', icon: ImageIcon, active: hasStoryBg },
            { id: 'text' as const, label: 'ตัวหนังสือหลัง', icon: Type, active: hasBackText },
            { id: 'finish' as const, label: 'เอฟเฟกต์ฟิล์ม', icon: Film, active: hasGrain },
          ]
        ).map((tab) => {
          const Icon = tab.icon;
          const isCurrent = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[36px] px-2 rounded-sm border text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer font-heading ${
                isCurrent
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
              {tab.active && (
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isCurrent ? 'bg-emerald-400' : 'bg-emerald-600'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* ============================================================= */}
      {/* TAB 1: STORY BACKGROUND OVERLAY                               */}
      {/* ============================================================= */}
      {subTab === 'story' && (
        <div className="space-y-3 pt-1">
          <input
            ref={storyFileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadStoryFile(f);
              if (storyFileRef.current) storyFileRef.current.value = '';
            }}
            className="hidden"
          />

          {layers.story.error && (
            <div className="p-2 rounded-sm bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span className="break-words">{layers.story.error}</span>
            </div>
          )}

          {/* Upload / Clear Story Background Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-neutral-50 border border-neutral-200/80 rounded-sm p-2.5">
            <div className="min-w-0 flex-1 text-[11px] text-neutral-600">
              {layers.story.isLoading ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>กำลังโหลดภาพฉากหลังซ้อน...</span>
                </span>
              ) : hasStoryBg ? (
                <span className="font-semibold text-neutral-800 truncate block">
                  ฉากหลัง: {layers.story.imageLabel || 'ภาพที่เลือกไว้'}
                </span>
              ) : (
                <span>เลือกภาพเมือง คอมิก หรือดีเทลมาซ้อนหลังรองเท้าที่ไดคัทแล้ว</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={disabled || layers.story.isLoading}
                onClick={() => storyFileRef.current?.click()}
                className="min-h-[32px] px-2.5 rounded-sm bg-[#111111] hover:bg-neutral-800 disabled:opacity-40 text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer font-heading"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>อัปโหลดรูป</span>
              </button>

              {hasStoryBg && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      story: {
                        ...prev.story,
                        imageUrl: '',
                        imageLabel: '',
                        imageElement: null,
                        error: '',
                      },
                    }))
                  }
                  title="ลบฉากหลังซ้อน"
                  className="min-h-[32px] px-2 rounded-sm bg-white hover:bg-red-50 text-neutral-500 hover:text-red-600 border border-neutral-200 hover:border-red-200 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Pick Story Image from Post Gallery (1-click via /api/cms/image-proxy) */}
          {galleryImages.length > 0 && (
            <div className="space-y-1">
              <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500">
                หรือเลือกรูปที่ 2 จากแกลเลอรีโพสต์นี้ ({galleryImages.length} รูป)
              </span>
              <div className="grid grid-cols-6 gap-1.5 max-h-[78px] overflow-y-auto pr-0.5">
                {galleryImages.map((url, idx) => (
                  <button
                    key={`story-gal-${url}-${idx}`}
                    type="button"
                    disabled={disabled || layers.story.isLoading}
                    onClick={() => onPickStoryGalleryUrl(url, idx)}
                    title={`ใช้รูป #${idx + 1} เป็นฉากหลังซ้อน`}
                    className="group relative aspect-square rounded-none overflow-hidden border border-neutral-200 hover:border-emerald-600 bg-neutral-100 cursor-pointer disabled:opacity-40"
                  >
                    <SafeImage
                      src={url}
                      alt={`ฉากหลัง #${idx + 1}`}
                      loading="lazy"
                      className="block w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <span className="absolute bottom-0.5 right-0.5 px-1 bg-black/65 text-white text-[9px] font-mono font-bold">
                      #{idx + 1}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Story Controls (active once a story image is selected) */}
          {hasStoryBg && (
            <div className="space-y-2.5 pt-2 border-t border-neutral-100">
              {/* Zoom + Pan X + Pan Y */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-mono text-neutral-600">
                    <span>Zoom</span>
                    <span className="font-bold text-neutral-900">
                      {layers.story.zoom.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={2.5}
                    step={0.05}
                    value={layers.story.zoom}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        story: { ...prev.story, zoom: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#059669] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-mono text-neutral-600">
                    <span>Pan X</span>
                    <span>{layers.story.panX}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={layers.story.panX}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        story: { ...prev.story, panX: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#059669] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-mono text-neutral-600">
                    <span>Pan Y</span>
                    <span>{layers.story.panY}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={layers.story.panY}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        story: { ...prev.story, panY: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#059669] cursor-pointer"
                  />
                </div>
              </div>

              {/* Opacity + Blur + Grayscale */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-mono text-neutral-600">
                    <span>Opacity</span>
                    <span className="font-bold text-neutral-900">{layers.story.opacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={layers.story.opacity}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        story: { ...prev.story, opacity: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#059669] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-mono text-neutral-600">
                    <span>Blur</span>
                    <span>{layers.story.blur}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={16}
                    step={1}
                    value={layers.story.blur}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        story: { ...prev.story, blur: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#059669] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-mono text-neutral-600">
                    <span>ขาวดำ</span>
                    <span>{layers.story.grayscale}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={layers.story.grayscale}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        story: { ...prev.story, grayscale: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#059669] cursor-pointer"
                  />
                </div>
              </div>

              {/* Blend Mode + Color Tint Toggle */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10px] font-mono font-bold uppercase text-neutral-500 mr-1">
                    Blend:
                  </span>
                  {BLEND_MODE_OPTIONS.map((bm) => (
                    <button
                      key={bm.id}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          story: { ...prev.story, blendMode: bm.id },
                        }))
                      }
                      className={`px-2 py-1 rounded-xs border text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                        layers.story.blendMode === bm.id
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      {bm.label}
                    </button>
                  ))}
                </div>

                <label className="flex items-center justify-between gap-2 bg-neutral-50 border border-neutral-200/80 rounded-sm px-2.5 py-2 cursor-pointer select-none">
                  <span className="text-[11px] font-bold text-neutral-800 font-heading">
                    ย้อมโทนสีตามพื้นหลัง/รองเท้า (Color Tint)
                  </span>
                  <input
                    type="checkbox"
                    checked={layers.story.colorTint}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        story: { ...prev.story, colorTint: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[#059669] cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* TAB 2: BACK TEXT / MAGAZINE HEADLINE (BEHIND SNEAKER)         */}
      {/* ============================================================= */}
      {subTab === 'text' && (
        <div className="space-y-3 pt-1">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <label className="text-[11px] font-bold text-neutral-700 font-heading">
                ข้อความยักษ์หลังรองเท้า (เรนเดอร์ซ้อนหลังตัวรองเท้า)
              </label>
              {hasBackText && (
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      backText: { ...prev.backText, text: '' },
                    }))
                  }
                  className="text-[10px] font-bold text-red-600 hover:text-red-800 cursor-pointer"
                >
                  ล้างข้อความ
                </button>
              )}
            </div>

            <input
              type="text"
              maxLength={32}
              placeholder="เช่น TOKYO, NEW YORK, KOBE, 2026"
              value={layers.backText.text}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  backText: { ...prev.backText, text: e.target.value },
                }))
              }
              className="w-full min-h-[38px] bg-neutral-50 border border-neutral-200 focus:bg-white focus:border-[#111111] rounded-sm px-3 text-xs font-mono font-bold tracking-wider text-neutral-900 outline-none placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-neutral-400"
            />

            <div className="flex flex-wrap items-center gap-1">
              {QUICK_HEADLINES.map((word) => (
                <button
                  key={word}
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      backText: { ...prev.backText, text: word },
                    }))
                  }
                  className="px-2 py-0.5 rounded-xs bg-neutral-100 hover:bg-[#111111] text-neutral-700 hover:text-white text-[10px] font-mono font-bold transition-colors cursor-pointer"
                >
                  {word}
                </button>
              ))}
            </div>
          </div>

          {/* Solid vs Outline + Color */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <span className="block text-[10px] font-mono font-bold uppercase text-neutral-500">
                รูปแบบตัวอักษร
              </span>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'solid' as BackTextStyle, label: 'Solid (ทึบ)' },
                    { id: 'outline' as BackTextStyle, label: 'Outline (ขอบ)' },
                  ]
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        backText: { ...prev.backText, style: st.id },
                      }))
                    }
                    className={`min-h-[34px] px-2 rounded-sm border text-[11px] font-bold transition-colors cursor-pointer font-heading ${
                      layers.backText.style === st.id
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="block text-[10px] font-mono font-bold uppercase text-neutral-500">
                สีตัวอักษร
              </span>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: '#111111', label: 'ดำ' },
                    { id: '#FFFFFF', label: 'ขาว' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        backText: { ...prev.backText, color: c.id },
                      }))
                    }
                    className={`min-h-[34px] px-2 rounded-sm border text-[10px] font-bold transition-colors cursor-pointer font-heading ${
                      layers.backText.color === c.id
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
                <input
                  type="color"
                  title="เลือกสีตัวอักษรเอง"
                  value={layers.backText.color === 'auto' ? '#111111' : layers.backText.color}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      backText: { ...prev.backText, color: e.target.value },
                    }))
                  }
                  className="w-8 h-[34px] rounded-sm border border-neutral-300 bg-white p-0.5 cursor-pointer shrink-0"
                />
              </div>
            </div>
          </div>

          {/* Opacity + Font Size + Vertical Y */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-neutral-600">
                <span>Opacity</span>
                <span className="font-bold text-neutral-900">{layers.backText.opacity}%</span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                step={1}
                value={layers.backText.opacity}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    backText: { ...prev.backText, opacity: Number(e.target.value) },
                  }))
                }
                className="w-full accent-[#059669] cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-neutral-600">
                <span>ขนาด</span>
                <span>{layers.backText.fontSize}</span>
              </div>
              <input
                type="range"
                min={48}
                max={340}
                step={2}
                value={layers.backText.fontSize}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    backText: { ...prev.backText, fontSize: Number(e.target.value) },
                  }))
                }
                className="w-full accent-[#059669] cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono text-neutral-600">
                <span>แนวตั้ง Y</span>
                <span>{layers.backText.posY}%</span>
              </div>
              <input
                type="range"
                min={15}
                max={85}
                step={1}
                value={layers.backText.posY}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    backText: { ...prev.backText, posY: Number(e.target.value) },
                  }))
                }
                className="w-full accent-[#059669] cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* TAB 3: MAGAZINE FINISH (FILM GRAIN, VIGNETTE, CONTACT SHADOW) */}
      {/* ============================================================= */}
      {subTab === 'finish' && (
        <div className="space-y-2.5 pt-1">
          {/* Film Grain Switch + Slider */}
          <div className="bg-neutral-50 border border-neutral-200/80 rounded-sm p-2.5 space-y-2">
            <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
              <span className="text-xs font-bold text-neutral-800 font-heading">
                Film Grain (เกรนฟิล์มนิตยสาร)
              </span>
              <input
                type="checkbox"
                checked={layers.finish.filmGrainEnabled}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    finish: {
                      ...prev.finish,
                      filmGrainEnabled: e.target.checked,
                      filmGrainAmount:
                        e.target.checked && prev.finish.filmGrainAmount === 0
                          ? 14
                          : prev.finish.filmGrainAmount,
                    },
                  }))
                }
                className="w-4 h-4 accent-[#059669] cursor-pointer"
              />
            </label>

            {layers.finish.filmGrainEnabled && (
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-neutral-600">
                  <span>ความเข้มเกรนฟิล์ม</span>
                  <span className="font-bold text-neutral-900">
                    {layers.finish.filmGrainAmount}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={1}
                  value={layers.finish.filmGrainAmount}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      finish: { ...prev.finish, filmGrainAmount: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-[#059669] cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Vignette / Radial Gradient Toggle */}
          <label className="flex items-center justify-between gap-2 bg-neutral-50 border border-neutral-200/80 rounded-sm px-2.5 py-2 cursor-pointer select-none">
            <span className="text-xs font-bold text-neutral-800 font-heading">
              Vignette / Radial Gradient สตูดิโอ
            </span>
            <input
              type="checkbox"
              checked={layers.finish.vignetteEnabled}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  finish: { ...prev.finish, vignetteEnabled: e.target.checked },
                }))
              }
              className="w-4 h-4 accent-[#059669] cursor-pointer"
            />
          </label>

          {/* Contact Shadow Toggle */}
          <label className="flex items-center justify-between gap-2 bg-neutral-50 border border-neutral-200/80 rounded-sm px-2.5 py-2 cursor-pointer select-none">
            <span className="text-xs font-bold text-neutral-800 font-heading">
              Contact Shadow (เงาใต้พื้นรองเท้า)
            </span>
            <input
              type="checkbox"
              checked={layers.finish.contactShadowEnabled}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  finish: { ...prev.finish, contactShadowEnabled: e.target.checked },
                }))
              }
              className="w-4 h-4 accent-[#059669] cursor-pointer"
            />
          </label>
        </div>
      )}
    </div>
  );
}
