'use client';

export const TASKS_CHANGED_EVENT = 'focusflow:tasks-changed';

export function notifyTasksChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TASKS_CHANGED_EVENT));
  }
}

export function isTauriDesktop() {
  if (typeof window === 'undefined') return false;
  return '__TAURI_INTERNALS__' in window || window.navigator.userAgent.includes('Tauri');
}

export function isMacDesktop() {
  if (typeof window === 'undefined') return false;
  return isTauriDesktop() && /Mac|Darwin/i.test(window.navigator.platform || window.navigator.userAgent);
}

/**
 * 无需外部音频文件的轻柔提示音（基于 Web Audio API）
 */
export function playChime(kind: 'reminder' | 'pomodoro' = 'reminder') {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = kind === 'pomodoro' ? [523.25, 659.25, 783.99] : [587.33, 880.0];
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.45);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // 忽略浏览器自动播放策略限制
  }
}

export const WIDGETS_CHANGED_EVENT = 'focusflow:widgets-changed';

export function notifyWidgetsChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WIDGETS_CHANGED_EVENT));
  }
}

/**
 * 发送系统原生通知（Tauri 桌面端走 plugin-notification，浏览器回退 Notification API）
 */
export async function sendDesktopNotification(title: string, body: string) {
  if (typeof window === 'undefined') return;

  if (isTauriDesktop()) {
    try {
      const notification = await import('@tauri-apps/plugin-notification');
      let granted = await notification.isPermissionGranted();
      if (!granted) {
        const permission = await notification.requestPermission();
        granted = permission === 'granted';
      }
      if (granted) {
        notification.sendNotification({ title, body });
        return;
      }
    } catch (err) {
      console.error('Tauri notification error:', err);
    }
  }

  if (typeof Notification !== 'undefined') {
    try {
      if (Notification.permission === 'granted') {
        new Notification(title, { body });
      } else if (Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          new Notification(title, { body });
        }
      }
    } catch {
      // ignore
    }
  }
}
