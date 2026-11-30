import type { TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

interface TextAreaInputProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export function TextAreaInput({ hasError = false, className, rows = 3, ...props }: TextAreaInputProps) {
  return (
    <textarea
      rows={rows}
      className={cn(
        'w-full min-h-[88px] rounded-xl border bg-white px-3.5 py-2.5 text-base sm:text-sm text-ink-900 placeholder:text-ink-500/70 transition-colors resize-y',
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
