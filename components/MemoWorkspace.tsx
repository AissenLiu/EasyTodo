'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Columns2,
  Download,
  Edit3,
  Eye,
  FileText,
  Folder,
  Pin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  formatMemoFullTime,
  formatMemoTime,
  getMemoPreview,
  sortMemosByUpdatedAt,
  type MemoRecord,
} from '@/lib/memos';
import ConfirmDialog from '@/components/ConfirmDialog';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';
type ViewMode = 'edit' | 'split' | 'preview';

export default function MemoWorkspace() {
  const [memos, setMemos] = useState<MemoRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('edit');

  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftCategory, setDraftCategory] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [error, setError] = useState('');

  const saveStateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedMemo = useMemo(
    () => memos.find((item) => item.id === selectedId) ?? null,
    [memos, selectedId]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const memo of memos) {
      if (memo.category && memo.category.trim()) {
        set.add(memo.category.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'));
  }, [memos]);

  const filteredMemos = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return memos.filter((item) => {
      if (selectedCategory && (item.category || '') !== selectedCategory) {
        return false;
      }
      if (!keyword) return true;
      const title = item.title.toLowerCase();
      const content = item.content.toLowerCase();
      const category = (item.category || '').toLowerCase();
      return title.includes(keyword) || content.includes(keyword) || category.includes(keyword);
    });
  }, [memos, search, selectedCategory]);

  const isDirty = useMemo(() => {
    if (!selectedMemo) return false;
    return (
      draftTitle !== selectedMemo.title ||
      draftContent !== selectedMemo.content ||
      draftCategory.trim() !== (selectedMemo.category || '')
    );
  }, [draftCategory, draftContent, draftTitle, selectedMemo]);

  const setTransientSaveState = useCallback((state: SaveState) => {
    if (saveStateTimerRef.current) {
      clearTimeout(saveStateTimerRef.current);
      saveStateTimerRef.current = null;
    }

    setSaveState(state);

    if (state === 'saved') {
      saveStateTimerRef.current = setTimeout(() => {
        setSaveState('idle');
      }, 1800);
    }
  }, []);

  const fetchMemos = useCallback(async () => {
    try {
      setError('');
      setIsLoading(true);
      const res = await fetch('/api/memos');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || '加载失败');
      }
      const nextMemos = sortMemosByUpdatedAt(Array.isArray(data) ? data : []);
      setMemos(nextMemos);
      setSelectedId((prev) => prev ?? nextMemos[0]?.id ?? null);
    } catch (e) {
      console.error(e);
      setMemos([]);
      setError('读取备忘录失败，请稍后重试。');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMemos();
  }, [fetchMemos]);

  useEffect(() => {
    if (!selectedMemo) {
      setDraftTitle('');
      setDraftContent('');
      setDraftCategory('');
      return;
    }
    setDraftTitle(selectedMemo.title);
    setDraftContent(selectedMemo.content);
    setDraftCategory(selectedMemo.category || '');
  }, [selectedMemo]);

  useEffect(() => {
    return () => {
      if (saveStateTimerRef.current) {
        clearTimeout(saveStateTimerRef.current);
      }
    };
  }, []);

  const upsertMemo = useCallback((memo: MemoRecord) => {
    setMemos((prev) => {
      const exists = prev.some((item) => item.id === memo.id);
      const next = exists
        ? prev.map((item) => (item.id === memo.id ? memo : item))
        : [memo, ...prev];
      return sortMemosByUpdatedAt(next);
    });
  }, []);

  const handleSave = useCallback(
    async ({
      id = selectedId,
      force = false,
      patchOverride,
    }: {
      id?: string | null;
      force?: boolean;
      patchOverride?: Partial<Pick<MemoRecord, 'is_pinned' | 'category'>>;
    } = {}) => {
      if (!id) return true;
      const current = memos.find((item) => item.id === id);
      if (!current) return true;

      const editingSelected = id === selectedId;
      if (editingSelected && !force && !patchOverride && !isDirty) return true;

      try {
        setError('');
        setIsSaving(true);
        setTransientSaveState('saving');
        const res = await fetch(`/api/memos/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: editingSelected ? draftTitle : current.title,
            content: editingSelected ? draftContent : current.content,
            category:
              patchOverride?.category !== undefined
                ? patchOverride.category
                : editingSelected
                ? draftCategory.trim() || null
                : current.category,
            is_pinned:
              patchOverride?.is_pinned !== undefined
                ? patchOverride.is_pinned
                : current.is_pinned,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || '保存失败');
        }
        upsertMemo(data as MemoRecord);
        setSelectedId((data as MemoRecord).id);
        setTransientSaveState('saved');
        return true;
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : '保存失败，请稍后重试。');
        setTransientSaveState('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [
      draftCategory,
      draftContent,
      draftTitle,
      isDirty,
      memos,
      selectedId,
      setTransientSaveState,
      upsertMemo,
    ]
  );

  const handleCreate = useCallback(async () => {
    if (selectedId && isDirty) {
      const ok = await handleSave({ id: selectedId });
      if (!ok) return;
    }

    try {
      setError('');
      setIsCreating(true);
      const res = await fetch('/api/memos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: '未命名备忘录',
          content: '',
          category: selectedCategory || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || '创建失败');
      }
      upsertMemo(data as MemoRecord);
      setSelectedId((data as MemoRecord).id);
      setSaveState('idle');
    } catch (e) {
      console.error(e);
      setError('创建备忘录失败，请稍后重试。');
    } finally {
      setIsCreating(false);
    }
  }, [handleSave, isDirty, selectedCategory, selectedId, upsertMemo]);

  const handleSelect = useCallback(
    async (id: string) => {
      if (id === selectedId) return;
      if (selectedId && isDirty) {
        const ok = await handleSave({ id: selectedId });
        if (!ok) return;
      }
      setSelectedId(id);
      setSaveState('idle');
    },
    [handleSave, isDirty, selectedId]
  );

  const handleTogglePin = async () => {
    if (!selectedMemo) return;
    await handleSave({
      id: selectedMemo.id,
      force: true,
      patchOverride: { is_pinned: !selectedMemo.is_pinned },
    });
  };

  const handleExportMarkdown = () => {
    if (!selectedMemo) return;
    const title = (draftTitle || selectedMemo.title || '未命名备忘录').trim();
    const safeFilename = title.replace(/[\\/:*?"<>|]/g, '_') + '.md';
    const body = draftContent.startsWith('#')
      ? draftContent
      : `# ${title}\n\n${draftContent}`;
    const blob = new Blob([body], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirmDelete = useCallback(async () => {
    if (!selectedId || !selectedMemo) return;

    try {
      setError('');
      setIsDeleting(true);
      const res = await fetch(`/api/memos/${selectedId}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 204) throw new Error('删除失败');

      const nextMemos = memos.filter((item) => item.id !== selectedId);
      setMemos(nextMemos);
      setSelectedId(nextMemos[0]?.id ?? null);
      setSaveState('idle');
      setConfirmDeleteOpen(false);
    } catch (e) {
      console.error(e);
      setError('删除失败，请稍后重试。');
    } finally {
      setIsDeleting(false);
    }
  }, [memos, selectedId, selectedMemo]);

  useEffect(() => {
    if (!selectedMemo || !isDirty || isSaving) return;

    const timer = window.setTimeout(() => {
      void handleSave();
    }, 900);

    return () => window.clearTimeout(timer);
  }, [draftCategory, draftContent, draftTitle, handleSave, isDirty, isSaving, selectedMemo]);

  const saveHint =
    saveState === 'saving'
      ? '自动保存中...'
      : saveState === 'saved'
      ? '已自动保存'
      : saveState === 'error'
      ? '自动保存失败'
      : isDirty
      ? '有未保存修改'
      : '自动保存已开启';

  const saveTone =
    saveState === 'error'
      ? 'text-red-500'
      : saveState === 'saved'
      ? 'text-emerald-600'
      : saveState === 'saving' || isDirty
      ? 'text-amber-500'
      : 'text-gray-400';

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto lg:grid-cols-[296px_minmax(0,1fr)] lg:overflow-hidden">
      {/* 左侧列表栏 */}
      <section className="apple-card flex min-h-[320px] flex-col overflow-hidden lg:min-h-0">
        <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] px-3 py-2.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索标题、内容或分类..."
              className="apple-input h-8 pl-8 pr-3 text-[12.5px]"
            />
          </div>
          <button
            onClick={() => void handleCreate()}
            disabled={isCreating}
            title="新建备忘录"
            aria-label="新建备忘录"
            className="apple-btn-primary h-8 w-8 shrink-0 !rounded-xl"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* 分类筛选胶囊条 */}
        {categories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border-hairline)] px-3 py-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                selectedCategory === ''
                  ? 'bg-gray-900 text-white'
                  : 'bg-[var(--surface-subtle)] text-gray-600 hover:text-gray-900'
              }`}
            >
              全部
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(selectedCategory === cat ? '' : cat)}
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  selectedCategory === cat
                    ? 'bg-gray-900 text-white'
                    : 'bg-[var(--surface-subtle)] text-gray-600 hover:text-gray-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-1.5 text-[11px] text-gray-400">
          <span className="tabular-nums">
            {search.trim() || selectedCategory
              ? `匹配 ${filteredMemos.length} / ${memos.length} 条`
              : `共 ${memos.length} 条`}
          </span>
          <span>置顶优先</span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {isLoading ? (
            <div className="p-6 text-center text-[12px] text-gray-400">加载中...</div>
          ) : filteredMemos.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
              <FileText className="h-6 w-6 text-gray-300" />
              <p className="text-[12px] text-gray-400">
                {search.trim() || selectedCategory ? '没有匹配的备忘录' : '还没有备忘录'}
              </p>
              {!search.trim() && (
                <button
                  onClick={() => void handleCreate()}
                  disabled={isCreating}
                  className="apple-btn-secondary px-3 py-1.5 text-[12px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  新建一条
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-0.5">
              {filteredMemos.map((memo) => {
                const isActive = memo.id === selectedId;
                return (
                  <button
                    key={memo.id}
                    onClick={() => void handleSelect(memo.id)}
                    className={`flex w-full flex-col gap-1 rounded-xl px-3 py-2.5 text-left transition-all ${
                      isActive
                        ? 'bg-[var(--surface-sidebar-active)]'
                        : 'hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      {memo.is_pinned && (
                        <Pin className="h-3 w-3 shrink-0 text-orange-500 fill-orange-500" />
                      )}
                      <span
                        className={`min-w-0 flex-1 truncate text-[13px] ${
                          isActive ? 'font-semibold text-gray-900' : 'font-medium text-gray-800'
                        }`}
                      >
                        {memo.title}
                      </span>
                      <span
                        className="shrink-0 text-[11px] tabular-nums text-gray-400"
                        title={formatMemoFullTime(memo.updated_at)}
                      >
                        {formatMemoTime(memo.updated_at)}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[11.5px] text-gray-500">
                        {getMemoPreview(memo.content)}
                      </span>
                      {memo.category && (
                        <span className="shrink-0 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-hairline)] px-1.5 py-0.5 text-[10px] font-medium text-gray-500">
                          {memo.category}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 右侧 Markdown 编辑器 */}
      <section className="apple-card flex min-h-[320px] flex-col overflow-hidden lg:min-h-0">
        {!selectedMemo ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-8 py-12 text-center">
            <FileText className="h-8 w-8 text-gray-300" />
            <div>
              <h3 className="text-[14px] font-semibold text-gray-900">还没有打开的备忘录</h3>
              <p className="mt-1 text-[12px] leading-5 text-gray-400">
                新建一条备忘录，支持 Markdown 排版、分类整理、置顶与导出。
              </p>
            </div>
            <button
              onClick={() => void handleCreate()}
              disabled={isCreating}
              className="apple-btn-primary mt-1 px-3.5 py-1.5 text-[12px]"
            >
              <Plus className="h-3.5 w-3.5" />
              新建备忘录
            </button>
          </div>
        ) : (
          <>
            {/* 标题与工具栏 */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-5 py-3">
              <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="输入标题..."
                className="min-w-[160px] flex-1 border-none bg-transparent p-0 text-[16px] font-semibold tracking-[-0.015em] text-gray-900 outline-none placeholder:text-gray-300"
              />

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {/* 分类输入/选择 */}
                <div className="relative flex items-center">
                  <Folder className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-gray-400" />
                  <input
                    list="memo-category-suggestions"
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value)}
                    placeholder="分类..."
                    className="apple-input !w-24 focus:!w-32 h-7 pl-7 pr-2 py-0 text-[11.5px]"
                  />
                  <datalist id="memo-category-suggestions">
                    {categories.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                {/* 编辑 / 分栏 / 预览 三态切换 */}
                <div className="apple-segment text-[11.5px]">
                  {(
                    [
                      { key: 'edit', label: '编辑', icon: Edit3 },
                      { key: 'split', label: '分栏', icon: Columns2 },
                      { key: 'preview', label: '预览', icon: Eye },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setViewMode(item.key)}
                        className={`inline-flex items-center gap-1 rounded-[8px] px-2 py-1 font-medium transition-all ${
                          viewMode === item.key
                            ? 'apple-segment-active'
                            : 'text-gray-500 hover:text-gray-900'
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        <span className="hidden sm:inline">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* 置顶 */}
                <button
                  type="button"
                  onClick={() => void handleTogglePin()}
                  title={selectedMemo.is_pinned ? '取消置顶' : '置顶备忘录'}
                  className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11.5px] font-medium transition-all active:scale-[0.98] ${
                    selectedMemo.is_pinned
                      ? 'border-orange-200 bg-orange-50 text-orange-600'
                      : 'border-[var(--border-control)] bg-[var(--surface-elevated)] text-gray-600 hover:text-gray-900 hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">{selectedMemo.is_pinned ? '已置顶' : '置顶'}</span>
                </button>

                {/* 导出 .md */}
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  title="导出为 Markdown (.md)"
                  className="apple-btn-secondary h-7 !rounded-lg px-2 text-[11.5px]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">导出</span>
                </button>

                {/* 删除 */}
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  title="删除备忘录"
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-control)] bg-[var(--surface-elevated)] px-2 text-[11.5px] font-medium text-gray-500 transition-all hover:border-red-200 hover:bg-red-50 hover:text-red-600 active:scale-[0.98]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* 编辑 / 分栏 / 预览 内容区 */}
            <div className="min-h-0 flex-1 overflow-hidden flex">
              {viewMode !== 'preview' && (
                <div
                  className={`min-h-0 flex-1 px-5 py-4 ${
                    viewMode === 'split' ? 'border-r border-[var(--border-hairline)]' : ''
                  }`}
                >
                  <textarea
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    placeholder="支持 Markdown 语法：# 标题、- [ ] 待办列表、代码块、表格..."
                    className="h-full w-full resize-none border-none bg-transparent p-0 text-[13.5px] leading-7 text-gray-800 outline-none placeholder:text-gray-300 font-mono"
                  />
                </div>
              )}

              {viewMode !== 'edit' && (
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 bg-[var(--surface-subtle)]">
                  {draftContent.trim() ? (
                    <div className="prose prose-sm prose-gray max-w-none leading-7">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{draftContent}</ReactMarkdown>
                    </div>
                  ) : (
                    <div className="text-[13px] text-gray-400">暂无正文内容可预览</div>
                  )}
                </div>
              )}
            </div>

            {/* 底部状态栏 */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-t border-[var(--border-hairline)] px-5 py-2 text-[11.5px] text-gray-400">
              <div className="flex min-w-0 items-center gap-x-1.5">
                <span
                  className="truncate tabular-nums"
                  title={`创建于 ${formatMemoFullTime(selectedMemo.created_at)}`}
                >
                  创建 {formatMemoTime(selectedMemo.created_at)}
                </span>
                <span className="shrink-0 text-gray-300">·</span>
                <span
                  className="truncate tabular-nums"
                  title={`上次更新 ${formatMemoFullTime(selectedMemo.updated_at)}`}
                >
                  更新 {formatMemoTime(selectedMemo.updated_at)}
                </span>
                <span className="shrink-0 text-gray-300">·</span>
                <span className="shrink-0 tabular-nums">{draftContent.trim().length} 字符</span>
              </div>
              <span className={`shrink-0 ${saveTone}`}>{saveHint}</span>
            </div>
          </>
        )}
      </section>

      {error && (
        <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-[12px] text-red-500 lg:col-span-2">
          {error}
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="删除备忘录"
        description={
          selectedMemo ? `确认删除「${selectedMemo.title}」吗？此操作无法撤销。` : ''
        }
        confirmLabel="删除"
        destructive
        busy={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
