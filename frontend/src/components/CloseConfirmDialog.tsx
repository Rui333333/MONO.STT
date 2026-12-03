import * as React from 'react';
import { Check, X } from 'lucide-react';

export type CloseChoice = 'tray' | 'quit';

interface CloseConfirmDialogProps {
  open: boolean;
  hasActiveJobs: boolean;
  onCancel: () => void;
  onConfirm: (action: CloseChoice, remember: boolean) => void;
}

export function CloseConfirmDialog({
  open,
  hasActiveJobs,
  onCancel,
  onConfirm,
}: CloseConfirmDialogProps) {
  const [choice, setChoice] = React.useState<CloseChoice>('tray');
  const [remember, setRemember] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setChoice('tray');
    setRemember(false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const isTray = choice === 'tray';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/45 backdrop-blur-[3px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="关闭主窗口"
        className="w-full max-w-[356px] rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#141416] shadow-2xl overflow-hidden select-none"
      >
        <div className="px-5 pt-4 pb-3 flex items-center justify-between">
          <h2 className="text-[14px] font-semibold tracking-tight text-neutral-950 dark:text-[var(--dark-text-strong)]">
            关闭主窗口
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="取消"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-[var(--dark-text-strong)] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        </div>

        <div className="px-5 pb-4 space-y-3.5">
          {hasActiveJobs && (
            <p className="text-[12px] leading-relaxed text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/60 rounded-lg px-3 py-2">
              当前有转录任务正在运行，直接退出将中止未完成的任务。
            </p>
          )}

          <div
            role="radiogroup"
            aria-label="关闭行为"
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-[12.5px]"
          >
            <button
              type="button"
              role="radio"
              aria-checked={isTray}
              onClick={() => setChoice('tray')}
              className={`py-2 rounded-lg transition-all cursor-pointer ${
                isTray
                  ? 'bg-white dark:bg-[#23252a] text-neutral-950 dark:text-[var(--dark-text-strong)] font-medium shadow-xs'
                  : 'text-neutral-500 dark:text-[var(--dark-text-secondary)] hover:text-neutral-900 dark:hover:text-[var(--dark-text-strong)]'
              }`}
            >
              最小化到托盘
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={!isTray}
              onClick={() => setChoice('quit')}
              className={`py-2 rounded-lg transition-all cursor-pointer ${
                !isTray
                  ? 'bg-white dark:bg-[#23252a] text-neutral-950 dark:text-[var(--dark-text-strong)] font-medium shadow-xs'
                  : 'text-neutral-500 dark:text-[var(--dark-text-secondary)] hover:text-neutral-900 dark:hover:text-[var(--dark-text-strong)]'
              }`}
            >
              直接退出应用
            </button>
          </div>

          <button
            type="button"
            role="checkbox"
            aria-checked={remember}
            onClick={() => setRemember((prev) => !prev)}
            className="inline-flex items-center gap-2 text-[12px] text-neutral-500 dark:text-[var(--dark-text-secondary)] hover:text-neutral-900 dark:hover:text-[var(--dark-text-strong)] transition-colors cursor-pointer"
          >
            <span
              className={`w-4 h-4 rounded-[5px] border flex items-center justify-center transition-colors ${
                remember
                  ? 'border-neutral-950 bg-neutral-950 text-white dark:border-[var(--dark-control)] dark:bg-[var(--dark-control)] dark:text-[#111317]'
                  : 'border-neutral-300 dark:border-neutral-700 bg-transparent'
              }`}
            >
              {remember && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
            </span>
            <span>下次不再询问（可在设置中修改）</span>
          </button>
        </div>

        <div className="px-5 py-3 border-t border-neutral-200 dark:border-neutral-800/80 flex items-center justify-end gap-2 text-[12.5px]">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg text-neutral-500 dark:text-[var(--dark-text-secondary)] hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-[var(--dark-text-strong)] transition-colors cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => onConfirm(choice, remember)}
            className="px-4 py-1.5 rounded-lg font-medium bg-neutral-950 text-white dark:bg-[var(--dark-control)] dark:text-[#111317] hover:opacity-90 transition-opacity cursor-pointer"
          >
            {isTray ? '最小化' : '退出应用'}
          </button>
        </div>
      </div>
    </div>
  );
}
