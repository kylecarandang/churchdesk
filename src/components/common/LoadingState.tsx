import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading records...' }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center py-10 px-4 text-center"
    >
      <Loader2 className="h-7 w-7 text-forest-700 animate-spin mb-2" aria-hidden="true" />
      <p className="text-sm font-medium text-ink-700">{message}</p>
    </div>
  );
}
