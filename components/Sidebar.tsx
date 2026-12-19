'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AppWindow,
  ArrowLeft,
  LayoutGrid,
  LayoutList,
  PieChart,
  Settings,
  TimerReset,
  ClipboardList,
  NotebookText,
  Bot,
  Terminal,
  Brain,
  Server,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import AppIconMark from '@/components/AppIconMark';
import { usePomodoro } from '@/components/PomodoroProvider';
import { useAppIcon } from '@/hooks/useAppIcon';
import { useResizablePane } from '@/hooks/useResizablePane';
import { formatTimerSeconds, getSessionLabel } from '@/lib/pomodoro';
import { isMacDesktop } from '@/lib/notifications';

const SIDEBAR_STORAGE_KEY = 'focusflow-sidebar-collapsed';
const SIDEBAR_WIDTH_STORAGE_KEY = 'focusflow-sidebar-width';
const COLLAPSED_SIDEBAR_WIDTH = 60;

type NavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const FOCUS_LINKS: NavLink[] = [
  { href: '/', label: '我的任务', icon: LayoutList },
  { href: '/pomodoro', label: '番茄钟', icon: TimerReset },
  { href: '/widgets', label: '小组件', icon: LayoutGrid },
];

const WORKSPACE_LINKS: NavLink[] = [
  { href: '/memos', label: '备忘录', icon: NotebookText },
  { href: '/clipboard', label: '剪切板', icon: ClipboardList },
  { href: '/stats', label: '统计看板', icon: PieChart },
];

const SETTINGS_LINKS: NavLink[] = [
  { href: '/settings#icon-settings', label: '桌面图标', icon: AppWindow },
  { href: '/settings#model-settings', label: '大模型设置', icon: Brain },
  { href: '/settings#bot-settings', label: '机器人设置', icon: Bot },
  { href: '/settings#command-settings', label: '快捷指令', icon: Terminal },
  { href: '/settings#mcp-settings', label: 'MCP 接入', icon: Server },
];

