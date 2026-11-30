import { getSupabase } from '../../lib/supabase';
import type {
  ChurchInvitation,
  ChurchMembership,
  RolePermissions,
  UserRole,
} from '../../types/database';

export async function fetchChurchMemberships(churchId: string): Promise<ChurchMembership[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('church_memberships')
    .select('*, profile:profiles(*)')
    .eq('church_id', churchId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as ChurchMembership[];
}

export async function fetchChurchInvitations(churchId: string): Promise<ChurchInvitation[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('church_invitations')
    .select('*')
    .eq('church_id', churchId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as ChurchInvitation[];
}

export async function inviteOrAddChurchUser(params: {
  churchId: string;
  email: string;
  role: UserRole;
  permissions: RolePermissions;
}): Promise<{ mode: 'added' | 'invited'; email: string }> {
  const sb = getSupabase();
  const { data, error } = await sb.rpc('invite_or_add_church_user', {
    p_church_id: params.churchId,
    p_email: params.email.trim().toLowerCase(),
    p_role: params.role,
    p_can_access_admin: params.permissions.can_access_admin,
    p_can_manage_admin: params.permissions.can_manage_admin,
    p_can_access_finance: params.permissions.can_access_finance,
    p_can_manage_finance: params.permissions.can_manage_finance,
    p_can_access_operations: params.permissions.can_access_operations,
    p_can_manage_operations: params.permissions.can_manage_operations,
    p_can_manage_users: params.permissions.can_manage_users,
    p_can_view_reports: params.permissions.can_view_reports,
  });

  if (error) throw error;
  return data as { mode: 'added' | 'invited'; email: string };
}

export async function updateMembershipPermissions(
  membershipId: string,
  role: UserRole,
  permissions: RolePermissions,
  isActive: boolean
): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb
    .from('church_memberships')
    .update({
      role,
      ...permissions,
      is_active: isActive,
    })
    .eq('id', membershipId);

  if (error) throw error;
}

export async function removeChurchMembership(membershipId: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from('church_memberships').delete().eq('id', membershipId);
  if (error) throw error;
}

export async function cancelChurchInvitation(invitationId: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb
    .from('church_invitations')
    .update({ status: 'cancelled' })
    .eq('id', invitationId);

  if (error) throw error;
}
