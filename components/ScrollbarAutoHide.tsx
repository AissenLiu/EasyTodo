'use client';

import { useEffect } from 'react';

const HIDE_DELAY_MS = 850;
const SCROLLING_CLASS = 'is-scrolling';

/**
 * 全局监听任意可滚动容器的 scroll 事件（捕获阶段）：
 * 滑动时为该容器添加 is-scrolling 类以显示滚动条，停止滑动后自动隐藏。
 */
export default function ScrollbarAutoHide() {
  useEffect(() => {
    const timers = new Map<Element, number>();

    const handleScroll = (event: Event) => {
      const target =
        event.target === document ? document.documentElement : event.target;
      if (!(target instanceof Element)) return;

      if (!target.classList.contains(SCROLLING_CLASS)) {
        target.classList.add(SCROLLING_CLASS);
      }

      const existingTimer = timers.get(target);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }

      const nextTimer = window.setTimeout(() => {
        target.classList.remove(SCROLLING_CLASS);
        timers.delete(target);
      }, HIDE_DELAY_MS);

      timers.set(target, nextTimer);
    };

    document.addEventListener('scroll', handleScroll, {
      capture: true,
      passive: true,
    });

    return () => {
      document.removeEventListener('scroll', handleScroll, true);
      timers.forEach((timerId, el) => {
        window.clearTimeout(timerId);
        el.classList.remove(SCROLLING_CLASS);
      });
      timers.clear();
    };
  }, []);

  return null;
}
