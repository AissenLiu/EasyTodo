import type { ReactNode } from 'react';

const WIDTH_CLASS = {
  narrow: 'max-w-3xl',
  medium: 'max-w-5xl',
  wide: 'max-w-6xl',
} as const;

export type PageShellProps = {
  title: string;
  description?: ReactNode;
  /** 顶栏右侧的操作区（按钮、关键指标等） */
  actions?: ReactNode;
  width?: keyof typeof WIDTH_CLASS;
  /** true: 内容撑满可用高度、由子组件内部滚动；false: 整页滚动 */
  fill?: boolean;
  children: ReactNode;
};

/**
 * 全站页面外壳（Antigravity / Codex 风格）：
 * 统一 48px 精简顶栏 Header + 圆角主画布内部滚动策略。
 */
export default function PageShell({
  title,
  description,
  actions,
  width = 'wide',
  fill = false,
  children,
}: PageShellProps) {
  return (
    <div className="flex flex-1 flex-col min-w-0 min-h-0 bg-[var(--surface-canvas)]">
      <header
        data-tauri-drag-region
        className="h-12 shrink-0 flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] px-6"
      >
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="text-[14.5px] font-semibold tracking-[-0.015em] text-gray-900 shrink-0">
            {title}
          </h1>
          {description ? (
            <p className="hidden sm:block truncate text-[12px] text-gray-400">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="shrink-0 flex items-center gap-2">{actions}</div> : null}
      </header>

      <div
        className={`flex-1 min-h-0 w-full ${
          fill ? 'flex flex-col overflow-hidden' : 'overflow-y-auto'
        }`}
      >
        <div
          className={`mx-auto flex w-full min-h-0 flex-col px-6 py-5 ${WIDTH_CLASS[width]} ${
            fill ? 'flex-1 overflow-hidden' : ''
          }`}
        >
          {fill ? <div className="flex min-h-0 flex-1">{children}</div> : children}
        </div>
      </div>
    </div>
  );
}
