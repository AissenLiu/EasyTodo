'use client';

import { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, X } from 'lucide-react';
import AppleCheckbox from '@/components/AppleCheckbox';
import {
  WIDGET_META,
  type SalaryMode,
  type WidgetId,
  type WidgetsConfig,
} from '@/lib/widgets';

type WidgetConfigModalProps = {
  widgetId: WidgetId | null;
  config: WidgetsConfig;
  onClose: () => void;
  onSave: (patch: Partial<WidgetsConfig>) => Promise<void>;
};

export default function WidgetConfigModal({
  widgetId,
  config,
  onClose,
  onSave,
}: WidgetConfigModalProps) {
  const [salaryDraft, setSalaryDraft] = useState(config.salary);
  const [waterDraft, setWaterDraft] = useState(config.water);
  const [timeDraft, setTimeDraft] = useState(config.timeProgress);
  const [countdownDraft, setCountdownDraft] = useState(config.countdowns);
  const [showAmountText, setShowAmountText] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!widgetId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [widgetId, onClose]);

  if (!widgetId) return null;

  const meta = WIDGET_META[widgetId];

  const handleSubmit = async () => {
    setSaving(true);
    try {
      if (widgetId === 'salary') {
        await onSave({ salary: salaryDraft });
      } else if (widgetId === 'water') {
        await onSave({ water: waterDraft });
      } else if (widgetId === 'time_progress') {
        await onSave({ timeProgress: timeDraft });
      } else if (widgetId === 'countdowns') {
        await onSave({ countdowns: countdownDraft });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/28 backdrop-blur-sm p-4 animate-apple-backdrop"
      onClick={onClose}
    >
      <div
        className="apple-sheet animate-apple-sheet w-full max-w-md p-5 flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-gray-900">
              配置「{meta.title}」
            </h2>
            <p className="text-[12px] text-gray-400 mt-0.5">{meta.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-[var(--surface-subtle)]"
            aria-label="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {widgetId === 'salary' && (
          <div className="space-y-4">
            <div>
              <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                计薪方式
              </label>
              <div className="apple-segment w-full grid grid-cols-3">
                {(
                  [
                    { key: 'monthly', label: '月薪' },
                    { key: 'daily', label: '日薪' },
                    { key: 'hourly', label: '时薪' },
                  ] as { key: SalaryMode; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSalaryDraft((prev) => ({ ...prev, mode: opt.key }))}
                    className={`rounded-[8px] py-1.5 text-[12px] font-medium transition-all ${
                      salaryDraft.mode === opt.key
                        ? 'apple-segment-active'
                        : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-2.5">
              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                  {salaryDraft.mode === 'monthly'
                    ? '月薪金额（隐私隐藏）'
                    : salaryDraft.mode === 'daily'
                    ? '日薪金额（隐私隐藏）'
                    : '时薪金额（隐私隐藏）'}
                </label>
                <div className="relative">
                  <input
                    type={showAmountText ? 'number' : 'password'}
                    min={0}
                    step="any"
                    value={salaryDraft.amount === 0 ? '' : String(salaryDraft.amount)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setSalaryDraft((prev) => ({
                        ...prev,
                        amount: Number.isFinite(val) && val >= 0 ? val : 0,
                      }));
                    }}
                    placeholder="输入金额"
                    className="apple-input pr-9 tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAmountText((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-gray-400 hover:text-gray-800"
                    title={showAmountText ? '隐藏金额' : '查看金额'}
                  >
                    {showAmountText ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">币种</label>
                <select
                  value={salaryDraft.currencySymbol}
                  onChange={(e) =>
                    setSalaryDraft((prev) => ({ ...prev, currencySymbol: e.target.value }))
                  }
                  className="apple-input"
                >
                  <option value="¥">¥ RMB</option>
                  <option value="$">$ USD</option>
                  <option value="HK$">HK$</option>
                  <option value="€">€ EUR</option>
                </select>
              </div>
            </div>

            {salaryDraft.mode === 'monthly' && (
              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                  每月计薪工作日（默认 21.75 天）
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  step="0.25"
                  value={salaryDraft.workdaysPerMonth}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setSalaryDraft((prev) => ({
                      ...prev,
                      workdaysPerMonth: Number.isFinite(val) && val > 0 ? val : 21.75,
                    }));
                  }}
                  className="apple-input tabular-nums"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                  上班时间
                </label>
                <input
                  type="time"
                  value={salaryDraft.workStart}
                  onChange={(e) =>
                    setSalaryDraft((prev) => ({ ...prev, workStart: e.target.value }))
                  }
                  className="apple-input tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                  下班时间
                </label>
                <input
                  type="time"
                  value={salaryDraft.workEnd}
                  onChange={(e) =>
                    setSalaryDraft((prev) => ({ ...prev, workEnd: e.target.value }))
                  }
                  className="apple-input tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5 space-y-3">
              <div
                onClick={() =>
                  setSalaryDraft((prev) => ({ ...prev, hasLunchBreak: !prev.hasLunchBreak }))
                }
                className="flex items-center gap-2 text-[12.5px] font-medium text-gray-700 cursor-pointer select-none"
              >
                <AppleCheckbox
                  checked={salaryDraft.hasLunchBreak}
                  onChange={(checked) =>
                    setSalaryDraft((prev) => ({ ...prev, hasLunchBreak: checked }))
                  }
                  size="sm"
                  stopPropagation
                  ariaLabel="扣除午休时间"
                />
                <span>扣除午休时间（午休期间进度暂停）</span>
              </div>

              {salaryDraft.hasLunchBreak && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">午休开始</label>
                    <input
                      type="time"
                      value={salaryDraft.lunchStart}
                      onChange={(e) =>
                        setSalaryDraft((prev) => ({ ...prev, lunchStart: e.target.value }))
                      }
                      className="apple-input !bg-[var(--surface-elevated)] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">午休结束</label>
                    <input
                      type="time"
                      value={salaryDraft.lunchEnd}
                      onChange={(e) =>
                        setSalaryDraft((prev) => ({ ...prev, lunchEnd: e.target.value }))
                      }
                      className="apple-input !bg-[var(--surface-elevated)] tabular-nums"
                    />
                  </div>
                </div>
              )}
            </div>

            <div
              onClick={() =>
                setSalaryDraft((prev) => ({ ...prev, respectHolidays: !prev.respectHolidays }))
              }
              className="flex items-center gap-2 text-[12.5px] text-gray-700 cursor-pointer select-none"
            >
              <AppleCheckbox
                checked={salaryDraft.respectHolidays}
                onChange={(checked) =>
                  setSalaryDraft((prev) => ({ ...prev, respectHolidays: checked }))
                }
                size="sm"
                stopPropagation
                ariaLabel="自动识别周末与法定节假日"
              />
              <span>自动识别周末与法定节假日（休假日显示休假状态）</span>
            </div>
          </div>
        )}

        {widgetId === 'water' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                  每日目标（杯）
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={waterDraft.dailyGoal}
                  onChange={(e) =>
                    setWaterDraft((prev) => ({
                      ...prev,
                      dailyGoal: Math.max(1, Math.min(30, Math.trunc(Number(e.target.value) || 1))),
                    }))
                  }
                  className="apple-input tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                  单杯容量（ml）
                </label>
                <input
                  type="number"
                  min={50}
                  max={2000}
                  step={50}
                  value={waterDraft.cupMl}
                  onChange={(e) =>
                    setWaterDraft((prev) => ({
                      ...prev,
                      cupMl: Math.max(50, Math.min(2000, Math.trunc(Number(e.target.value) || 250))),
                    }))
                  }
                  className="apple-input tabular-nums"
                />
              </div>
            </div>
            <div className="rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2.5 text-[12px] text-gray-500 tabular-nums">
              每日饮水总目标：{waterDraft.dailyGoal * waterDraft.cupMl} ml（次日零点自动重置计数）
            </div>
          </div>
        )}

        {widgetId === 'time_progress' && (
          <div className="space-y-2.5">
            <label className="block text-[12px] font-medium text-gray-500 mb-1">
              选择需要展示的时间维度
            </label>
            {(
              [
                { key: 'showYear', label: '今年进度（按天实时推进）' },
                { key: 'showMonth', label: '本月进度' },
                { key: 'showWeek', label: '本周进度（周一至周日）' },
                { key: 'showDay', label: '今日进度（24 小时）' },
              ] as const
            ).map((opt) => (
              <div
                key={opt.key}
                onClick={() =>
                  setTimeDraft((prev) => ({ ...prev, [opt.key]: !prev[opt.key] }))
                }
                className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2.5 text-[13px] text-gray-700 cursor-pointer select-none"
              >
                <AppleCheckbox
                  checked={timeDraft[opt.key]}
                  onChange={(checked) =>
                    setTimeDraft((prev) => ({ ...prev, [opt.key]: checked }))
                  }
                  size="sm"
                  stopPropagation
                  ariaLabel={opt.label}
                />
                <span>{opt.label}</span>
              </div>
            ))}
          </div>
        )}

        {widgetId === 'countdowns' && (
          <div className="space-y-3">
            <div>
              <label className="block text-[12px] font-medium text-gray-500 mb-1.5">
                首页右侧栏最多显示条数
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={countdownDraft.sidebarLimit}
                onChange={(e) =>
                  setCountdownDraft((prev) => ({
                    ...prev,
                    sidebarLimit: Math.max(1, Math.min(10, Math.trunc(Number(e.target.value) || 4))),
                  }))
                }
                className="apple-input tabular-nums"
              />
            </div>
            <p className="text-[11.5px] text-gray-400">
              倒计时条目与法定节假日快捷添加可在顶部切到「倒计时管理」标签页进行编辑。
            </p>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="apple-btn-secondary px-3.5 py-1.5 text-[12.5px]"
          >
            取消
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit()}
            className="apple-btn-primary px-4 py-1.5 text-[12.5px]"
          >
            <Check className="w-3.5 h-3.5" />
            {saving ? '保存中...' : '保存配置'}
          </button>
        </div>
      </div>
    </div>
  );
}
