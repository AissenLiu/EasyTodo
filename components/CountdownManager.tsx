'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarHeart, Check, Plus } from 'lucide-react';
import AppleCheckbox from '@/components/AppleCheckbox';
import ConfirmDialog from '@/components/ConfirmDialog';
import { getUpcomingHolidays, type UpcomingHoliday } from '@/lib/holidays';
import {
  buildCountdownRemainingText,
  DISPLAY_UNIT_OPTIONS,
  getCountdownDisplayUnitLabel,
  parseMonthlyCycleDay,
  parseWeeklyCycleValue,
  toLocalInputDateTime,
  WEEKDAY_OPTIONS,
} from '@/lib/countdowns';
import { useNow } from '@/hooks/useNow';

type CountdownItem = {
  id: string;
  name: string;
  description: string;
  display_unit: 'day' | 'day_hour' | 'day_hour_minute' | 'day_hour_minute_second';
  mode: 'target' | 'cycle';
  target_at: string | null;
  cycle_type: 'weekly' | 'monthly' | null;
  cycle_value: string | null;
  time_of_day: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  next_due_at: string | null;
  next_due_text: string;
  remaining_text: string;
};

type FormState = {
  name: string;
  description: string;
  display_unit: 'day' | 'day_hour' | 'day_hour_minute' | 'day_hour_minute_second';
  mode: 'target' | 'cycle';
  target_at: string;
  cycle_type: 'weekly' | 'monthly';
  weekly_days: number[];
  monthly_day: number;
  time_of_day: string;
  is_active: boolean;
};

const initialForm: FormState = {
  name: '',
  description: '',
  display_unit: 'day',
  mode: 'target',
  target_at: '',
  cycle_type: 'weekly',
  weekly_days: [1],
  monthly_day: 1,
  time_of_day: '09:00',
  is_active: true,
};

