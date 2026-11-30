import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { LogOut, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS } from '../../lib/permissions';
import { cn } from '../../lib/utils';
import { getAuthorizedNavItems } from './navConfig';

export function MoreDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { activeMembership, activeChurch, memberships, selectChurch, profile, signOut } = useAuth();
  const { secondary } = getAuthorizedNavItems(activeMembership);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="md:hidden fixed inset-0 z-50 bg-black/45 flex items-end no-print"
      role="dialog"
      aria-modal="true"
      aria-label="More options"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full bg-white rounded-t-2xl border-t border-cream-300 shadow-2xl max-h-[85dvh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-cream-300">
          <div className="min-w-0">
            <p className="text-base font-semibold text-ink-900 truncate">
              {profile?.full_name || profile?.email}
            </p>
            <p className="text-xs text-ink-600 truncate">
              {activeChurch?.name} · {activeMembership ? ROLE_LABELS[activeMembership.role] : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-ink-600 hover:bg-cream-200 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 safe-pb">
          {memberships.length > 1 ? (
            <div>
              <label htmlFor="mobile-church-switch" className="block text-xs font-semibold text-ink-600 mb-1.5">
                Switch Church
              </label>
              <select
                id="mobile-church-switch"
                value={activeChurch?.id ?? ''}
                onChange={(e) => {
                  selectChurch(e.target.value);
                  onClose();
                }}
                className="w-full min-h-[44px] rounded-xl border border-cream-300 bg-cream-50 px-3 text-sm font-medium text-ink-900"
              >
                {memberships.map((m) => (
                  <option key={m.church_id} value={m.church_id}>
                    {m.church?.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <nav aria-label="Secondary mobile navigation" className="space-y-1.5">
            {secondary.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 min-h-[48px] px-4 rounded-xl text-base font-medium transition-colors',
                    isActive
                      ? 'bg-forest-700 text-white'
                      : 'bg-cream-50 text-ink-800 border border-cream-300 hover:bg-cream-200'
                  )
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => {
              onClose();
              void signOut();
            }}
            className="w-full flex items-center justify-center gap-2 min-h-[48px] rounded-xl border border-red-200 bg-red-50 text-red-800 font-medium hover:bg-red-100 cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
