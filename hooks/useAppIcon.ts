'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  APP_ICON_CHANGED_EVENT,
  APP_ICON_STORAGE_KEY,
  applyDesktopAppIcon,
  DEFAULT_APP_ICON,
  normalizeAppIconId,
  notifyAppIconChanged,
  type AppIconId,
} from '@/lib/appIcons';

export function useAppIcon() {
  const [appIcon, setAppIconState] = useState<AppIconId>(DEFAULT_APP_ICON);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      try {
        const stored = localStorage.getItem(APP_ICON_STORAGE_KEY);
        if (stored) {
          setAppIconState(normalizeAppIconId(stored));
        }
      } catch {
        // ignore storage errors
      }
    });

    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<AppIconId>).detail;
      if (detail) {
        setAppIconState(normalizeAppIconId(detail));
      }
    };

    window.addEventListener(APP_ICON_CHANGED_EVENT, onChanged);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener(APP_ICON_CHANGED_EVENT, onChanged);
    };
  }, []);

  const selectAppIcon = useCallback(async (nextId: AppIconId) => {
    const normalized = normalizeAppIconId(nextId);
    setAppIconState(normalized);
    notifyAppIconChanged(normalized);
    await applyDesktopAppIcon(normalized);

    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appIcon: normalized }),
      });
    } catch (err) {
      console.error('Failed to persist app icon:', err);
    }
  }, []);

  return { appIcon, selectAppIcon };
}
