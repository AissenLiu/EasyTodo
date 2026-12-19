import type { Metadata } from 'next';
import './globals.css';
import Sidebar from '@/components/Sidebar';
import ClipboardWatcher from '@/components/ClipboardWatcher';
import ReminderCenter from '@/components/ReminderCenter';
import AppIconSync from '@/components/AppIconSync';
import ScrollbarAutoHide from '@/components/ScrollbarAutoHide';
import { PomodoroProvider } from '@/components/PomodoroProvider';

const themeInitScript = `
  (function () {
    try {
      var stored = localStorage.getItem('focusflow-theme');
      var system = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      var theme = stored === 'dark' || stored === 'light' ? stored : system;
      document.documentElement.dataset.theme = theme;
      document.documentElement.style.colorScheme = theme;
    } catch (error) {
      document.documentElement.dataset.theme = 'light';
      document.documentElement.style.colorScheme = 'light';
    }
  })();
`;

export const metadata: Metadata = {
  title: '极简待办 (Focusflow)',
  description: '面向桌面端常驻的个人效率工作台，集待办、番茄钟、小组件、备忘录、剪切板与统计看板于一体。',
  icons: {
    icon: '/icons/app-icon-graphite.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className="theme-shell font-sans flex h-screen overflow-hidden antialiased bg-[var(--surface-shell)]"
        suppressHydrationWarning
      >
        <PomodoroProvider>
          <AppIconSync />
          <ScrollbarAutoHide />
          <ClipboardWatcher />
          <ReminderCenter />
          <Sidebar />
          <main className="flex-1 flex min-w-0 min-h-0 p-2 pl-0 overflow-hidden">
            <div className="flex-1 flex min-w-0 min-h-0 overflow-hidden rounded-2xl bg-[var(--surface-canvas)] border border-[var(--border-canvas)] shadow-[var(--shadow-canvas)]">
              {children}
            </div>
          </main>
        </PomodoroProvider>
      </body>
    </html>
  );
}
