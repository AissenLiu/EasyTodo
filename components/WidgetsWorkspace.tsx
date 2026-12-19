'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
  Droplets,
  Eye,
  EyeOff,
  Hourglass,
  Minus,
  Pin,
  Plus,
  RotateCcw,
  Settings2,
  Wallet,
  X,
} from 'lucide-react';
import PageShell from '@/components/PageShell';
import CountdownManager from '@/components/CountdownManager';
import WidgetConfigModal from '@/components/WidgetConfigModal';
import { useNow } from '@/hooks/useNow';
import { useWidgetsConfig } from '@/hooks/useWidgetsConfig';
import {
  buildCountdownRemainingText,
  type CountdownRecord,
} from '@/lib/countdowns';
import {
  calculateSalaryStats,
  calculateTimeProgress,
  formatLocalYmd,
  WIDGET_META,
  type WidgetId,
} from '@/lib/widgets';

type TabKey = 'gallery' | 'countdowns';

type CountdownPreviewItem = CountdownRecord & {
  next_due_at: string | null;
  next_due_text: string;
  remaining_text: string;
};

export default function WidgetsWorkspace() {
  const searchParams = useSearchParams();
  const queryTab: TabKey = searchParams.get('tab') === 'countdowns' ? 'countdowns' : 'gallery';
  const [manualTab, setManualTab] = useState<{ base: TabKey; value: TabKey } | null>(null);
  const activeTab: TabKey = manualTab && manualTab.base === queryTab ? manualTab.value : queryTab;
  const setActiveTab = (next: TabKey) => setManualTab({ base: queryTab, value: next });

  const [editingWidget, setEditingWidget] = useState<WidgetId | null>(null);
  const [countdownPreview, setCountdownPreview] = useState<CountdownPreviewItem[]>([]);

  const now = useNow('second');
  const { config, updateConfig } = useWidgetsConfig();

  useEffect(() => {
    if (activeTab !== 'gallery') return;
    let mounted = true;
    const loadCountdowns = async () => {
      try {
        const res = await fetch('/api/countdowns?activeOnly=1&limit=3', { cache: 'no-store' });
        const data = await res.json();
        if (mounted) {
          setCountdownPreview(Array.isArray(data) ? data : []);
        }
      } catch {
        if (mounted) setCountdownPreview([]);
      }
    };
    void loadCountdowns();
    return () => {
      mounted = false;
    };
  }, [activeTab]);

  const salaryStats = calculateSalaryStats(config.salary, now);
  const timeProgressItems = calculateTimeProgress(config.timeProgress, now);

  const todayYmd = formatLocalYmd(now);
  const waterCount = config.water.dateYmd === todayYmd ? config.water.count : 0;
  const waterGoal = Math.max(1, config.water.dailyGoal);
  const waterPercent = Math.min(100, Math.round((waterCount / waterGoal) * 100));

  const isPinned = (id: WidgetId) => config.pinnedOrder.includes(id);

  const togglePin = (id: WidgetId) => {
    const next = isPinned(id)
      ? config.pinnedOrder.filter((item) => item !== id)
      : [...config.pinnedOrder, id];
    void updateConfig({ pinnedOrder: next });
  };

  const movePinned = (index: number, delta: -1 | 1) => {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= config.pinnedOrder.length) return;
    const next = [...config.pinnedOrder];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    void updateConfig({ pinnedOrder: next });
  };

  const setWaterCount = (nextCount: number) => {
    void updateConfig({
      water: {
        dateYmd: todayYmd,
        count: Math.max(0, Math.min(99, nextCount)),
      },
    });
  };

  const formatMoney = (value: number) =>
    config.salary.masked
      ? `${config.salary.currencySymbol} ••••`
      : `${config.salary.currencySymbol} ${value.toLocaleString('zh-CN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;

  const renderCardHeader = (
    id: WidgetId,
    icon: React.ReactNode,
    extraRight?: React.ReactNode
  ) => {
    const pinned = isPinned(id);
    return (
      <div className="flex items-start justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-subtle)]">
            {icon}
          </div>
          <div className="min-w-0">
            <h2 className="text-[14.5px] font-semibold tracking-[-0.015em] text-gray-900 truncate">
              {WIDGET_META[id].title}
            </h2>
            <p className="text-[11.5px] text-gray-400 truncate">
              {WIDGET_META[id].subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {extraRight}
          <button
            type="button"
            onClick={() => togglePin(id)}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-all active:scale-[0.97] ${
              pinned
                ? 'bg-gray-900 text-white'
                : 'bg-[var(--surface-subtle)] text-gray-500 hover:text-gray-900'
            }`}
            title={pinned ? '已钉选到首页右侧栏，点击取消' : '钉选到首页右侧栏'}
          >
            <Pin className="w-3 h-3" />
            <span>{pinned ? '已钉选' : '钉选'}</span>
          </button>
          <button
            type="button"
            onClick={() => setEditingWidget(id)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-[var(--surface-subtle)] hover:text-gray-900 transition-colors"
            title={`配置${WIDGET_META[id].title}`}
            aria-label={`配置${WIDGET_META[id].title}`}
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const ringRadius = 36;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - waterPercent / 100);

  return (
    <PageShell
      title="小组件"
      description="苹果桌面质感效率小组件，支持一键钉选到首页右侧栏并自由调整顺序。"
      fill
      actions={
        <div className="apple-segment">
          <button
            type="button"
            onClick={() => setActiveTab('gallery')}
            className={`rounded-[8px] px-3 py-1 text-[12px] font-medium transition-all ${
              activeTab === 'gallery'
                ? 'apple-segment-active'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            小组件画廊
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('countdowns')}
            className={`rounded-[8px] px-3 py-1 text-[12px] font-medium transition-all ${
              activeTab === 'countdowns'
                ? 'apple-segment-active'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            倒计时管理
          </button>
        </div>
      }
    >
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        {activeTab === 'countdowns' ? (
          <CountdownManager />
        ) : (
          <div className="space-y-5 pb-6">
            {/* 首页右侧栏钉选与排序管理条 */}
            <div className="apple-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[12px] font-medium text-gray-500 shrink-0">
                <Pin className="w-3.5 h-3.5 text-gray-400" />
                <span>首页右侧栏展示顺序</span>
              </div>

              {config.pinnedOrder.length === 0 ? (
                <span className="text-[12px] text-gray-400">
                  暂未钉选小组件，点击下方卡片右上角「钉选」即可在首页月历下方展示
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {config.pinnedOrder.map((id, idx) => (
                    <div
                      key={id}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] pl-2.5 pr-1 py-1 text-[12px] font-medium text-gray-800"
                    >
                      <span>{WIDGET_META[id].title}</span>
                      {config.pinnedOrder.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePinned(idx, -1)}
                            className="p-0.5 rounded-md text-gray-400 hover:text-gray-900 hover:bg-[var(--surface-elevated)] disabled:opacity-25 disabled:pointer-events-none"
                            title="前移"
                            aria-label="前移"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === config.pinnedOrder.length - 1}
                            onClick={() => movePinned(idx, 1)}
                            className="p-0.5 rounded-md text-gray-400 hover:text-gray-900 hover:bg-[var(--surface-elevated)] disabled:opacity-25 disabled:pointer-events-none"
                            title="后移"
                            aria-label="后移"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => togglePin(id)}
                        className="p-0.5 rounded-md text-gray-400 hover:text-red-500 hover:bg-red-50"
                        title="取消钉选"
                        aria-label="取消钉选"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4 张实时互动苹果小组件画廊网格 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* 1. 今日已赚（实时薪资 + 下班进度） */}
              <section className="apple-card p-6 flex flex-col justify-between">
                <div>
                  {renderCardHeader(
                    'salary',
                    <Wallet className="w-4 h-4 text-emerald-600" />,
                    <button
                      type="button"
                      onClick={() =>
                        void updateConfig({ salary: { masked: !config.salary.masked } })
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-[var(--surface-subtle)] hover:text-gray-900 transition-colors"
                      title={config.salary.masked ? '显示金额' : '一键隐藏金额'}
                      aria-label={config.salary.masked ? '显示金额' : '一键隐藏金额'}
                    >
                      {config.salary.masked ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}

                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-gray-500">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            salaryStats.status === 'working'
                              ? 'bg-emerald-500 animate-pulse'
                              : salaryStats.status === 'after_work'
                              ? 'bg-emerald-500'
                              : salaryStats.status === 'lunch'
                              ? 'bg-amber-500'
                              : 'bg-gray-400'
                          }`}
                        />
                        {salaryStats.statusLabel}
                      </span>

                      {!salaryStats.isNaturalWorkday && config.salary.respectHolidays && (
                        <button
                          type="button"
                          onClick={() =>
                            void updateConfig({
                              salary: { previewWorkday: !config.salary.previewWorkday },
                            })
                          }
                          className="text-[11px] font-medium text-gray-500 hover:text-gray-900 underline-offset-2 hover:underline"
                        >
                          {config.salary.previewWorkday ? '恢复休假态' : '按工作日预览'}
                        </button>
                      )}
                    </div>

                    <div className="text-[36px] font-bold tracking-[-0.03em] tabular-nums text-gray-900 leading-tight">
                      {formatMoney(salaryStats.earnedToday)}
                    </div>

                    <div className="mt-4">
                      <div className="flex items-center justify-between text-[11.5px] text-gray-500 mb-1.5 tabular-nums">
                        <span>{salaryStats.subLabel}</span>
                        <span className="font-semibold text-gray-800">
                          {salaryStats.progressPercent.toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--surface-elevated)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gray-900 transition-all duration-500"
                          style={{ width: `${salaryStats.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-gray-400 tabular-nums">
                  <span>
                    班次 {config.salary.workStart} – {config.salary.workEnd}
                    {config.salary.hasLunchBreak
                      ? `（午休 ${config.salary.lunchStart}–${config.salary.lunchEnd}）`
                      : ''}
                  </span>
                  <span>
                    日薪 {formatMoney(salaryStats.dailyPay)} · 时薪 {formatMoney(salaryStats.hourlyRate)}
                  </span>
                </div>
              </section>

              {/* 2. 倒计时预览卡片 */}
              <section className="apple-card p-6 flex flex-col justify-between">
                <div>
                  {renderCardHeader(
                    'countdowns',
                    <Hourglass className="w-4 h-4 text-orange-500" />
                  )}

                  {countdownPreview.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--border-control)] py-10 text-center text-[12.5px] text-gray-400">
                      暂无启用中的倒计时，可前往一键添加下一个法定节假日
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {countdownPreview.map((item) => {
                        const rawDue = (item.next_due_text || '').split(' ')[0];
                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-2.5"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-[13px] font-semibold text-gray-900 truncate">
                                {item.name}
                              </span>
                              <span className="text-[11px] text-gray-400 tabular-nums shrink-0">
                                {rawDue || '--'}
                              </span>
                            </div>
                            <div className="mt-1">
                              <span className="inline-flex rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-hairline)] px-2 py-0.5 text-[11.5px] font-semibold tabular-nums text-gray-800">
                                {buildCountdownRemainingText(
                                  item.next_due_at,
                                  item.display_unit,
                                  now
                                )}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11.5px] text-gray-400">
                    支持指定日期、每周/每月周期与法定节假日
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('countdowns')}
                    className="apple-btn-secondary shrink-0 px-3 py-1.5 text-[12px]"
                  >
                    管理倒计时
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </section>

              {/* 3. 每日喝水打卡 */}
              <section className="apple-card p-6 flex flex-col justify-between">
                <div>
                  {renderCardHeader('water', <Droplets className="w-4 h-4 text-sky-500" />)}

                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-5 flex items-center gap-5">
                    <div className="relative flex h-[88px] w-[88px] shrink-0 items-center justify-center">
                      <svg className="h-[88px] w-[88px] -rotate-90" viewBox="0 0 88 88">
                        <circle
                          cx="44"
                          cy="44"
                          r={ringRadius}
                          fill="none"
                          stroke="var(--surface-elevated)"
                          strokeWidth="7"
                        />
                        <circle
                          cx="44"
                          cy="44"
                          r={ringRadius}
                          fill="none"
                          stroke="#0ea5e9"
                          strokeWidth="7"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          className="transition-all duration-300"
                        />
                      </svg>
                      <div className="absolute flex flex-col items-center">
                        <span className="text-[18px] font-bold tabular-nums text-gray-900 leading-none">
                          {waterPercent}%
                        </span>
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-[22px] font-bold tabular-nums text-gray-900">
                        {waterCount}
                        <span className="text-[13px] font-medium text-gray-400 ml-1">
                          / {waterGoal} 杯
                        </span>
                      </div>
                      <div className="text-[12px] text-gray-500 tabular-nums mt-1">
                        已饮用 {waterCount * config.water.cupMl} ml · 目标{' '}
                        {waterGoal * config.water.cupMl} ml
                      </div>
                      <div className="text-[11px] text-gray-400 mt-1">
                        {waterCount >= waterGoal
                          ? '今日喝水目标已达成，继续保持'
                          : `还差 ${waterGoal - waterCount} 杯达成今日目标`}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWaterCount(waterCount + 1)}
                    className="apple-btn-primary px-4 py-2 text-[12.5px]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    喝了 1 杯（+{config.water.cupMl}ml）
                  </button>
                  <button
                    type="button"
                    disabled={waterCount <= 0}
                    onClick={() => setWaterCount(waterCount - 1)}
                    className="apple-btn-secondary px-3 py-2 text-[12.5px]"
                    title="减一杯"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={waterCount === 0}
                    onClick={() => setWaterCount(0)}
                    className="apple-btn-secondary px-3 py-2 text-[12px]"
                    title="重置今日喝水记录"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    重置
                  </button>
                </div>
              </section>

              {/* 4. 今年 / 本月 / 本周时间进度 */}
              <section className="apple-card p-6 flex flex-col justify-between">
                <div>
                  {renderCardHeader(
                    'time_progress',
                    <Clock3 className="w-4 h-4 text-indigo-500" />
                  )}

                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-5 space-y-4">
                    {timeProgressItems.length === 0 ? (
                      <div className="py-6 text-center text-[12.5px] text-gray-400">
                        请点击右上角配置图标，至少勾选一个时间维度
                      </div>
                    ) : (
                      timeProgressItems.map((item) => (
                        <div key={item.key}>
                          <div className="flex items-baseline justify-between gap-2 mb-1.5">
                            <span className="text-[13px] font-semibold text-gray-900">
                              {item.label}
                            </span>
                            <div className="flex items-baseline gap-2 tabular-nums">
                              <span className="text-[11px] text-gray-400">{item.detail}</span>
                              <span className="text-[13px] font-semibold text-gray-900">
                                {item.percent.toFixed(1)}%
                              </span>
                            </div>
                          </div>
                          <div className="h-2 w-full rounded-full bg-[var(--surface-elevated)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gray-900 transition-all duration-500"
                              style={{ width: `${item.percent}%` }}
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="mt-4 text-[11.5px] text-gray-400 tabular-nums">
                  当前本地时间：{now.toLocaleString('zh-CN', { hour12: false })}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>

      <WidgetConfigModal
        key={editingWidget ?? 'closed'}
        widgetId={editingWidget}
        config={config}
        onClose={() => setEditingWidget(null)}
        onSave={updateConfig}
      />
    </PageShell>
  );
}
