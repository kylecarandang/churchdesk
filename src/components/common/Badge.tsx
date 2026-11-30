import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export type BadgeTone = 'forest' | 'gold' | 'neutral' | 'success' | 'warning' | 'danger';

const toneClasses: Record<BadgeTone, string> = {
  forest: 'bg-forest-50 text-forest-800 border-forest-200',
  gold: 'bg-gold-50 text-gold-700 border-gold-200',
  neutral: 'bg-cream-100 text-ink-700 border-cream-300',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-800 border-red-200',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        toneClasses[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
