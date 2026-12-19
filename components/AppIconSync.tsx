'use client';

import { useEffect } from 'react';
import {
  APP_ICON_STORAGE_KEY,
  applyDesktopAppIcon,
  normalizeAppIconId,
  notifyAppIconChanged,
} from '@/lib/appIcons';

/**
 * 应用启动时同步已保存的桌面图标到浏览器 Favicon 与 Tauri 窗口/托盘/Dock。
 */
export default function AppIconSync() {
  useEffect(() => {
    let active = true;

    try {
      const local = localStorage.getItem(APP_ICON_STORAGE_KEY);
      if (local) {
        const iconId = normalizeAppIconId(local);
        void applyDesktopAppIcon(iconId);
      }
    } catch {
      // ignore storage errors
    }

    fetch('/api/settings', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.appIcon) return;
        const iconId = normalizeAppIconId(data.appIcon);
        notifyAppIconChanged(iconId);
        void applyDesktopAppIcon(iconId);
      })
      .catch(() => {
        // ignore network hiccups on boot
      });

    return () => {
      active = false;
    };
  }, []);

  return null;
}
