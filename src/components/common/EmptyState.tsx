import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 border border-dashed border-cream-300 rounded-2xl bg-cream-50">
      <div className="h-12 w-12 rounded-2xl bg-forest-50 text-forest-700 flex items-center justify-center mb-3">
        {icon ?? <Inbox className="h-6 w-6" aria-hidden="true" />}
      </div>
      <h3 className="text-base font-semibold text-ink-900">{title}</h3>
      <p className="text-sm text-ink-600 mt-1 max-w-md">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
