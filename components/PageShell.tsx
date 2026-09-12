import type { ReactNode } from 'react';

const WIDTH_CLASS = {
  narrow: 'max-w-3xl',
  medium: 'max-w-5xl',
  wide: 'max-w-6xl',
} as const;

export type PageShellProps = {
  title: string;
  description?: ReactNode;
  /** 标题右侧的操作区（按钮、关键指标等） */
  actions?: ReactNode;
  width?: keyof typeof WIDTH_CLASS;
  /** true: 内容撑满可用高度、由子组件内部滚动；false: 整页滚动 */
  fill?: boolean;
  children: ReactNode;
};

/**
 * 全站页面外壳：统一容器宽度、内边距、标题排版与滚动策略。
 * 除首页（我的待办，自带三栏布局）外，其余页面都应经由此组件渲染。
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
    <div className="flex flex-1 min-h-0 bg-white">
      <div
        className={`mx-auto flex w-full min-h-0 flex-col px-8 py-6 ${WIDTH_CLASS[width]} ${
          fill ? 'flex-1 overflow-hidden' : 'overflow-y-auto'
        }`}
      >
        <header className="mb-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-black tracking-wider text-gray-900 uppercase">{title}</h1>
            {description ? (
              <p className="mt-1 text-[12px] text-gray-400">{description}</p>
            ) : null}
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </header>

        {fill ? <div className="flex min-h-0 flex-1">{children}</div> : children}
      </div>
    </div>
  );
}
