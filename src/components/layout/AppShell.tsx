import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Church as ChurchIcon, Settings as SettingsIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { OfflineBanner } from '../common/OfflineBanner';
import { MobileBottomNav } from '../navigation/MobileBottomNav';
import { MoreDrawer } from '../navigation/MoreDrawer';
import { NotificationBell } from '../navigation/NotificationBell';
import { Sidebar } from '../navigation/Sidebar';

export function AppShell({ children }: { children: ReactNode }) {
  const { activeChurch, memberships, selectChurch } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileSwitcherOpen, setMobileSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth >= 768 && window.innerWidth < 1024;
  });

  useEffect(() => {
    if (!mobileSwitcherOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setMobileSwitcherOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSwitcherOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileSwitcherOpen]);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 768 && window.innerWidth < 1024) {
        setCollapsed(true);
      } else if (window.innerWidth >= 1024) {
        setCollapsed(false);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div className="min-h-dvh flex flex-col bg-cream-100 text-ink-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-forest-700 focus:px-4 focus:py-2 focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <OfflineBanner />

      <div className="flex flex-1 min-w-0">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
        />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Mobile top header */}
          <header className="md:hidden sticky top-0 z-30 bg-white border-b border-cream-300 px-4 py-2.5 flex items-center justify-between gap-2 no-print">
            <div ref={switcherRef} className="relative flex items-center gap-2 min-w-0 flex-1">
              <Link to="/" className="shrink-0" aria-label="ChurchDesk Home">
                <div className="h-9 w-9 rounded-xl bg-forest-700 text-white flex items-center justify-center">
                  <ChurchIcon className="h-4 w-4 text-gold-200" aria-hidden="true" />
                </div>
              </Link>

              {memberships.length > 1 ? (
                <button
                  type="button"
                  onClick={() => setMobileSwitcherOpen((prev) => !prev)}
                  aria-expanded={mobileSwitcherOpen}
                  aria-label="Switch active church"
                  className="min-h-[44px] min-w-0 flex-1 text-left rounded-xl px-2 py-1 hover:bg-cream-100 flex items-center justify-between gap-1.5 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-forest-800 leading-tight truncate">
                      ChurchDesk
                    </p>
                    <p className="text-xs text-ink-700 font-medium truncate">
                      {activeChurch?.name ?? 'Select Church'}
                    </p>
                  </div>
                  <ChevronDown className="h-4 w-4 text-ink-600 shrink-0" aria-hidden="true" />
                </button>
              ) : (
                <Link to="/" className="min-w-0 flex-1 py-1">
                  <p className="text-sm font-bold text-forest-800 leading-tight truncate">
                    ChurchDesk
                  </p>
                  <p className="text-xs text-ink-600 truncate">
                    {activeChurch?.name ?? 'Church Portal'}
                  </p>
                </Link>
              )}

              {mobileSwitcherOpen && memberships.length > 1 ? (
                <div
                  role="menu"
                  aria-label="Switch church workspace"
                  className="absolute left-0 top-12 w-72 max-w-[85vw] z-50 rounded-2xl border border-cream-300 bg-white shadow-xl p-1.5 space-y-1"
                >
                  <p className="px-3 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                    Switch Active Church
                  </p>
                  {memberships.map((m) => {
                    const active = m.church_id === activeChurch?.id;
                    return (
                      <button
                        key={m.church_id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          selectChurch(m.church_id);
                          setMobileSwitcherOpen(false);
                        }}
                        className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-sm flex items-center justify-between gap-2 cursor-pointer ${
                          active
                            ? 'bg-forest-50 text-forest-900 font-semibold'
                            : 'text-ink-800 hover:bg-cream-100'
                        }`}
                      >
                        <span className="truncate">{m.church?.name}</span>
                        {active ? (
                          <Check className="h-4 w-4 text-forest-700 shrink-0" aria-hidden="true" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
            <div className="flex items-center gap-1 -mr-2">
              <NotificationBell />
              <Link
                to="/settings"
                aria-label="Settings"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-700 hover:bg-cream-200"
              >
                <SettingsIcon className="h-5 w-5" aria-hidden="true" />
              </Link>
            </div>
          </header>

          {/* Desktop/Tablet utility bar */}
          <div className="hidden md:flex items-center justify-between gap-4 px-6 lg:px-8 py-2.5 bg-white/80 border-b border-cream-300 sticky top-0 z-20 backdrop-blur-xs no-print">
            <p className="text-xs font-medium text-ink-600 truncate">
              {activeChurch?.name ?? 'Church Portal'}
            </p>
            <div className="flex items-center gap-2">
              <NotificationBell />
            </div>
          </div>

          <main
            id="main-content"
            className="flex-1 min-w-0 px-4 py-5 sm:px-6 lg:px-8 pb-24 md:pb-8 max-w-7xl w-full mx-auto"
          >
            {children}
          </main>
        </div>
      </div>

      <MobileBottomNav onOpenMore={() => setMoreOpen(true)} />
      <MoreDrawer open={moreOpen} onClose={() => setMoreOpen(false)} />
    </div>
  );
}
