'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  createDefaultWidgetsConfig,
  normalizeWidgetsConfig,
  type WidgetsConfig,
} from '@/lib/widgets';
import { notifyWidgetsChanged, WIDGETS_CHANGED_EVENT } from '@/lib/notifications';

type DeepPartialWidgets = {
  pinnedOrder?: WidgetsConfig['pinnedOrder'];
  salary?: Partial<WidgetsConfig['salary']>;
  water?: Partial<WidgetsConfig['water']>;
  timeProgress?: Partial<WidgetsConfig['timeProgress']>;
  countdowns?: Partial<WidgetsConfig['countdowns']>;
};

export function useWidgetsConfig() {
  const [config, setConfig] = useState<WidgetsConfig>(() => createDefaultWidgetsConfig());
  const [loaded, setLoaded] = useState(false);

  const fetchConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/widgets', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setConfig(normalizeWidgetsConfig(data));
    } catch {
      // keep current state
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void fetchConfig();
    const onChanged = () => {
      void fetchConfig();
    };
    window.addEventListener(WIDGETS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(WIDGETS_CHANGED_EVENT, onChanged);
  }, [fetchConfig]);

  const updateConfig = useCallback(async (patch: DeepPartialWidgets) => {
    setConfig((prev) =>
      normalizeWidgetsConfig({
        ...prev,
        ...patch,
        salary: { ...prev.salary, ...(patch.salary ?? {}) },
        water: { ...prev.water, ...(patch.water ?? {}) },
        timeProgress: { ...prev.timeProgress, ...(patch.timeProgress ?? {}) },
        countdowns: { ...prev.countdowns, ...(patch.countdowns ?? {}) },
      })
    );

    try {
      const res = await fetch('/api/widgets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const saved = await res.json();
        setConfig(normalizeWidgetsConfig(saved));
        notifyWidgetsChanged();
      }
    } catch (err) {
      console.error('Failed to save widget config:', err);
    }
  }, []);

  return { config, loaded, updateConfig, refresh: fetchConfig };
}
