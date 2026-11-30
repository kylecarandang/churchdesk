import type { InputHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export function TextInput({ hasError = false, className, ...props }: TextInputProps) {
  return (
    <input
      className={cn(
        'w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2.5 text-base sm:text-sm text-ink-900 placeholder:text-ink-500/70 transition-colors',
        hasError
          ? 'border-red-500 focus:border-red-600'
          : 'border-cream-300 focus:border-forest-700',
        'disabled:bg-cream-100 disabled:text-ink-500',
        className
      )}
      {...props}
    />
  );
}
