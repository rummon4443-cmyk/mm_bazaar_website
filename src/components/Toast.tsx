import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types/store';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100%-2.5rem)] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error'
              ? AlertCircle
              : Info;
        const accentClass =
          toast.tone === 'success'
            ? 'text-[#087F5B] dark:text-[#42C997]'
            : toast.tone === 'error'
              ? 'text-[#D64545] dark:text-[#FF8585]'
              : 'text-[#B87B14] dark:text-[#F4BD59]';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl border border-[#E2E8E4] dark:border-[#234136] bg-white/95 dark:bg-[#0F211B]/95 backdrop-blur-md px-4 py-3 shadow-lg text-sm text-[#142B22] dark:text-[#F0F8F3]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon className={`w-4 h-4 shrink-0 ${accentClass}`} />
              <span className="truncate">{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="p-1 rounded-md text-[#6D8076] hover:text-[#142B22] dark:text-[#98B2A5] dark:hover:text-white transition-colors shrink-0"
              aria-label="বার্তা বন্ধ করুন"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
