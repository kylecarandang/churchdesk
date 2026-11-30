import { useEffect, useState, type ReactNode } from 'react';
import { Church as ChurchIcon, Settings as SettingsIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { OfflineBanner } from '../common/OfflineBanner';
import { MobileBottomNav } from '../navigation/MobileBottomNav';
import { MoreDrawer } from '../navigation/MoreDrawer';
import { NotificationBell } from '../navigation/NotificationBell';
import { Sidebar } from '../navigation/Sidebar';

export function AppShell({ children }: { children: ReactNode }) {
  const { activeChurch } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth >= 768 && window.innerWidth < 1024;
  });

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
          <header className="md:hidden sticky top-0 z-30 bg-white border-b border-cream-300 px-4 py-3 flex items-center justify-between gap-2 no-print">
            <Link to="/" className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-forest-700 text-white flex items-center justify-center shrink-0">
                <ChurchIcon className="h-4 w-4 text-gold-200" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-forest-800 leading-tight truncate">ChurchDesk</p>
                <p className="text-xs text-ink-600 truncate">{activeChurch?.name ?? 'Church Portal'}</p>
              </div>
            </Link>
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
