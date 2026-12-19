'use client';

import { useState } from 'react';
import { Check, Loader2, Sparkles, Trash2, X } from 'lucide-react';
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

type AiExtractModalProps = {
  isOpen: boolean;
  onClose: () => void;
  existingTags: string[];
  todayDateInput: string;
  onImported: () => Promise<void>;
};

const TAG_PALETTE = ['#3b82f6', '#10b981', '#f97316', '#8b5cf6', '#06b6d4', '#f43f5e'];

function pickTagColor(tag: string) {
  let sum = 0;
  for (let i = 0; i < tag.length; i++) sum += tag.charCodeAt(i);
  return TAG_PALETTE[sum % TAG_PALETTE.length];
}

export default function AiExtractModal({
  isOpen,
  onClose,
  existingTags,
  todayDateInput,
  onImported,
}: AiExtractModalProps) {
  const [rawText, setRawText] = useState('');
  const [drafts, setDrafts] = useState<DraftExtractedTask[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleExtract = async () => {
    if (!rawText.trim()) {
      setError('请先粘贴聊天记录、会议纪要或备忘内容');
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
        setError('未能从这段文本中识别出明确的待办事项，请补充细节后重试');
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
          <div>
            <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
              粘贴聊天记录、会议纪要或临时想法
            </label>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={drafts.length > 0 ? 3 : 5}
              placeholder="例如：今天下午3点前把登录页联调完；明天上午找设计确认新图标，另外周五前整理一下复盘文档..."
              className="apple-input px-3.5 py-2.5 leading-relaxed resize-y"
            />
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="text-[11px] text-gray-400">
                使用设置页配置的大模型自动识别任务标题、日期、标签与子步骤
              </span>
              <button
                type="button"
                onClick={() => void handleExtract()}
                disabled={isExtracting || !rawText.trim()}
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
              {error.includes('API') && (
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
    </div>
  );
}
