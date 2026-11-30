import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Church as ChurchIcon, LogOut } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS } from '../../lib/permissions';
import { cn } from '../../lib/utils';
import { FinanceLockIcon, getAuthorizedNavItems } from './navConfig';

export function Sidebar({
  collapsed,
  onToggleCollapse,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const { activeMembership, activeChurch, memberships, selectChurch, profile, signOut } = useAuth();
  const { all } = getAuthorizedNavItems(activeMembership);

  return (
    <aside
      aria-label="Primary sidebar navigation"
      className={cn(
        'hidden md:flex md:flex-col shrink-0 bg-white border-r border-cream-300 sticky top-0 h-dvh transition-[width] duration-200 no-print',
        collapsed ? 'w-[76px]' : 'w-64'
      )}
    >
      {/* Brand header */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-4 border-b border-cream-300">
        <div className={cn('flex items-center gap-2.5 min-w-0', collapsed && 'justify-center w-full')}>
          <div className="h-10 w-10 rounded-xl bg-forest-700 text-white flex items-center justify-center shrink-0">
            <ChurchIcon className="h-5 w-5 text-gold-200" aria-hidden="true" />
          </div>
          {!collapsed ? (
            <div className="min-w-0">
              <p className="font-bold text-base text-forest-800 leading-tight truncate">ChurchDesk</p>
              <p className="text-xs text-ink-500 truncate">{activeChurch?.name ?? 'Church Portal'}</p>
            </div>
          ) : null}
        </div>
        {!collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-ink-600 hover:bg-cream-200 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {collapsed ? (
        <div className="px-3 pt-3 flex justify-center">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-ink-600 hover:bg-cream-200 border border-cream-300 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Multi-church switcher if user belongs to multiple churches */}
      {!collapsed && memberships.length > 1 ? (
        <div className="px-3 pt-3">
          <label htmlFor="sidebar-church-switch" className="block text-[11px] font-semibold uppercase tracking-wide text-ink-500 mb-1">
            Active Church
          </label>
          <select
            id="sidebar-church-switch"
            value={activeChurch?.id ?? ''}
            onChange={(e) => selectChurch(e.target.value)}
            className="w-full min-h-[40px] rounded-xl border border-cream-300 bg-cream-50 px-2.5 text-xs font-medium text-ink-900"
          >
            {memberships.map((m) => (
              <option key={m.church_id} value={m.church_id}>
                {m.church?.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {/* Navigation items */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {all.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 min-h-[44px] rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                collapsed && 'justify-center px-0',
                isActive
                  ? 'bg-forest-700 text-white shadow-xs'
                  : 'text-ink-700 hover:bg-cream-200 hover:text-ink-900'
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className="shrink-0">{item.icon}</span>
                {!collapsed ? (
                  <span className="flex-1 truncate">{item.label}</span>
                ) : null}
                {!collapsed && item.protectedFinance && !isActive ? <FinanceLockIcon /> : null}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Account footer */}
      <div className="border-t border-cream-300 p-3 pb-14 bg-cream-50">
        {!collapsed ? (
          <div className="mb-2 px-1">
            <p className="text-xs font-semibold text-ink-900 truncate">
              {profile?.full_name || profile?.email}
            </p>
            <p className="text-[11px] text-ink-500 truncate">
              {activeMembership ? ROLE_LABELS[activeMembership.role] : ''}
            </p>
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => void signOut()}
          title={collapsed ? 'Sign Out' : undefined}
          aria-label="Sign Out"
          className={cn(
            'w-full flex items-center gap-2.5 min-h-[44px] rounded-xl px-3 text-sm font-medium text-ink-700 hover:bg-red-50 hover:text-red-800 transition-colors cursor-pointer',
            collapsed && 'justify-center px-0'
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed ? <span>Sign Out</span> : null}
        </button>
      </div>
    </aside>
  );
}
