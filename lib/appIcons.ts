export type AppIconId =
  | 'graphite'
  | 'porcelain'
  | 'cobalt'
  | 'aurora'
  | 'sunset'
  | 'midnight';

export type AppIconMeta = {
  id: AppIconId;
  name: string;
  tagline: string;
  bgStops: [string, string, string];
  rimColor: string;
  cardFill: string;
  cardOpacity: number;
  lineColor: string;
  accentColor: string;
  checkStroke: string;
  isLightSurface?: boolean;
};

export const DEFAULT_APP_ICON: AppIconId = 'graphite';
export const APP_ICON_STORAGE_KEY = 'focusflow-app-icon';
export const APP_ICON_CHANGED_EVENT = 'focusflow:app-icon-changed';

export const APP_ICONS: AppIconMeta[] = [
  {
    id: 'graphite',
    name: '石墨极简',
    tagline: '深邃金属石墨，Pro 级克制质感',
    bgStops: ['#2c2f36', '#1b1d22', '#111216'],
    rimColor: 'rgba(255,255,255,0.16)',
    cardFill: '#ffffff',
    cardOpacity: 0.1,
    lineColor: 'rgba(255,255,255,0.34)',
    accentColor: '#34d399',
    checkStroke: '#ffffff',
  },
  {
    id: 'porcelain',
    name: '瓷白纯净',
    tagline: '温润玉白表面，浅色 Dock 绝配',
    bgStops: ['#ffffff', '#f4f5f8', '#e6e8ee'],
    rimColor: 'rgba(15,23,42,0.09)',
    cardFill: '#0f172a',
    cardOpacity: 0.055,
    lineColor: 'rgba(15,23,42,0.22)',
    accentColor: '#18181b',
    checkStroke: '#ffffff',
    isLightSurface: true,
  },
  {
    id: 'cobalt',
    name: '苹果蓝',
    tagline: '经典 macOS 活力蓝，原生融合',
    bgStops: ['#4aa3ff', '#0a84ff', '#0055d4'],
    rimColor: 'rgba(255,255,255,0.28)',
    cardFill: '#ffffff',
    cardOpacity: 0.16,
    lineColor: 'rgba(255,255,255,0.48)',
    accentColor: '#ffffff',
    checkStroke: '#0066eb',
  },
  {
    id: 'aurora',
    name: '极光翡翠',
    tagline: '沉静专注绿意，缓解视觉疲劳',
    bgStops: ['#34d399', '#10b981', '#047857'],
    rimColor: 'rgba(255,255,255,0.25)',
    cardFill: '#ffffff',
    cardOpacity: 0.16,
    lineColor: 'rgba(255,255,255,0.48)',
    accentColor: '#ffffff',
    checkStroke: '#059669',
  },
  {
    id: 'sunset',
    name: '琥珀暖阳',
    tagline: '温暖活力橙红，番茄专注气息',
    bgStops: ['#ffaa4c', '#ff6b4a', '#e03e3e'],
    rimColor: 'rgba(255,255,255,0.26)',
    cardFill: '#ffffff',
    cardOpacity: 0.16,
    lineColor: 'rgba(255,255,255,0.48)',
    accentColor: '#ffffff',
    checkStroke: '#ea580c',
  },
  {
    id: 'midnight',
    name: '午夜紫韵',
    tagline: '深邃星夜靛紫，夜间沉浸灵感',
    bgStops: ['#818cf8', '#4f46e5', '#27206b'],
    rimColor: 'rgba(255,255,255,0.24)',
    cardFill: '#ffffff',
    cardOpacity: 0.14,
    lineColor: 'rgba(255,255,255,0.44)',
    accentColor: '#ffffff',
    checkStroke: '#4338ca',
  },
];

export function normalizeAppIconId(value: unknown): AppIconId {
  if (typeof value === 'string' && APP_ICONS.some((item) => item.id === value)) {
    return value as AppIconId;
  }
  return DEFAULT_APP_ICON;
}

export function getAppIconMeta(id: AppIconId): AppIconMeta {
  return APP_ICONS.find((item) => item.id === id) ?? APP_ICONS[0];
}

/**
 * 生成 1024x1024 精雕 macOS 超椭圆风格 SVG 字符串（用于 favicon、静态资产与高分 PNG 栅格化）
 */
