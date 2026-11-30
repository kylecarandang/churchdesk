import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className }: CardProps) {
  return (
    <section
      className={cn(
        'bg-white border border-cream-300 rounded-2xl shadow-xs p-4 sm:p-5 print-card',
        className
      )}
    >
      {children}
    </section>
  );
}

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, action, className }: CardHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-4',
        className
      )}
    >
      <div className="min-w-0">
        <h2 className="text-base sm:text-lg font-semibold text-ink-900 leading-snug">{title}</h2>
        {subtitle ? <p className="text-sm text-ink-600 mt-0.5">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
