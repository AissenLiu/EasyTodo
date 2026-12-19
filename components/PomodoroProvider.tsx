'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { TimerReset, X } from 'lucide-react';
import {
  DEFAULT_POMODORO_SETTINGS,
  getNextSessionTypeAfterCompletion,
  getSessionLabel,
  getSessionMinutes,
  normalizePomodoroSettings,
  type PomodoroSessionRecord,
  type PomodoroSessionType,
  type PomodoroSettings,
  type PomodoroTimerStatus,
} from '@/lib/pomodoro';
import { playChime, sendDesktopNotification } from '@/lib/notifications';

type PomodoroContextValue = {
  settings: PomodoroSettings;
  isLoading: boolean;
  isSavingSettings: boolean;
  currentType: PomodoroSessionType;
  timerStatus: PomodoroTimerStatus;
  remainingSeconds: number;
  completedWorkCount: number;
  recentSessions: PomodoroSessionRecord[];
  error: string;
  startOrResume: () => void;
  pause: () => void;
  resetCurrentStage: () => void;
  switchStage: (type: PomodoroSessionType) => void;
  saveSettings: (next: Omit<PomodoroSettings, 'id'>) => Promise<boolean>;
};

const PomodoroContext = createContext<PomodoroContextValue | null>(null);

export function PomodoroProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<PomodoroSettings>(DEFAULT_POMODORO_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const [currentType, setCurrentType] = useState<PomodoroSessionType>('work');
  const [timerStatus, setTimerStatus] = useState<PomodoroTimerStatus>('idle');
  const [remainingSeconds, setRemainingSeconds] = useState(
    DEFAULT_POMODORO_SETTINGS.work_minutes * 60
  );
  const [completedWorkCount, setCompletedWorkCount] = useState(0);
  const [recentSessions, setRecentSessions] = useState<PomodoroSessionRecord[]>([]);
  const [error, setError] = useState('');
  const [completionBanner, setCompletionBanner] = useState<string | null>(null);

  const timerStatusRef = useRef<PomodoroTimerStatus>('idle');
  const currentTypeRef = useRef<PomodoroSessionType>('work');
  const settingsRef = useRef<PomodoroSettings>(DEFAULT_POMODORO_SETTINGS);
  const completedWorkCountRef = useRef(0);
  const targetEndAtRef = useRef<number | null>(null);
  const sessionStartedAtRef = useRef<string | null>(null);
  const plannedMinutesRef = useRef<number | null>(null);
  const completeLockRef = useRef(false);

  useEffect(() => {
    timerStatusRef.current = timerStatus;
  }, [timerStatus]);

  useEffect(() => {
    currentTypeRef.current = currentType;
  }, [currentType]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    completedWorkCountRef.current = completedWorkCount;
  }, [completedWorkCount]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [settingsRes, sessionsRes] = await Promise.all([
          fetch('/api/pomodoro/settings'),
          fetch('/api/pomodoro/sessions?limit=12'),
        ]);
        const settingsData = normalizePomodoroSettings(await settingsRes.json());
        const sessionsData = (await sessionsRes.json()) as PomodoroSessionRecord[];
        if (!active) return;

        setSettings(settingsData);
        settingsRef.current = settingsData;
        const safeSessions = Array.isArray(sessionsData) ? sessionsData : [];
        setRecentSessions(safeSessions);

        const workCompleted = safeSessions.filter(
          (item) => item.session_type === 'work' && item.status === 'completed'
        ).length;
        setCompletedWorkCount(workCompleted);
        completedWorkCountRef.current = workCompleted;

        if (timerStatusRef.current === 'idle') {
          setRemainingSeconds(settingsData.work_minutes * 60);
        }
      } catch (e) {
        console.error(e);
        if (active) setError('加载番茄钟数据失败，请稍后重试。');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const resetCurrentStage = useCallback(() => {
    targetEndAtRef.current = null;
    sessionStartedAtRef.current = null;
    plannedMinutesRef.current = null;
    completeLockRef.current = false;
    setTimerStatus('idle');
    setRemainingSeconds(getSessionMinutes(currentTypeRef.current, settingsRef.current) * 60);
  }, []);

  const switchStage = useCallback((type: PomodoroSessionType) => {
    currentTypeRef.current = type;
    setCurrentType(type);
    targetEndAtRef.current = null;
    sessionStartedAtRef.current = null;
    plannedMinutesRef.current = null;
    completeLockRef.current = false;
    setTimerStatus('idle');
    setRemainingSeconds(getSessionMinutes(type, settingsRef.current) * 60);
  }, []);

  const completeCurrentStage = useCallback(async () => {
    if (completeLockRef.current) return;
    completeLockRef.current = true;

    const endedAt = new Date().toISOString();
    const type = currentTypeRef.current;
    const plannedMinutes =
      plannedMinutesRef.current ?? getSessionMinutes(type, settingsRef.current);
    const startedAt =
      sessionStartedAtRef.current ??
      new Date(Date.now() - plannedMinutes * 60 * 1000).toISOString();

    const payload = {
      session_type: type,
      planned_minutes: plannedMinutes,
      started_at: startedAt,
      ended_at: endedAt,
      status: 'completed',
    };

    try {
      const res = await fetch('/api/pomodoro/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const savedSession = (await res.json()) as PomodoroSessionRecord;
      if (savedSession && savedSession.id) {
        setRecentSessions((prev) => [savedSession, ...prev].slice(0, 12));
      }
    } catch (e) {
      console.error(e);
    }

    let nextWorkCount = completedWorkCountRef.current;
    if (type === 'work') {
      nextWorkCount += 1;
      completedWorkCountRef.current = nextWorkCount;
      setCompletedWorkCount(nextWorkCount);
    }

    const nextType = getNextSessionTypeAfterCompletion(
      type,
      nextWorkCount,
      settingsRef.current.long_break_interval
    );

    const finishedLabel = getSessionLabel(type);
    const nextLabel = getSessionLabel(nextType);
    const message = `${finishedLabel}已完成，下一阶段：${nextLabel}`;

    playChime('pomodoro');
    setCompletionBanner(message);
    void sendDesktopNotification('番茄钟阶段完成', message);

    currentTypeRef.current = nextType;
    setCurrentType(nextType);
    setTimerStatus('idle');
    setRemainingSeconds(getSessionMinutes(nextType, settingsRef.current) * 60);
    targetEndAtRef.current = null;
    sessionStartedAtRef.current = null;
    plannedMinutesRef.current = null;
    completeLockRef.current = false;
  }, []);

  useEffect(() => {
    if (!completionBanner) return;
    const t = window.setTimeout(() => setCompletionBanner(null), 8000);
    return () => window.clearTimeout(t);
  }, [completionBanner]);

  useEffect(() => {
    if (timerStatus !== 'running') return;

    const tick = () => {
      if (targetEndAtRef.current === null) return;
      const diff = targetEndAtRef.current - Date.now();
      const nextSeconds = Math.ceil(diff / 1000);

      if (nextSeconds <= 0) {
        setRemainingSeconds(0);
        targetEndAtRef.current = null;
        setTimerStatus('idle');
        void completeCurrentStage();
        return;
      }

      setRemainingSeconds(nextSeconds);
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [timerStatus, completeCurrentStage]);

  const startOrResume = useCallback(() => {
    if (timerStatusRef.current === 'running') return;
    let seconds = remainingSeconds;
    if (timerStatusRef.current === 'idle') {
      if (seconds <= 0) {
        seconds = getSessionMinutes(currentTypeRef.current, settingsRef.current) * 60;
        setRemainingSeconds(seconds);
      }
      sessionStartedAtRef.current = new Date().toISOString();
      plannedMinutesRef.current = Math.max(1, Math.ceil(seconds / 60));
    }

    targetEndAtRef.current = Date.now() + Math.max(1, seconds) * 1000;
    setTimerStatus('running');
  }, [remainingSeconds]);

  const pause = useCallback(() => {
    if (timerStatusRef.current !== 'running') return;
    if (targetEndAtRef.current !== null) {
      const diff = targetEndAtRef.current - Date.now();
      setRemainingSeconds(Math.max(0, Math.ceil(diff / 1000)));
    }
    targetEndAtRef.current = null;
    setTimerStatus('paused');
  }, []);

  const saveSettings = useCallback(async (next: Omit<PomodoroSettings, 'id'>) => {
    setIsSavingSettings(true);
    setError('');
    const normalized = normalizePomodoroSettings({
      ...next,
      id: 1,
    });

    try {
      const res = await fetch('/api/pomodoro/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalized),
      });
      const data = normalizePomodoroSettings(await res.json());
      setSettings(data);
      settingsRef.current = data;
      if (timerStatusRef.current === 'idle') {
        setRemainingSeconds(getSessionMinutes(currentTypeRef.current, data) * 60);
      }
      return true;
    } catch (e) {
      console.error(e);
      setError('保存设置失败，请稍后重试。');
      return false;
    } finally {
      setIsSavingSettings(false);
    }
  }, []);

  return (
    <PomodoroContext.Provider
      value={{
        settings,
        isLoading,
        isSavingSettings,
        currentType,
        timerStatus,
        remainingSeconds,
        completedWorkCount,
        recentSessions,
        error,
        startOrResume,
        pause,
        resetCurrentStage,
        switchStage,
        saveSettings,
      }}
    >
      {children}

      {completionBanner && (
        <div className="fixed bottom-5 right-5 z-[60] flex items-center gap-3 rounded-xl border border-gray-200/90 bg-white/95 backdrop-blur-md px-4 py-3 shadow-lg">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <TimerReset className="h-4 w-4" />
          </div>
          <div className="text-[13px] font-medium text-gray-800">{completionBanner}</div>
          <button
            onClick={() => setCompletionBanner(null)}
            className="p-1 rounded-md text-gray-400 hover:text-gray-900 hover:bg-gray-100"
            aria-label="关闭提示"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </PomodoroContext.Provider>
  );
}

export function usePomodoro() {
  const ctx = useContext(PomodoroContext);
  if (!ctx) {
    throw new Error('usePomodoro must be used within PomodoroProvider');
  }
  return ctx;
}