export function buildAppIconSvg(id: AppIconId, paddingMode: 'macos-dock' | 'full' = 'full'): string {
  const meta = getAppIconMeta(id);
  const [c0, c1, c2] = meta.bgStops;
  const inset = paddingMode === 'macos-dock' ? 92 : 0;
  const boxSize = 1024 - inset * 2;
  const radius = Math.round(boxSize * 0.228);
  const scale = boxSize / 1024;
  const uid = `ff-${id}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" fill="none">
  <defs>
    <linearGradient id="${uid}-bg" x1="512" y1="${inset}" x2="512" y2="${inset + boxSize}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${c0}" />
      <stop offset="52%" stop-color="${c1}" />
      <stop offset="100%" stop-color="${c2}" />
    </linearGradient>
    <radialGradient id="${uid}-sheen" cx="50%" cy="12%" r="72%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="${meta.isLightSurface ? '0.6' : '0.24'}" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
    </radialGradient>
    <filter id="${uid}-shadow" x="-15%" y="-15%" width="130%" height="135%">
      <feDropShadow dx="0" dy="18" stdDeviation="20" flood-color="#000000" flood-opacity="${meta.isLightSurface ? '0.12' : '0.26'}" />
    </filter>
  </defs>

  <g ${paddingMode === 'macos-dock' ? `filter="url(#${uid}-shadow)"` : ''}>
    <rect x="${inset}" y="${inset}" width="${boxSize}" height="${boxSize}" rx="${radius}" fill="url(#${uid}-bg)" />
    <rect x="${inset}" y="${inset}" width="${boxSize}" height="${boxSize}" rx="${radius}" fill="url(#${uid}-sheen)" />
    <rect x="${inset + 4}" y="${inset + 4}" width="${boxSize - 8}" height="${boxSize - 8}" rx="${radius - 4}" stroke="${meta.rimColor}" stroke-width="8" />
  </g>

  <g transform="translate(${inset}, ${inset}) scale(${scale})">
    <!-- 柔和悬浮任务清单卡片底座 -->
    <rect x="196" y="206" width="632" height="612" rx="132" fill="${meta.cardFill}" fill-opacity="${meta.cardOpacity}" />
    <rect x="200" y="210" width="624" height="604" rx="128" stroke="${meta.rimColor}" stroke-width="6" />

    <!-- 上方核心完成圆徽 + 精雕对勾 -->
    <circle cx="364" cy="402" r="98" fill="${meta.accentColor}" />
    <path d="M320 404 L352 436 L414 370" stroke="${meta.checkStroke}" stroke-width="34" stroke-linecap="round" stroke-linejoin="round" />

    <!-- 右侧极简清单线条（代表焦点任务流） -->
    <rect x="506" y="366" width="244" height="32" rx="16" fill="${meta.lineColor}" />
    <rect x="506" y="422" width="166" height="24" rx="12" fill="${meta.lineColor}" fill-opacity="0.72" />

    <!-- 下方两条次级待办行 -->
    <circle cx="326" cy="586" r="24" stroke="${meta.lineColor}" stroke-width="14" />
    <rect x="386" y="572" width="356" height="28" rx="14" fill="${meta.lineColor}" fill-opacity="0.82" />

    <circle cx="326" cy="696" r="24" stroke="${meta.lineColor}" stroke-width="14" stroke-opacity="0.72" />
    <rect x="386" y="682" width="268" height="28" rx="14" fill="${meta.lineColor}" fill-opacity="0.55" />
  </g>
</svg>`;
}

export function getAppIconPublicSvgPath(id: AppIconId): string {
  return `/icons/app-icon-${id}.svg`;
}

export function notifyAppIconChanged(id: AppIconId) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(APP_ICON_CHANGED_EVENT, { detail: id }));
}

export function updateBrowserFavicon(id: AppIconId) {
  if (typeof document === 'undefined') return;
  const href = getAppIconPublicSvgPath(id);
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.type = 'image/svg+xml';
  link.href = `${href}?v=${id}`;
}

export async function applyDesktopAppIcon(id: AppIconId) {
  if (typeof window === 'undefined') return;
  updateBrowserFavicon(id);
  try {
    localStorage.setItem(APP_ICON_STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }

  const isTauri =
    '__TAURI_INTERNALS__' in window || window.navigator.userAgent.includes('Tauri');
  if (isTauri) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('set_app_icon', { iconId: id });
    } catch (err) {
      console.error('Failed to update Tauri desktop icon:', err);
    }
  }
}
