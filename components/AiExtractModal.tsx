'use client';

import { useRef, useState } from 'react';
import { Check, ImagePlus, Loader2, Sparkles, Trash2, X } from 'lucide-react';
import AppleCheckbox from '@/components/AppleCheckbox';
import { formatTaskGroupDate, parseTaskGroupDate } from '@/lib/taskDates';

export type DraftExtractedTask = {
  id: string;
  selected: boolean;
  text: string;
  dateValue: string;
  tag_text: string;
  subtasks: string[];
};

type AttachedImage = {
  id: string;
  name: string;
  dataUrl: string;
};

type AiExtractModalProps = {
  isOpen: boolean;
  onClose: () => void;
  existingTags: string[];
  todayDateInput: string;
  onImported: () => Promise<void>;
};

const MAX_IMAGES = 4;
const MAX_DIMENSION = 1600;
const TAG_PALETTE = ['#3b82f6', '#10b981', '#f97316', '#8b5cf6', '#06b6d4', '#f43f5e'];

function pickTagColor(tag: string) {
  let sum = 0;
  for (let i = 0; i < tag.length; i++) sum += tag.charCodeAt(i);
  return TAG_PALETTE[sum % TAG_PALETTE.length];
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('读取图片失败'));
    };
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.readAsDataURL(file);
  });
}

