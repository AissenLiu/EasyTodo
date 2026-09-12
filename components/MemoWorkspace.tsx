'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Plus, Search, Trash2 } from 'lucide-react';
import {
  formatMemoFullTime,
  formatMemoTime,
  getMemoPreview,
  sortMemosByUpdatedAt,
  type MemoRecord,
} from '@/lib/memos';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export default function MemoWorkspace() {
  const [memos, setMemos] = useState<MemoRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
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

  const filteredMemos = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return memos;
    return memos.filter((item) => {
      const title = item.title.toLowerCase();
      const content = item.content.toLowerCase();
      return title.includes(keyword) || content.includes(keyword);
    });
  }, [memos, search]);

  const isDirty = useMemo(() => {
    if (!selectedMemo) return false;
    return draftTitle !== selectedMemo.title || draftContent !== selectedMemo.content;
  }, [draftContent, draftTitle, selectedMemo]);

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
      return;
    }
    setDraftTitle(selectedMemo.title);
    setDraftContent(selectedMemo.content);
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
    async ({ id = selectedId, force = false }: { id?: string | null; force?: boolean } = {}) => {
      if (!id) return true;
      const current = memos.find((item) => item.id === id);
      if (!current) return true;

      const editingSelected = id === selectedId;
      if (editingSelected && !force && !isDirty) return true;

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
    [draftContent, draftTitle, isDirty, memos, selectedId, setTransientSaveState, upsertMemo]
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
        body: JSON.stringify({ title: '未命名备忘录', content: '' }),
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
  }, [handleSave, isDirty, selectedId, upsertMemo]);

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

  const handleDelete = useCallback(async () => {
    if (!selectedId || !selectedMemo) return;
    if (!window.confirm(`确定删除“${selectedMemo.title}”吗？`)) return;

    try {
      setError('');
      const res = await fetch(`/api/memos/${selectedId}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 204) throw new Error('删除失败');

      const nextMemos = memos.filter((item) => item.id !== selectedId);
      setMemos(nextMemos);
      setSelectedId(nextMemos[0]?.id ?? null);
      setSaveState('idle');
    } catch (e) {
      console.error(e);
      setError('删除失败，请稍后重试。');
    }
  }, [memos, selectedId, selectedMemo]);

  useEffect(() => {
    if (!selectedMemo || !isDirty || isSaving) return;

    const timer = window.setTimeout(() => {
      void handleSave();
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [draftContent, draftTitle, handleSave, isDirty, isSaving, selectedMemo]);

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
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto lg:grid-cols-[300px_minmax(0,1fr)] lg:overflow-hidden">
      <section className="flex min-h-[320px] flex-col overflow-hidden rounded border border-gray-200 bg-white lg:min-h-0">
        <div className="flex items-center gap-2 border-b border-gray-100 px-3 py-2.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索标题或内容..."
              className="h-8 w-full rounded border border-gray-200 bg-gray-50 pl-8 pr-3 text-[13px] text-gray-900 outline-none focus:border-gray-300 focus:bg-white"
            />
          </div>
          <button
            onClick={() => void handleCreate()}
            disabled={isCreating}
            title="新建备忘录"
            aria-label="新建备忘录"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded bg-gray-900 text-white transition-colors hover:bg-gray-800 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/60 px-3 py-1.5 text-[12px] text-gray-400">
          <span>
            {search.trim()
              ? `匹配 ${filteredMemos.length} / ${memos.length} 条`
              : `共 ${memos.length} 条`}
          </span>
          <span>按更新时间</span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="p-6 text-center text-[12px] text-gray-400">加载中...</div>
          ) : filteredMemos.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
              <FileText className="h-6 w-6 text-gray-300" />
              <p className="text-[12px] text-gray-400">
                {search.trim() ? '没有匹配的备忘录' : '还没有备忘录'}
              </p>
              {!search.trim() && (
                <button
                  onClick={() => void handleCreate()}
                  disabled={isCreating}
                  className="inline-flex items-center gap-1.5 rounded border border-gray-200 px-2.5 py-1.5 text-[12px] font-medium text-gray-600 transition-colors hover:border-gray-300 hover:text-gray-900 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  新建一条
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredMemos.map((memo) => {
                const isActive = memo.id === selectedId;
                return (
                  <button
                    key={memo.id}
                    onClick={() => void handleSelect(memo.id)}
                    className={`relative flex w-full flex-col gap-0.5 px-3 py-2.5 text-left transition-colors ${
                      isActive ? 'bg-gray-50' : 'hover:bg-gray-50/60'
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-0 h-full w-[2px] bg-gray-900" />
                    )}
                    <span className="flex items-baseline gap-2">
                      <span
                        className={`min-w-0 flex-1 truncate text-[13px] ${
                          isActive ? 'font-semibold text-gray-900' : 'font-medium text-gray-800'
                        }`}
                      >
                        {memo.title}
                      </span>
                      <span
                        className="shrink-0 text-[12px] tabular-nums text-gray-400"
                        title={formatMemoFullTime(memo.updated_at)}
                      >
                        {formatMemoTime(memo.updated_at)}
                      </span>
                    </span>
                    <span className="truncate text-[12px] text-gray-500">
                      {getMemoPreview(memo.content)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="flex min-h-[320px] flex-col overflow-hidden rounded border border-gray-200 bg-white lg:min-h-0">
        {!selectedMemo ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-8 py-12 text-center">
            <FileText className="h-8 w-8 text-gray-300" />
            <div>
              <h3 className="text-[14px] font-semibold text-gray-900">还没有打开的备忘录</h3>
              <p className="mt-1 text-[12px] leading-5 text-gray-400">
                新建一条备忘录，把临时想法、会议记录或工作要点统一放在这里。
              </p>
            </div>
            <button
              onClick={() => void handleCreate()}
              disabled={isCreating}
              className="mt-1 inline-flex items-center gap-1.5 rounded bg-gray-900 px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-gray-800 disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              新建备忘录
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-3">
              <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="输入标题..."
                className="min-w-0 flex-1 border-none bg-transparent p-0 text-[18px] font-bold tracking-wide text-gray-900 outline-none placeholder:text-gray-300"
              />
              <button
                onClick={() => void handleDelete()}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded border border-gray-200 bg-white px-2.5 text-[12px] font-medium text-gray-600 transition-colors hover:border-red-200 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
                删除
              </button>
            </div>

            <div className="min-h-0 flex-1 px-5 py-4">
              <textarea
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                placeholder="写点什么..."
                className="h-full w-full resize-none border-none bg-transparent p-0 text-[14px] leading-7 text-gray-800 outline-none placeholder:text-gray-300"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-t border-gray-100 px-5 py-2 text-[12px] text-gray-400">
              <div className="flex min-w-0 items-center gap-x-1.5">
                <span className="truncate" title={`创建于 ${formatMemoFullTime(selectedMemo.created_at)}`}>
                  创建 {formatMemoTime(selectedMemo.created_at)}
                </span>
                <span className="shrink-0 text-gray-300">·</span>
                <span className="truncate" title={`上次更新 ${formatMemoFullTime(selectedMemo.updated_at)}`}>
                  更新 {formatMemoTime(selectedMemo.updated_at)}
                </span>
                <span className="shrink-0 text-gray-300">·</span>
                <span className="shrink-0">{draftContent.trim().length} 字符</span>
              </div>
              <span className={`shrink-0 ${saveTone}`}>{saveHint}</span>
            </div>
          </>
        )}
      </section>

      {error && (
        <div className="rounded border border-red-100 bg-red-50 px-4 py-3 text-[12px] text-red-500 lg:col-span-2">
          {error}
        </div>
      )}
    </div>
  );
}
