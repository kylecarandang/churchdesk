import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { useToast, type ToastType } from '../../hooks/useToast';
import { cn } from '../../lib/utils';

const styleByType: Record<ToastType, string> = {
  success: 'bg-forest-800 text-white border-forest-900',
  error: 'bg-red-800 text-white border-red-900',
  info: 'bg-ink-800 text-white border-ink-900',
};

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed bottom-20 md:bottom-5 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none no-print"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            'pointer-events-auto rounded-2xl border shadow-lg px-4 py-3 flex items-start gap-3',
            styleByType[toast.type]
          )}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5 text-gold-300" aria-hidden="true" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-200" aria-hidden="true" />
          ) : (
            <Info className="h-5 w-5 shrink-0 mt-0.5 text-cream-200" aria-hidden="true" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold">{toast.title}</p>
            {toast.message ? (
              <p className="text-xs opacity-90 mt-0.5 leading-relaxed">{toast.message}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="min-h-[36px] min-w-[36px] -mr-1 -mt-1 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