export default function Sidebar() {
  const pathname = usePathname();
  const isSettings = pathname.startsWith('/settings');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMac, setIsMac] = useState(false);
  const [hash, setHash] = useState('');

  const { currentType, timerStatus, remainingSeconds, startOrResume, pause } = usePomodoro();
  const { appIcon } = useAppIcon();
  const { width, isResizing, handlePointerDown, resetWidth } = useResizablePane({
    storageKey: SIDEBAR_WIDTH_STORAGE_KEY,
    defaultWidth: 220,
    minWidth: 180,
    maxWidth: 340,
    direction: 'right',
  });

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setIsMac(isMacDesktop());
      try {
        const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
        if (saved === '1') setIsCollapsed(true);
      } catch {}
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [pathname]);

  const backLink: NavLink = { href: '/', label: '返回我的任务', icon: ArrowLeft };

  const renderLink = (link: NavLink, isSection: boolean) => {
    const Icon = link.icon;
    const anchor = link.href.includes('#') ? `#${link.href.split('#')[1]}` : '';
    const isActive = isSection
      ? anchor
        ? hash
          ? hash === anchor
          : link.href === SETTINGS_LINKS[0].href
        : false
      : pathname === link.href;

    return (
      <Link
        key={link.href}
        href={link.href}
        title={isCollapsed ? link.label : undefined}
        className={`flex items-center ${
          isCollapsed ? 'justify-center px-0' : 'px-2.5'
        } py-[7px] rounded-[9px] text-[13px] transition-all ${
          isActive
            ? 'bg-[var(--surface-sidebar-active)] text-gray-900 font-semibold'
            : 'text-gray-500 hover:bg-[var(--surface-sidebar-hover)] hover:text-gray-900 font-medium'
        }`}
      >
        <Icon
          className={`w-[16px] h-[16px] shrink-0 ${isActive ? 'text-gray-900' : 'text-gray-400'}`}
          strokeWidth={isActive ? 2.2 : 1.9}
        />
        {!isCollapsed && <span className="ml-2.5 truncate">{link.label}</span>}
      </Link>
    );
  };

  return (
    <aside
      style={{ width: isCollapsed ? COLLAPSED_SIDEBAR_WIDTH : width }}
      className={`${
        isResizing ? 'transition-none' : 'transition-[width] duration-200'
      } relative flex flex-col h-screen shrink-0 bg-[var(--surface-shell)] select-none`}
    >
      {!isCollapsed && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="调整左侧边栏宽度"
          title="拖拽调整宽度，双击恢复默认"
          onPointerDown={handlePointerDown}
          onDoubleClick={resetWidth}
          className="group/resize absolute right-0 top-0 bottom-0 w-[6px] translate-x-1/2 z-30 cursor-col-resize flex items-center justify-center"
        >
          <span
            className={`h-full w-[2px] rounded-full transition-colors ${
              isResizing
                ? 'bg-gray-400/80'
                : 'bg-transparent group-hover/resize:bg-gray-300/80'
            }`}
          />
        </div>
      )}
      {/* macOS 原生透明标题栏红绿灯安全拖拽区 */}
      {isMac && <div data-tauri-drag-region className="h-8 shrink-0 w-full" />}

      {/* 顶部精简品牌 + 折叠开关同行 */}
      <div
        data-tauri-drag-region
        className={`h-12 flex items-center ${
          isCollapsed ? 'justify-center px-2' : 'justify-between px-3.5'
        } shrink-0`}
      >
        {!isCollapsed && (
          <Link href="/" className="flex items-center gap-2.5 min-w-0 group">
            <AppIconMark
              iconId={appIcon}
              size={25}
              className="group-hover:scale-[1.04] transition-transform"
            />
            <span className="text-[14px] font-semibold tracking-[-0.02em] text-gray-900 truncate">
              Focusflow
            </span>
          </Link>
        )}
        <button
          onClick={toggleCollapse}
          className="flex h-7 w-7 items-center justify-center rounded-[9px] text-gray-400 hover:bg-[var(--surface-sidebar-hover)] hover:text-gray-900 active:scale-95 transition-all shrink-0"
          title={isCollapsed ? '展开侧边栏' : '收起侧边栏'}
          aria-label={isCollapsed ? '展开侧边栏' : '收起侧边栏'}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="w-[16px] h-[16px]" strokeWidth={1.9} />
          ) : (
            <PanelLeftClose className="w-[16px] h-[16px]" strokeWidth={1.9} />
          )}
        </button>
      </div>

      {/* 分组圆角胶囊导航 */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-5">
        {isSettings ? (
          <div className="space-y-1">
            {renderLink(backLink, false)}
            <div className="pt-3 mt-3 border-t border-gray-200/70 space-y-0.5">
              {!isCollapsed && (
                <div className="px-2.5 pb-1.5 text-[11px] font-medium text-gray-400">
                  设置分区
                </div>
              )}
              {SETTINGS_LINKS.map((link) => renderLink(link, true))}
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-0.5">
              {!isCollapsed && (
                <div className="px-2.5 pb-1.5 text-[11px] font-medium text-gray-400">
                  日常专注
                </div>
              )}
              {FOCUS_LINKS.map((link) => renderLink(link, false))}
            </div>

            <div className="space-y-0.5">
              {!isCollapsed && (
                <div className="px-2.5 pb-1.5 text-[11px] font-medium text-gray-400">
                  记录与复盘
                </div>
              )}
              {WORKSPACE_LINKS.map((link) => renderLink(link, false))}
            </div>
          </>
        )}
      </nav>

      {/* 底部：迷你番茄钟保活胶囊 + 外观 + 设置 */}
      <div className="px-2.5 pb-3 pt-2 shrink-0 space-y-1">
        {timerStatus !== 'idle' && (
          <div
            className={`mb-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
              isCollapsed ? 'p-1.5 flex flex-col items-center gap-1' : 'px-3 py-2.5'
            }`}
          >
            {isCollapsed ? (
              <Link
                href="/pomodoro"
                className="text-[10px] font-bold tabular-nums text-gray-900"
                title={`${getSessionLabel(currentType)} · ${formatTimerSeconds(remainingSeconds)}`}
              >
                {formatTimerSeconds(remainingSeconds)}
              </Link>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <Link href="/pomodoro" className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        timerStatus === 'running'
                          ? 'bg-emerald-500 animate-pulse'
                          : 'bg-amber-500'
                      }`}
                    />
                    <span className="truncate">{getSessionLabel(currentType)}</span>
                  </div>
                  <div className="text-[14px] font-bold tabular-nums text-gray-900 mt-0.5 leading-none">
                    {formatTimerSeconds(remainingSeconds)}
                  </div>
                </Link>
                <button
                  onClick={timerStatus === 'running' ? pause : startOrResume}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-700 hover:bg-gray-200 hover:text-gray-900 transition-colors"
                  title={timerStatus === 'running' ? '暂停番茄钟' : '继续番茄钟'}
                >
                  {timerStatus === 'running' ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        <ThemeToggle collapsed={isCollapsed} />

        <Link
          href="/settings"
          title={isCollapsed ? '设置' : undefined}
          className={`flex items-center ${
            isCollapsed ? 'justify-center px-0' : 'px-2.5'
          } py-[7px] rounded-[9px] text-[13px] transition-all ${
            isSettings
              ? 'bg-[var(--surface-sidebar-active)] text-gray-900 font-semibold'
              : 'text-gray-500 hover:bg-[var(--surface-sidebar-hover)] hover:text-gray-900 font-medium'
          }`}
        >
          <Settings
            className={`w-[16px] h-[16px] shrink-0 ${isSettings ? 'text-gray-900' : 'text-gray-400'}`}
            strokeWidth={isSettings ? 2.2 : 1.9}
          />
          {!isCollapsed && <span className="ml-2.5 truncate">设置</span>}
        </Link>
      </div>
    </aside>
  );
}
