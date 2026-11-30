import type { ChurchMembership, PermissionKey, RolePermissions, UserRole } from '../types/database';

export const ROLE_LABELS: Record<UserRole, string> = {
  pastor_admin: 'Pastor / Administrator',
  secretary: 'Church Secretary',
  treasurer: 'Church Treasurer',
  operations: 'Operations Coordinator',
  viewer: 'Viewer (Read-Only)',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  pastor_admin: 'Full church-wide access including users, administration, finance, operations, and reports.',
  secretary: 'Manages church members, official records, announcements, and administrative documents.',
  treasurer: 'Dedicated access to record tithes, offerings, donations, expenses, budgets, and finance reports.',
  operations: 'Coordinates worship services, events, church schedules, and volunteer assignments.',
  viewer: 'Read-only access to the specific church areas authorized below.',
};

export const DEFAULT_PERMISSIONS_BY_ROLE: Record<UserRole, RolePermissions> = {
  pastor_admin: {
    can_access_admin: true,
    can_manage_admin: true,
    can_access_finance: true,
    can_manage_finance: true,
    can_access_operations: true,
    can_manage_operations: true,
    can_manage_users: true,
    can_view_reports: true,
  },
  secretary: {
    can_access_admin: true,
    can_manage_admin: true,
    can_access_finance: false,
    can_manage_finance: false,
    can_access_operations: true,
    can_manage_operations: false,
    can_manage_users: false,
    can_view_reports: true,
  },
  treasurer: {
    can_access_admin: false,
    can_manage_admin: false,
    can_access_finance: true,
    can_manage_finance: true,
    can_access_operations: false,
    can_manage_operations: false,
    can_manage_users: false,
    can_view_reports: true,
  },
  operations: {
    can_access_admin: false,
    can_manage_admin: false,
    can_access_finance: false,
    can_manage_finance: false,
    can_access_operations: true,
    can_manage_operations: true,
    can_manage_users: false,
    can_view_reports: true,
  },
  viewer: {
    can_access_admin: true,
    can_manage_admin: false,
    can_access_finance: false,
    can_manage_finance: false,
    can_access_operations: true,
    can_manage_operations: false,
    can_manage_users: false,
    can_view_reports: true,
  },
};

export function hasPermission(
  membership: ChurchMembership | null | undefined,
  permission: PermissionKey
): boolean {
  if (!membership || !membership.is_active) return false;
  return Boolean(membership[permission]);
}
