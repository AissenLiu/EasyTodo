'use client';

import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * 统一的 macOS 风格应用内确认弹窗，替代割裂的浏览器原生 window.confirm。
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = '确认',
  cancelLabel = '取消',
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/28 backdrop-blur-sm p-4 animate-apple-backdrop"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        className="apple-sheet w-full max-w-[340px] p-5 animate-apple-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          {destructive && (
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500">
              <AlertTriangle className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-[14.5px] font-semibold tracking-tight text-gray-900">
              {title}
            </h2>
            {description && (
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-gray-500">
                {description}
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="apple-btn-secondary px-3.5 py-1.5 text-[12.5px]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={
              destructive
                ? 'inline-flex items-center justify-center rounded-[11px] bg-red-600 px-3.5 py-1.5 text-[12.5px] font-medium text-[#ffffff] hover:bg-red-700 active:scale-[0.98] disabled:opacity-50 transition-all'
                : 'apple-btn-primary px-3.5 py-1.5 text-[12.5px]'
            }
          >
            {busy ? '处理中...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
