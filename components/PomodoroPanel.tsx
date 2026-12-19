'use client';

import { useEffect, useState } from 'react';
import { Check, Pause, Play, RotateCcw, Save } from 'lucide-react';
import {
  formatTimerSeconds,
  getSessionLabel,
  getSessionMinutes,
  type PomodoroSessionType,
  type PomodoroSettings,
} from '@/lib/pomodoro';
import { usePomodoro } from '@/components/PomodoroProvider';

type SettingsDraft = {
  work_minutes: number;
  short_break_minutes: number;
  long_break_minutes: number;
  long_break_interval: number;
};

const draftFromSettings = (settings: PomodoroSettings): SettingsDraft => ({
  work_minutes: settings.work_minutes,
  short_break_minutes: settings.short_break_minutes,
  long_break_minutes: settings.long_break_minutes,
  long_break_interval: settings.long_break_interval,
});

const formatDateTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', { hour12: false });
};

const inputCls = 'apple-input mt-1.5';

export default function PomodoroPanel() {
  const {
    settings,
    isLoading,
    isSavingSettings,
    currentType,
    timerStatus,
    remainingSeconds,
    recentSessions,
    error,
    startOrResume,
    pause,
    resetCurrentStage,
    switchStage,
    saveSettings,
  } = usePomodoro();

  const [draftSettings, setDraftSettings] = useState<SettingsDraft>(() =>
    draftFromSettings(settings)
  );
  const [savedTip, setSavedTip] = useState(false);

  useEffect(() => {
    setDraftSettings(draftFromSettings(settings));
  }, [settings]);

  const handleSaveSettings = async () => {
    const ok = await saveSettings(draftSettings);
    if (ok) {
      setSavedTip(true);
      window.setTimeout(() => setSavedTip(false), 1800);
    }
  };

  const setDraftNumber = (key: keyof SettingsDraft, value: string) => {
    const parsed = Number(value);
    setDraftSettings((prev) => ({
      ...prev,
      [key]: Number.isFinite(parsed) ? Math.trunc(parsed) : prev[key],
    }));
  };

  const stageTotalSeconds = getSessionMinutes(currentType, settings) * 60;
  const progress =
    stageTotalSeconds > 0
      ? Math.min(100, Math.max(0, ((stageTotalSeconds - remainingSeconds) / stageTotalSeconds) * 100))
      : 0;

  const statusLabel =
    timerStatus === 'running' ? '进行中' : timerStatus === 'paused' ? '已暂停' : '待开始';

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-5">
      <section className="apple-card p-6 lg:p-7 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-3 mb-5">
            <div className="apple-segment flex-1 grid grid-cols-3">
              {(['work', 'short_break', 'long_break'] as PomodoroSessionType[]).map((type) => (
                <button
                  key={type}
                  onClick={() => switchStage(type)}
                  className={`px-3 py-1.5 text-[12.5px] rounded-[8px] font-medium transition-all ${
                    currentType === type
                      ? 'apple-segment-active'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  {getSessionLabel(type)}
                </button>
              ))}
            </div>
            <span
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                timerStatus === 'running'
                  ? 'bg-emerald-50 text-emerald-700'
                  : timerStatus === 'paused'
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-[var(--surface-subtle)] text-gray-500'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  timerStatus === 'running'
                    ? 'bg-emerald-500 animate-pulse'
                    : timerStatus === 'paused'
                    ? 'bg-amber-500'
                    : 'bg-gray-400'
                }`}
              />
              {statusLabel}
            </span>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] p-8 mb-6 bg-[var(--surface-subtle)]">
            <div className="text-[12px] font-medium text-gray-500 mb-2">
              {getSessionLabel(currentType)}
            </div>
            <div className="text-6xl font-bold tracking-[-0.03em] tabular-nums text-gray-900 mb-6">
              {formatTimerSeconds(remainingSeconds)}
            </div>
            <div className="h-1.5 w-full bg-[var(--border-hairline)] rounded-full overflow-hidden">
              <div
                className="h-full bg-gray-900 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        <div>
          <div className="flex flex-wrap gap-2.5">
            {timerStatus === 'running' ? (
              <button
                onClick={pause}
                className="apple-btn-primary px-5 py-2.5 text-[13px]"
              >
                <Pause className="w-4 h-4" />
                暂停
              </button>
            ) : (
              <button
                onClick={startOrResume}
                className="apple-btn-primary px-5 py-2.5 text-[13px]"
              >
                <Play className="w-4 h-4" />
                {timerStatus === 'paused' ? '继续' : '开始专注'}
              </button>
            )}
            <button
              onClick={resetCurrentStage}
              className="apple-btn-secondary px-4 py-2.5 text-[13px]"
            >
              <RotateCcw className="w-4 h-4" />
              重置
            </button>
          </div>

          {error && <div className="mt-4 text-[12px] text-red-500">{error}</div>}
        </div>
      </section>

      <section className="space-y-5">
        <div className="apple-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-gray-900">计时设置</h3>
            <button
              onClick={handleSaveSettings}
              disabled={isSavingSettings}
              className="apple-btn-primary px-3 py-1.5 text-[12px]"
            >
              {savedTip ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Save className="w-3.5 h-3.5" />}
              {savedTip ? '已保存' : '保存'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-[12px] font-medium text-gray-500">
              工作时长 (分钟)
              <input
                type="number"
                min={1}
                max={180}
                value={draftSettings.work_minutes}
                onChange={(e) => setDraftNumber('work_minutes', e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block text-[12px] font-medium text-gray-500">
              短休息 (分钟)
              <input
                type="number"
                min={1}
                max={90}
                value={draftSettings.short_break_minutes}
                onChange={(e) => setDraftNumber('short_break_minutes', e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block text-[12px] font-medium text-gray-500">
              长休息 (分钟)
              <input
                type="number"
                min={1}
                max={180}
                value={draftSettings.long_break_minutes}
                onChange={(e) => setDraftNumber('long_break_minutes', e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block text-[12px] font-medium text-gray-500">
              长休息周期
              <input
                type="number"
                min={2}
                max={12}
                value={draftSettings.long_break_interval}
                onChange={(e) => setDraftNumber('long_break_interval', e.target.value)}
                className={inputCls}
              />
            </label>
          </div>
          <div className="text-[11px] text-gray-400 mt-3">
            每完成 {settings.long_break_interval} 个专注阶段后自动进入长休息。
          </div>
        </div>

        <div className="apple-card p-5">
          <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-gray-900 mb-3.5">最近会话</h3>
          {isLoading ? (
            <div className="text-[12px] text-gray-400">加载中...</div>
          ) : recentSessions.length === 0 ? (
            <div className="text-[12px] text-gray-400 py-4 text-center">暂无完成记录</div>
          ) : (
            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
              {recentSessions.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--border-hairline)] px-3.5 py-2.5 bg-[var(--surface-subtle)] flex items-center justify-between"
                >
                  <div>
                    <div className="text-[12.5px] font-semibold text-gray-900">
                      {getSessionLabel(item.session_type)}
                    </div>
                    <div className="text-[11px] text-gray-400 tabular-nums mt-0.5">
                      {formatDateTime(item.started_at)}
                    </div>
                  </div>
                  <span className="text-[11px] font-medium tabular-nums text-gray-600 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-lg px-2 py-0.5">
                    {item.planned_minutes} 分钟
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