function toIsoString(localDateTime: string) {
  if (!localDateTime) return null;
  const date = new Date(localDateTime);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export default function CountdownManager() {
  const now = useNow('second');
  const [items, setItems] = useState<CountdownItem[]>([]);
  const [form, setForm] = useState<FormState>(initialForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [quickAddingKey, setQuickAddingKey] = useState<string | null>(null);
  const [error, setError] = useState('');

  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const upcomingHolidays = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    return getUpcomingHolidays(new Date(y, m, d), 4);
  }, [todayKey]);

  const isHolidayAlreadyAdded = (holiday: UpcomingHoliday) =>
    items.some((item) => {
      if (item.mode !== 'target') return false;
      const sameName = item.name.trim() === holiday.countdownName;
      const sameDate = Boolean(item.next_due_text && item.next_due_text.startsWith(holiday.dateYmd));
      return sameName || sameDate;
    });

  const quickAddHoliday = async (holiday: UpcomingHoliday) => {
    if (isHolidayAlreadyAdded(holiday)) return;
    setError('');
    try {
      setQuickAddingKey(holiday.key);
      const res = await fetch('/api/countdowns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: holiday.countdownName,
          description: holiday.description,
          display_unit: 'day',
          mode: 'target',
          target_at: holiday.targetAt.toISOString(),
          cycle_type: null,
          cycle_value: null,
          time_of_day: null,
          is_active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || '快捷添加节假日倒计时失败');
        return;
      }
      await fetchList();
    } catch {
      setError('快捷添加节假日倒计时失败，请稍后重试');
    } finally {
      setQuickAddingKey(null);
    }
  };

  const nextHoliday = upcomingHolidays[0] ?? null;
  const moreHolidays = upcomingHolidays.slice(1);

  const fetchList = async () => {
    try {
      const res = await fetch('/api/countdowns');
      const data = await res.json();
      setItems(Array.isArray(data) ? data : []);
    } catch {
      setError('加载倒计时失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchList();
    const timer = window.setInterval(fetchList, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const resetForm = () => {
    setForm(initialForm);
    setEditingId(null);
    setError('');
  };

  const toggleWeeklyDay = (value: number) => {
    setForm((prev) => {
      const exists = prev.weekly_days.includes(value);
      const nextDays = exists
        ? prev.weekly_days.filter((day) => day !== value)
        : [...prev.weekly_days, value];
      return {
        ...prev,
        weekly_days: nextDays.sort((a, b) => a - b),
      };
    });
  };

  const fillFormForEdit = (item: CountdownItem) => {
    setEditingId(item.id);
    setError('');
    setForm({
      name: item.name,
      description: item.description || '',
      display_unit: item.display_unit,
      mode: item.mode,
      target_at: toLocalInputDateTime(item.target_at),
      cycle_type: item.cycle_type ?? 'weekly',
      weekly_days: parseWeeklyCycleValue(item.cycle_value),
      monthly_day: parseMonthlyCycleDay(item.cycle_value) ?? 1,
      time_of_day: item.time_of_day || '09:00',
      is_active: item.is_active,
    });
  };

  const buildPayload = () => {
    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      description: form.description.trim(),
      display_unit: form.display_unit,
      mode: form.mode,
      is_active: form.is_active,
    };

    if (form.mode === 'target') {
      payload.target_at = toIsoString(form.target_at);
      payload.cycle_type = null;
      payload.cycle_value = null;
      payload.time_of_day = null;
    } else {
      payload.target_at = null;
      payload.cycle_type = form.cycle_type;
      payload.cycle_value = form.cycle_type === 'weekly' ? form.weekly_days : form.monthly_day;
      payload.time_of_day = form.time_of_day || '09:00';
    }

    return payload;
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (!form.name.trim()) {
      setError('请填写倒计时名称');
      return;
    }

    if (form.mode === 'target' && !form.target_at) {
      setError('请选择目标时间');
      return;
    }

    if (form.mode === 'cycle' && form.cycle_type === 'weekly' && form.weekly_days.length === 0) {
      setError('请至少选择一个周几');
      return;
    }

    if (form.mode === 'cycle' && form.cycle_type === 'monthly' && (form.monthly_day < 1 || form.monthly_day > 31)) {
      setError('每月某日需在 1-31 之间');
      return;
    }

    try {
      setSaving(true);
      const payload = buildPayload();
      const res = await fetch(editingId ? `/api/countdowns/${editingId}` : '/api/countdowns', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || '保存失败');
        return;
      }
      await fetchList();
      resetForm();
    } catch {
      setError('保存失败，请稍后重试');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item: CountdownItem) => {
    try {
      const res = await fetch(`/api/countdowns/${item.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !item.is_active }),
      });
      if (res.ok) {
        await fetchList();
      }
    } catch {
      setError('更新状态失败');
    }
  };

  const [pendingDeleteItem, setPendingDeleteItem] = useState<CountdownItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!pendingDeleteItem) return;
    const id = pendingDeleteItem.id;
    try {
      setDeleting(true);
      const res = await fetch(`/api/countdowns/${id}`, { method: 'DELETE' });
      if (res.ok) {
        if (editingId === id) {
          resetForm();
        }
        await fetchList();
      }
      setPendingDeleteItem(null);
    } catch {
      setError('删除失败');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="grid min-h-0 grid-cols-1 gap-5 lg:grid-cols-[380px_1fr]">
      <section className="apple-card p-6">
        {/* 快捷添加下一个法定节假日 */}
        {nextHoliday && (
          <div className="mb-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-gray-500">
                <CalendarHeart className="w-3.5 h-3.5 text-orange-500" />
                <span>下一个法定节假日</span>
              </div>
              {nextHoliday.restDays && (
                <span className="text-[10.5px] text-gray-400 tabular-nums">
                  共 {nextHoliday.restDays} 天
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-[14px] font-semibold text-gray-900 truncate">
                    {nextHoliday.countdownName}
                  </span>
                  <span className="text-[11px] text-gray-400 tabular-nums shrink-0">
                    {nextHoliday.dateYmd}
                  </span>
                </div>
                <div className="text-[11.5px] text-gray-500 tabular-nums mt-0.5">
                  {buildCountdownRemainingText(nextHoliday.targetAt, 'day', now)}
                </div>
              </div>

              {isHolidayAlreadyAdded(nextHoliday) ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-hairline)] px-2.5 py-1.5 text-[11.5px] font-medium text-emerald-600">
                  <Check className="w-3.5 h-3.5" />
                  已添加
                </span>
              ) : (
                <button
                  type="button"
                  disabled={quickAddingKey === nextHoliday.key}
                  onClick={() => void quickAddHoliday(nextHoliday)}
                  className="apple-btn-primary shrink-0 px-3 py-1.5 text-[11.5px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {quickAddingKey === nextHoliday.key ? '添加中...' : '一键添加'}
                </button>
              )}
            </div>

            {moreHolidays.length > 0 && (
              <div className="mt-2.5 pt-2.5 border-t border-[var(--border-hairline)] flex flex-wrap gap-1.5">
                {moreHolidays.map((holiday) => {
                  const added = isHolidayAlreadyAdded(holiday);
                  const busy = quickAddingKey === holiday.key;
                  return (
                    <button
                      key={holiday.key}
                      type="button"
                      disabled={added || busy}
                      onClick={() => void quickAddHoliday(holiday)}
                      title={
                        added
                          ? `${holiday.countdownName} 已在倒计时列表中`
                          : `一键添加「${holiday.countdownName}」(${holiday.dateYmd})`
                      }
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-all ${
                        added
                          ? 'bg-[var(--surface-elevated)] text-gray-400 border border-[var(--border-hairline)] cursor-default'
                          : 'bg-[var(--surface-elevated)] text-gray-600 border border-[var(--border-hairline)] hover:border-[var(--border-control)] hover:text-gray-900 active:scale-[0.97]'
                      }`}
                    >
                      {added ? (
                        <Check className="w-2.5 h-2.5 text-emerald-500" />
                      ) : (
                        <Plus className="w-2.5 h-2.5 text-gray-400" />
                      )}
                      <span>{holiday.name}</span>
                      <span className="text-[10px] text-gray-400 tabular-nums">
                        {holiday.shortDate}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <h2 className="mb-1 text-[15px] font-semibold tracking-[-0.01em] text-gray-900">
          {editingId ? '编辑倒计时' : '新增倒计时'}
        </h2>
        <p className="mb-5 text-[12px] text-gray-400">支持指定日期和固定周期（每周/每月）</p>

        <form className="space-y-4" onSubmit={submit}>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-gray-500">名称</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              className="apple-input"
              placeholder="例如：发版倒计时"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-gray-500">描述</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              rows={2}
              className="apple-input resize-none"
              placeholder="可选描述"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-gray-500">显示单位</label>
              <select
                value={form.display_unit}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    display_unit:
                      e.target.value === 'day_hour' ||
                      e.target.value === 'day_hour_minute' ||
                      e.target.value === 'day_hour_minute_second'
                        ? e.target.value
                        : 'day',
                  }))
                }
                className="apple-input"
              >
                {DISPLAY_UNIT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-gray-500">模式</label>
              <div className="apple-segment w-full grid grid-cols-2 h-[37px]">
                {(
                  [
                    { key: 'target', label: '指定日期' },
                    { key: 'cycle', label: '固定周期' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, mode: opt.key }))}
                    className={`rounded-[8px] text-[12px] font-medium h-full transition-all ${
                      form.mode === opt.key
                        ? 'apple-segment-active'
                        : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {form.mode === 'target' ? (
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-gray-500">指定日期时间</label>
              <input
                type="datetime-local"
                value={form.target_at}
                onChange={(e) => setForm((prev) => ({ ...prev, target_at: e.target.value }))}
                className="apple-input"
              />
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-gray-500">周期类型</label>
                  <div className="apple-segment w-full grid grid-cols-2 h-[37px]">
                    {(
                      [
                        { key: 'weekly', label: '每周' },
                        { key: 'monthly', label: '每月' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, cycle_type: opt.key }))}
                        className={`rounded-[8px] text-[12px] font-medium h-full transition-all ${
                          form.cycle_type === opt.key
                            ? 'apple-segment-active'
                            : 'text-gray-500 hover:text-gray-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-gray-500">时间</label>
                  <input
                    type="time"
                    value={form.time_of_day}
                    onChange={(e) => setForm((prev) => ({ ...prev, time_of_day: e.target.value }))}
                    className="apple-input !bg-[var(--surface-elevated)]"
                  />
                </div>
              </div>

              {form.cycle_type === 'weekly' ? (
                <div>
                  <label className="mb-2 block text-[12px] font-medium text-gray-500">每周多选周几</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {WEEKDAY_OPTIONS.map((day) => {
                      const active = form.weekly_days.includes(day.value);
                      return (
                        <button
                          key={day.value}
                          type="button"
                          onClick={() => toggleWeeklyDay(day.value)}
                          className={`rounded-lg py-1.5 text-[12px] font-medium transition-all ${
                            active
                              ? 'bg-gray-900 text-white shadow-2xs'
                              : 'bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-gray-600 hover:text-gray-900'
                          }`}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-gray-500">每月某日</label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={form.monthly_day}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        monthly_day: Number(e.target.value || 1),
                      }))
                    }
                    className="apple-input !bg-[var(--surface-elevated)]"
                  />
                </div>
              )}
            </div>
          )}

          <div
            onClick={() => setForm((prev) => ({ ...prev, is_active: !prev.is_active }))}
            className="inline-flex items-center gap-2 text-[12.5px] text-gray-600 cursor-pointer select-none"
          >
            <AppleCheckbox
              checked={form.is_active}
              onChange={(checked) => setForm((prev) => ({ ...prev, is_active: checked }))}
              size="sm"
              stopPropagation
              ariaLabel="创建或更新后保持启用"
            />
            <span>创建/更新后保持启用</span>
          </div>

          {error && (
            <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-[12px] text-red-600">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="apple-btn-primary px-4 py-2 text-[13px]"
            >
              {saving ? '保存中...' : editingId ? '保存修改' : '创建倒计时'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="apple-btn-secondary px-4 py-2 text-[13px]"
              >
                取消编辑
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="apple-card min-h-0 p-6">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-gray-900">倒计时列表</h2>
            <p className="text-[12px] text-gray-400 mt-0.5">显示下一个到期时间和剩余时长</p>
          </div>
          <button
            type="button"
            onClick={fetchList}
            className="apple-btn-secondary px-3 py-1.5 text-[12px]"
          >
            刷新
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-[13px] text-gray-400">加载中...</div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-control)] py-12 text-center text-[13px] text-gray-400">
            暂无倒计时，先在左侧创建一个
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4 transition-all hover:border-[var(--border-control)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-[14px] font-semibold text-gray-900">{item.name}</span>
                      <span className="rounded-md bg-[var(--surface-elevated)] border border-[var(--border-hairline)] px-2 py-0.5 text-[10.5px] font-medium text-gray-500">
                        {getCountdownDisplayUnitLabel(item.display_unit)}
                      </span>
                      <span className="rounded-md bg-[var(--surface-elevated)] border border-[var(--border-hairline)] px-2 py-0.5 text-[10.5px] font-medium text-gray-500">
                        {item.mode === 'target' ? '指定日期' : item.cycle_type === 'weekly' ? '每周' : '每月'}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium ${
                          item.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-[var(--surface-elevated)] text-gray-400'
                        }`}
                      >
                        {item.is_active ? '启用中' : '已停用'}
                      </span>
                    </div>

                    {item.description && (
                      <div className="mb-2 text-[12px] text-gray-500">{item.description}</div>
                    )}

                    <div className="text-[11.5px] text-gray-400 tabular-nums">
                      下次到期：{item.next_due_text || '--'}
                    </div>
                  </div>

                  <div className="shrink-0 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-hairline)] px-3 py-1.5 text-[12.5px] font-semibold tabular-nums text-gray-900">
                    {buildCountdownRemainingText(item.next_due_at, item.display_unit, now)}
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-[var(--border-hairline)] flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => fillFormForEdit(item)}
                    className="apple-btn-secondary px-3 py-1 text-[12px]"
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(item)}
                    className="apple-btn-secondary px-3 py-1 text-[12px]"
                  >
                    {item.is_active ? '停用' : '启用'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDeleteItem(item)}
                    className="inline-flex items-center justify-center rounded-[11px] border border-red-200/70 bg-[var(--surface-elevated)] px-3 py-1 text-[12px] font-medium text-red-500 hover:bg-red-50 hover:text-red-600 active:scale-[0.98] transition-all"
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingDeleteItem)}
        title="删除倒计时"
        description={
          pendingDeleteItem ? `确认删除「${pendingDeleteItem.name}」吗？此操作无法撤销。` : ''
        }
        confirmLabel="删除"
        destructive
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDeleteItem(null)}
      />
    </div>
  );
}
