'use client';

import {
  getAppIconMeta,
  getAppIconPublicSvgPath,
  type AppIconId,
} from '@/lib/appIcons';

type AppIconMarkProps = {
  iconId: AppIconId;
  size?: number;
  className?: string;
};

/**
 * 统一的苹果超椭圆桌面图标渲染组件（侧边栏 / 设置页画廊共用）
 */
export default function AppIconMark({
  iconId,
  size = 24,
  className = '',
}: AppIconMarkProps) {
  const meta = getAppIconMeta(iconId);
  const radius = Math.max(6, Math.round(size * 0.228));

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={getAppIconPublicSvgPath(iconId)}
      alt={`Focusflow ${meta.name} 图标`}
      width={size}
      height={size}
      draggable={false}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
      }}
      className={`shrink-0 select-none shadow-[0_2px_6px_rgba(15,23,42,0.14)] ${className}`}
    />
  );
}
