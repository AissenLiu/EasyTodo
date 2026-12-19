'use client';

import { Check } from 'lucide-react';

type AppleCheckboxProps = {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel?: string;
  shape?: 'circle' | 'squircle';
  size?: 'sm' | 'md';
  tone?: 'ink' | 'muted';
  stopPropagation?: boolean;
};

/**
 * 统一的苹果风微弹跳勾选框，替代各页面散落的原生 input[type="checkbox"]。
 */
export default function AppleCheckbox({
  checked,
  onChange,
  ariaLabel,
  shape = 'squircle',
  size = 'md',
  tone = 'ink',
  stopPropagation = false,
}: AppleCheckboxProps) {
  const sizeCls = size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]';
  const radiusCls =
    shape === 'circle'
      ? 'rounded-full'
      : size === 'sm'
        ? 'rounded-[4.5px]'
        : 'rounded-[6px]';
  const checkedCls =
    tone === 'muted'
      ? 'bg-gray-400 border-gray-400 text-[#ffffff]'
      : 'bg-gray-900 border-gray-900 text-white';

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={(e) => {
        if (stopPropagation) e.stopPropagation();
        onChange(!checked);
      }}
      className={`inline-flex shrink-0 items-center justify-center border active:scale-90 transition-all ${sizeCls} ${radiusCls} ${
        checked
          ? `${checkedCls} animate-apple-check`
          : 'border-[var(--border-control)] bg-[var(--surface-elevated)] hover:border-gray-400'
      }`}
    >
      {checked && <Check className={size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'} strokeWidth={3} />}
    </button>
  );
}
