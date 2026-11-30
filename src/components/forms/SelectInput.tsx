import type { SelectHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

interface SelectInputProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export function SelectInput({ hasError = false, className, children, ...props }: SelectInputProps) {
  return (
    <select
      className={cn(
        'w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2.5 text-base sm:text-sm text-ink-900 transition-colors',
        hasError
          ? 'border-red-500 focus:border-red-600'
          : 'border-cream-300 focus:border-forest-700',
        'disabled:bg-cream-100 disabled:text-ink-500',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}
