import type { ReactNode } from 'react';
import {
  BarChart3,
  CalendarDays,
  FolderOpen,
  HelpCircle,
  LayoutDashboard,
  Lock,
  Settings,
  UserCog,
  Wallet,
} from 'lucide-react';
import type { ChurchMembership } from '../../types/database';
import { hasPermission } from '../../lib/permissions';

export interface NavItemConfig {
  to: string;
  label: string;
  shortLabel: string;
  icon: ReactNode;
  protectedFinance?: boolean;
}

export function getAuthorizedNavItems(membership: ChurchMembership | null): {
  primary: NavItemConfig[];
  secondary: NavItemConfig[];
  all: NavItemConfig[];
} {
  const primary: NavItemConfig[] = [
    {
      to: '/',
      label: 'Dashboard',
      shortLabel: 'Home',
      icon: <LayoutDashboard className="h-5 w-5" aria-hidden="true" />,
    },
  ];

  if (hasPermission(membership, 'can_access_admin')) {
    primary.push({
      to: '/administrative',
      label: 'Administrative',
      shortLabel: 'Admin',
      icon: <FolderOpen className="h-5 w-5" aria-hidden="true" />,
    });
  }

  if (hasPermission(membership, 'can_access_finance')) {
    primary.push({
      to: '/finance',
      label: 'Finance',
      shortLabel: 'Finance',
      icon: <Wallet className="h-5 w-5" aria-hidden="true" />,
      protectedFinance: true,
    });
  }

  if (hasPermission(membership, 'can_access_operations')) {
    primary.push({
      to: '/operations',
      label: 'Operations',
      shortLabel: 'Operations',
      icon: <CalendarDays className="h-5 w-5" aria-hidden="true" />,
    });
  }

  const secondary: NavItemConfig[] = [];

  if (hasPermission(membership, 'can_view_reports')) {
    secondary.push({
      to: '/reports',
      label: 'Reports',
      shortLabel: 'Reports',
      icon: <BarChart3 className="h-5 w-5" aria-hidden="true" />,
    });
  }

  secondary.push({
    to: '/help',
    label: 'Help & Technical Support',
    shortLabel: 'Help',
    icon: <HelpCircle className="h-5 w-5" aria-hidden="true" />,
  });

  if (hasPermission(membership, 'can_manage_users')) {
    secondary.push({
      to: '/users',
      label: 'User Management',
      shortLabel: 'Users',
      icon: <UserCog className="h-5 w-5" aria-hidden="true" />,
    });
  }

  secondary.push({
    to: '/settings',
    label: 'Settings',
    shortLabel: 'Settings',
    icon: <Settings className="h-5 w-5" aria-hidden="true" />,
  });

  return {
    primary,
    secondary,
    all: [...primary, ...secondary],
  };
}

export function FinanceLockIcon() {
  return <Lock className="h-3.5 w-3.5 text-gold-600 shrink-0" aria-label="Protected section" />;
}