async function compressImageFile(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const supportedDirect =
    /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(rawDataUrl) && file.size <= 450 * 1024;
  if (supportedDirect) {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width || 1, img.height || 1));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const compressed = canvas.toDataURL('image/jpeg', 0.86);
      resolve(compressed);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export default function AiExtractModal({
  isOpen,
  onClose,
  existingTags,
  todayDateInput,
  onImported,
}: AiExtractModalProps) {
  const [rawText, setRawText] = useState('');
  const [images, setImages] = useState<AttachedImage[]>([]);
  const [previewImage, setPreviewImage] = useState<AttachedImage | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [drafts, setDrafts] = useState<DraftExtractedTask[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const appendImageFiles = async (fileList: File[]) => {
    const imageFiles = fileList.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      setError('请选择图片文件（PNG / JPG / WebP 等）');
      return;
    }

    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      setError(`最多支持同时上传 ${MAX_IMAGES} 张图片`);
      return;
    }

    setError('');
    const picked = imageFiles.slice(0, remaining);
    try {
      const processed = await Promise.all(
        picked.map(async (file, idx) => ({
          id: `img-${Date.now()}-${idx}-${Math.random().toString(16).slice(2, 6)}`,
          name: file.name || `截图-${idx + 1}.png`,
          dataUrl: await compressImageFile(file),
        }))
      );
      setImages((prev) => [...prev, ...processed].slice(0, MAX_IMAGES));
      if (imageFiles.length > remaining) {
        setError(`最多支持 ${MAX_IMAGES} 张图片，已自动截取前 ${remaining} 张`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取图片失败');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length > 0) {
      await appendImageFiles(files);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const pastedImages: File[] = [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) pastedImages.push(file);
      }
    }
    if (pastedImages.length > 0) {
      e.preventDefault();
      await appendImageFiles(pastedImages);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingImage(false);
    const files = Array.from(e.dataTransfer?.files ?? []);
    if (files.length > 0) {
      await appendImageFiles(files);
    }
  };

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((item) => item.id !== id));
    if (previewImage?.id === id) setPreviewImage(null);
  };

  const canExtract = rawText.trim().length > 0 || images.length > 0;

  const handleExtract = async () => {
    if (!canExtract) {
      setError('请先粘贴文本或上传需要识别的图片');
      return;
    }
    setIsExtracting(true);
    setError('');
    try {
      const res = await fetch('/api/ai/extract-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: rawText.trim(),
          images: images.map((img) => img.dataUrl),
          existingTags,
          todayDate: todayDateInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || '提取失败');
      }
      const list = Array.isArray(data?.tasks) ? data.tasks : [];
      if (list.length === 0) {
        setError('未能识别出明确的待办事项，请补充文字说明或更换更清晰的图片重试');
        return;
      }
      setDrafts(
        list.map((item: Record<string, unknown>, idx: number) => ({
          id: `draft-${Date.now()}-${idx}`,
          selected: true,
          text: String(item.text || ''),
          dateValue: String(item.dateValue || todayDateInput),
          tag_text: String(item.tag_text || ''),
          subtasks: Array.isArray(item.subtasks) ? (item.subtasks as string[]) : [],
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '提取失败');
    } finally {
      setIsExtracting(false);
    }
  };

  const selectedDrafts = drafts.filter((d) => d.selected && d.text.trim());

  const handleImport = async () => {
    if (selectedDrafts.length === 0) return;
    setIsSaving(true);
    setError('');
    try {
      const baseTs = Date.now();
      for (let i = 0; i < selectedDrafts.length; i++) {
        const item = selectedDrafts[i];
        const parsedDate = parseTaskGroupDate(item.dateValue) ?? new Date();
        const dateLabel = formatTaskGroupDate(parsedDate);
        const tag = item.tag_text.trim();

        await fetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: `${baseTs}-${i}-${Math.random().toString(16).slice(2, 6)}`,
            text: item.text.trim(),
            completed: false,
            date: dateLabel,
            sort_order: 0,
            created_at: new Date(baseTs - i * 10).toISOString(),
            tag_text: tag || null,
            tag_color: tag ? pickTagColor(tag) : null,
            subtasks: item.subtasks.map((s, sIdx) => ({
              id: `sub-${baseTs}-${i}-${sIdx}`,
              text: s,
              completed: false,
            })),
          }),
        });
      }
      await onImported();
      setRawText('');
      setImages([]);
      setPreviewImage(null);
      setDrafts([]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '批量入库失败');
    } finally {
      setIsSaving(false);
    }
  };

  const updateDraft = (id: string, patch: Partial<DraftExtractedTask>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  return (
    <div
      className="fixed inset-0 bg-black/28 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-apple-backdrop"
      onClick={onClose}
    >
      <div
        className="apple-sheet animate-apple-sheet w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onPaste={(e) => void handlePaste(e)}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-gray-900">
              AI 智能提取待办
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-[var(--surface-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2 overflow-y-auto space-y-4 flex-1 min-h-0">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isDraggingImage) setIsDraggingImage(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setIsDraggingImage(false);
              }
            }}
            onDrop={(e) => void handleDrop(e)}
            className={`rounded-2xl transition-all ${
              isDraggingImage
                ? 'ring-2 ring-gray-900/25 bg-[var(--surface-subtle)] p-2 -m-2'
                : ''
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[12px] font-medium text-gray-500">
                粘贴文本，或上传 / 粘贴 / 拖入聊天截图、会议白板等图片
              </label>
              {isDraggingImage && (
                <span className="text-[11px] font-medium text-gray-700">松开即可添加图片</span>
              )}
            </div>

            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={drafts.length > 0 ? 3 : 4}
              placeholder="例如：今天下午3点前把登录页联调完；或直接 Cmd+V 粘贴群聊截图、上传会议纪要图片（可补充筛选要求，如“只提取分配给我的任务”）"
              className="apple-input px-3.5 py-2.5 leading-relaxed resize-y"
            />

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />

            {/* 已上传图片缩略图预览条 */}
            {images.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {images.map((img) => (
                  <div
                    key={img.id}
                    className="group relative h-16 w-16 shrink-0 rounded-xl overflow-hidden border border-[var(--border-control)] bg-[var(--surface-subtle)]"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewImage(img)}
                      className="h-full w-full block cursor-zoom-in"
                      title={`点击预览 ${img.name}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.dataUrl}
                        alt={img.name}
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeImage(img.id)}
                      className="absolute top-1 right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-black/65 text-[#ffffff] opacity-0 group-hover:opacity-100 hover:bg-black/85 transition-opacity"
                      aria-label={`移除图片 ${img.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}

                {images.length < MAX_IMAGES && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--border-control)] text-gray-400 hover:text-gray-700 hover:bg-[var(--surface-subtle)] transition-colors"
                    title="继续添加图片"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span className="text-[10px]">
                      {images.length}/{MAX_IMAGES}
                    </span>
                  </button>
                )}
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={images.length >= MAX_IMAGES}
                  className="apple-btn-secondary px-2.5 py-1.5 text-[11.5px] shrink-0"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{images.length > 0 ? `已选 ${images.length} 张图` : '上传图片'}</span>
                </button>
                <span className="text-[11px] text-gray-400 truncate">
                  支持多模态模型识图，可粘贴或拖入最多 {MAX_IMAGES} 张截图
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleExtract()}
                disabled={isExtracting || !canExtract}
                className="apple-btn-primary px-3.5 py-1.5 text-[12px] shrink-0"
              >
                {isExtracting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {isExtracting ? '识别中...' : drafts.length > 0 ? '重新识别' : '开始提取'}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-100 bg-red-50 px-3.5 py-2.5 text-[12px] text-red-600 flex items-center justify-between gap-2">
              <span>{error}</span>
              {(error.includes('API') || error.includes('多模态模型')) && (
                <a href="/settings#model-settings" className="underline font-medium shrink-0">
                  去配置模型
                </a>
              )}
            </div>
          )}

          {drafts.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-gray-700">
                  已识别 {drafts.length} 条待办（可编辑后再入库）
                </span>
                <span className="text-[11px] text-gray-400 tabular-nums">
                  已选 {selectedDrafts.length} 条
                </span>
              </div>

              <div className="space-y-2">
                {drafts.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3.5 space-y-2.5 transition-all ${
                      item.selected
                        ? 'border-[var(--border-control)] bg-[var(--surface-elevated)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <AppleCheckbox
                        checked={item.selected}
                        onChange={(checked) => updateDraft(item.id, { selected: checked })}
                        size="sm"
                        ariaLabel={`选择导入 ${item.text}`}
                      />
                      <input
                        type="text"
                        value={item.text}
                        onChange={(e) => updateDraft(item.id, { text: e.target.value })}
                        className="flex-1 text-[13px] font-medium text-gray-900 bg-transparent rounded-md px-1.5 py-0.5 focus:bg-[var(--surface-subtle)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeDraft(item.id)}
                        className="p-1 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                        aria-label="移除该项"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pl-6">
                      <input
                        type="date"
                        value={item.dateValue}
                        onChange={(e) => updateDraft(item.id, { dateValue: e.target.value })}
                        className="apple-input !w-auto py-1 px-2.5 text-[11.5px]"
                      />
                      <input
                        type="text"
                        value={item.tag_text}
                        onChange={(e) => updateDraft(item.id, { tag_text: e.target.value })}
                        placeholder="标签（可选）"
                        className="apple-input !w-28 py-1 px-2.5 text-[11.5px]"
                      />
                    </div>

                    {item.subtasks.length > 0 && (
                      <div className="pl-6 text-[11.5px] text-gray-500 space-y-0.5">
                        <div className="text-[11px] text-gray-400">
                          包含 {item.subtasks.length} 条子任务：
                        </div>
                        {item.subtasks.map((sub, idx) => (
                          <div key={idx} className="truncate">
                            · {sub}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-4 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="apple-btn-secondary px-3.5 py-1.5 text-[12.5px]"
          >
            取消
          </button>
          <button
            type="button"
            disabled={isSaving || selectedDrafts.length === 0}
            onClick={() => void handleImport()}
            className="apple-btn-primary px-4 py-1.5 text-[12.5px]"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            {isSaving ? '写入中...' : `批量添加到待办 (${selectedDrafts.length})`}
          </button>
        </div>
      </div>

      {/* 点击缩略图后的大图预览层 */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-sm flex items-center justify-center p-6 animate-apple-backdrop"
          onClick={(e) => {
            e.stopPropagation();
            setPreviewImage(null);
          }}
        >
          <div
            className="relative max-w-4xl max-h-[85vh] rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewImage.dataUrl}
              alt={previewImage.name}
              className="max-w-full max-h-[85vh] object-contain bg-[var(--surface-elevated)]"
            />
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-[#ffffff] hover:bg-black/80 transition-colors"
              aria-label="关闭预览"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
