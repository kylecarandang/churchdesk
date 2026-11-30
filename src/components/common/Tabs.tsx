import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export interface TabOption<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
}

export function Tabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel = 'Section tabs',
}: {
  tabs: TabOption<T>[];
  activeTab: T;
  onChange: (tab: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap gap-2 border-b border-cream-300 pb-3 no-print"
    >
      {tabs.map((tab) => {
        const selected = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer',
              selected
                ? 'bg-forest-700 text-white shadow-xs'
                : 'bg-white text-ink-700 border border-cream-300 hover:bg-cream-200'
            )}
          >
            {tab.icon ? <span aria-hidden="true">{tab.icon}</span> : null}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
