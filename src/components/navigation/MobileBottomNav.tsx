import { NavLink } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { cn } from '../../lib/utils';
import { getAuthorizedNavItems } from './navConfig';

export function MobileBottomNav({ onOpenMore }: { onOpenMore: () => void }) {
  const { activeMembership } = useAuth();
  const { primary } = getAuthorizedNavItems(activeMembership);
  const totalCols = primary.length + 1;

  return (
    <nav
      aria-label="Mobile bottom navigation"
      style={{ gridTemplateColumns: `repeat(${totalCols}, minmax(0, 1fr))` }}
      className="md:hidden fixed bottom-0 inset-x-0 z-40 grid bg-white border-t border-cream-300 shadow-[0_-2px_10px_rgba(0,0,0,0.05)] pb-12 safe-pb no-print"
    >
      {primary.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center min-h-[56px] px-1 py-1.5 text-[11px] font-medium transition-colors',
              isActive
                ? 'text-forest-800 bg-forest-50/70 font-semibold'
                : 'text-ink-600 hover:text-ink-900'
            )
          }
        >
          <span className="shrink-0">{item.icon}</span>
          <span className="mt-0.5 truncate max-w-full">{item.shortLabel}</span>
        </NavLink>
      ))}
      <button
        type="button"
        onClick={onOpenMore}
        aria-label="Open more navigation options"
        className="flex flex-col items-center justify-center min-h-[56px] px-1 py-1.5 text-[11px] font-medium text-ink-600 hover:text-ink-900 cursor-pointer"
      >
        <Menu className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="mt-0.5 truncate max-w-full">More</span>
      </button>
    </nav>
  );
}
