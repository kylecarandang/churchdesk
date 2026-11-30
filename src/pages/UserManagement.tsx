import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Lock, Mail, Pencil, Trash2, UserPlus, Users } from 'lucide-react';
import { AccessRestricted } from '../components/common/AccessRestricted';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card, CardHeader } from '../components/common/Card';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorAlert } from '../components/common/ErrorAlert';
import { LoadingState } from '../components/common/LoadingState';
import { Modal } from '../components/common/Modal';
import { FormField } from '../components/forms/FormField';
import { SelectInput } from '../components/forms/SelectInput';
import { TextInput } from '../components/forms/TextInput';
import {
  cancelChurchInvitation,
  fetchChurchInvitations,
  fetchChurchMemberships,
  inviteOrAddChurchUser,
  removeChurchMembership,
  updateMembershipPermissions,
} from '../features/users/usersService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { formatDatePH } from '../lib/format';
import {
  DEFAULT_PERMISSIONS_BY_ROLE,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
} from '../lib/permissions';
import { getFriendlyErrorMessage } from '../lib/supabase';
import { isValidEmail } from '../lib/utils';
import type {
  ChurchInvitation,
  ChurchMembership,
  PermissionKey,
  RolePermissions,
  UserRole,
} from '../types/database';

const PERMISSION_OPTIONS: Array<{ key: PermissionKey; label: string; help?: string }> = [
  { key: 'can_access_admin', label: 'View Administrative (Members, Official Records, Documents)' },
  { key: 'can_manage_admin', label: 'Add / Edit / Delete Administrative Records' },
  {
    key: 'can_access_finance',
    label: 'View Finance Section & Financial Reports',
    help: 'Restricted: allows viewing tithes, offerings, donations, and expenses.',
  },
  {
    key: 'can_manage_finance',
    label: 'Record / Edit / Delete Financial Transactions & Budgets',
  },
  { key: 'can_access_operations', label: 'View Operations (Events, Schedules, Volunteers)' },
  { key: 'can_manage_operations', label: 'Create / Edit / Delete Events & Volunteer Duties' },
  { key: 'can_view_reports', label: 'Access Reports & CSV / Print Exports' },
  { key: 'can_manage_users', label: 'Manage Church Users, Settings & Support Requests' },
];

function PermissionCheckboxes({
  permissions,
  onChange,
}: {
  permissions: RolePermissions;
  onChange: (next: RolePermissions) => void;
}) {
  const toggle = (key: PermissionKey) => {
    const next = { ...permissions, [key]: !permissions[key] };
    if (key === 'can_manage_admin' && next.can_manage_admin) next.can_access_admin = true;
    if (key === 'can_manage_finance' && next.can_manage_finance) next.can_access_finance = true;
    if (key === 'can_manage_operations' && next.can_manage_operations) {
      next.can_access_operations = true;
    }
    onChange(next);
  };

  return (
    <div className="space-y-2 rounded-xl border border-cream-300 bg-cream-50 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-600">
        Module Permissions
      </p>
      {PERMISSION_OPTIONS.map((opt) => (
        <label
          key={opt.key}
          className="flex items-start gap-3 min-h-[40px] py-1 cursor-pointer text-sm"
        >
          <input
            type="checkbox"
            checked={permissions[opt.key]}
            onChange={() => toggle(opt.key)}
            className="mt-0.5 h-5 w-5 rounded border-cream-300 text-forest-700 shrink-0"
          />
          <div>
            <span className="font-medium text-ink-900 block">{opt.label}</span>
            {opt.help ? <span className="text-xs text-gold-700">{opt.help}</span> : null}
          </div>
        </label>
      ))}
    </div>
  );
}

export default function UserManagement() {
  const { activeChurch, user, can, refreshAuthContext } = useAuth();
  const { showToast } = useToast();
  const canManageUsers = can('can_manage_users');

  const [memberships, setMemberships] = useState<ChurchMembership[]>([]);
  const [invitations, setInvitations] = useState<ChurchInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add / Invite modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('secretary');
  const [invitePerms, setInvitePerms] = useState<RolePermissions>(
    DEFAULT_PERMISSIONS_BY_ROLE.secretary
  );
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  // Edit membership modal
  const [editing, setEditing] = useState<ChurchMembership | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('viewer');
  const [editPerms, setEditPerms] = useState<RolePermissions>(DEFAULT_PERMISSIONS_BY_ROLE.viewer);
  const [editActive, setEditActive] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ChurchMembership | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!activeChurch || !canManageUsers) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const [mList, iList] = await Promise.all([
        fetchChurchMemberships(activeChurch.id),
        fetchChurchInvitations(activeChurch.id),
      ]);
      setMemberships(mList);
      setInvitations(iList);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to load church staff accounts.'));
    } finally {
      setLoading(false);
    }
  }, [activeChurch, canManageUsers]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!canManageUsers) {
    return <AccessRestricted sectionName="User Management" />;
  }

  const handleInviteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeChurch) return;
    setInviteError(null);

    if (!isValidEmail(inviteEmail)) {
      setInviteError('Please enter a valid email address.');
      return;
    }

    setInviting(true);
    try {
      const result = await inviteOrAddChurchUser({
        churchId: activeChurch.id,
        email: inviteEmail,
        role: inviteRole,
        permissions: invitePerms,
      });

      if (result.mode === 'added') {
        showToast(
          'success',
          'User added to church',
          `${result.email} already had a ChurchDesk account and now has access.`
        );
      } else {
        showToast(
          'success',
          'Invitation saved',
          `When ${result.email} signs up or logs into ChurchDesk with this email, they will join your church automatically.`
        );
      }
      setInviteOpen(false);
      setInviteEmail('');
      await loadData();
    } catch (error) {
      setInviteError(getFriendlyErrorMessage(error));
    } finally {
      setInviting(false);
    }
  };

  const openEdit = (m: ChurchMembership) => {
    setEditing(m);
    setEditRole(m.role);
    setEditPerms({
      can_access_admin: m.can_access_admin,
      can_manage_admin: m.can_manage_admin,
      can_access_finance: m.can_access_finance,
      can_manage_finance: m.can_manage_finance,
      can_access_operations: m.can_access_operations,
      can_manage_operations: m.can_manage_operations,
      can_manage_users: m.can_manage_users,
      can_view_reports: m.can_view_reports,
    });
    setEditActive(m.is_active);
    setEditError(null);
  };

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setEditError(null);
    setSavingEdit(true);
    try {
      await updateMembershipPermissions(editing.id, editRole, editPerms, editActive);
      showToast('success', 'User permissions updated');
      setEditing(null);
      await loadData();
      if (editing.user_id === user?.id) {
        await refreshAuthContext();
      }
    } catch (error) {
      setEditError(getFriendlyErrorMessage(error));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteMember = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeChurchMembership(deleteTarget.id);
      showToast('success', 'User access removed');
      setDeleteTarget(null);
      await loadData();
    } catch (error) {
      showToast('error', 'Unable to remove user', getFriendlyErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const handleCancelInvite = async (inviteId: string) => {
    try {
      await cancelChurchInvitation(inviteId);
      showToast('success', 'Invitation cancelled');
      await loadData();
    } catch (error) {
      showToast('error', 'Unable to cancel invitation', getFriendlyErrorMessage(error));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink-900">User Management</h1>
          <p className="text-sm text-ink-600 mt-1">
            Control which staff and ministry leaders have access to {activeChurch?.name} and Finance.
          </p>
        </div>

        <Button
          onClick={() => {
            setInviteEmail('');
            setInviteRole('secretary');
            setInvitePerms(DEFAULT_PERMISSIONS_BY_ROLE.secretary);
            setInviteError(null);
            setInviteOpen(true);
          }}
          icon={<UserPlus className="h-4 w-4" />}
        >
          Add / Invite User
        </Button>
      </div>

      {errorMsg ? <ErrorAlert message={errorMsg} onRetry={() => void loadData()} /> : null}

      <Card>
        <CardHeader
          title="Authorized Church Accounts"
          subtitle="Permissions are enforced by the database for every user."
        />

        {loading ? (
          <LoadingState message="Loading church user accounts..." />
        ) : memberships.length === 0 ? (
          <EmptyState
            title="No users found"
            description="Invite church secretaries, treasurers, or coordinators."
            icon={<Users className="h-6 w-6" />}
          />
        ) : (
          <div className="space-y-3">
            {memberships.map((m) => (
              <article
                key={m.id}
                className="rounded-xl border border-cream-300 bg-cream-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-base text-ink-900">
                      {m.profile?.full_name || m.profile?.email || 'Church User'}
                    </h3>
                    <Badge tone="forest">{ROLE_LABELS[m.role]}</Badge>
                    {!m.is_active ? <Badge tone="danger">Inactive</Badge> : null}
                    {m.can_access_finance ? (
                      <Badge tone="gold">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Finance Access
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-ink-600">{m.profile?.email}</p>
                  <p className="text-xs text-ink-500">
                    Access:{' '}
                    {[
                      m.can_access_admin && 'Admin',
                      m.can_access_finance && 'Finance',
                      m.can_access_operations && 'Operations',
                      m.can_view_reports && 'Reports',
                      m.can_manage_users && 'Users',
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Limited'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEdit(m)}
                    icon={<Pencil className="h-4 w-4" />}
                  >
                    Edit Role
                  </Button>
                  {m.user_id !== user?.id ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(m)}
                      className="text-red-700 hover:bg-red-50"
                      icon={<Trash2 className="h-4 w-4" />}
                    >
                      Remove
                    </Button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>

      {/* Pending Invitations */}
      <Card>
        <CardHeader
          title="Pending Invitations"
          subtitle="Invited users join automatically when they sign up or sign in with their invited email."
        />
        {invitations.length === 0 ? (
          <EmptyState
            title="No pending invitations"
            description="When you invite a user who has not yet created an account, their invitation appears here."
            icon={<Mail className="h-6 w-6" />}
          />
        ) : (
          <div className="space-y-2.5">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="rounded-xl border border-cream-300 bg-cream-50 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-sm text-ink-900">{inv.email}</p>
                    <Badge tone="gold">{ROLE_LABELS[inv.role]}</Badge>
                  </div>
                  <p className="text-xs text-ink-500 mt-0.5 tabular-nums">
                    Expires {formatDatePH(inv.expires_at)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleCancelInvite(inv.id)}
                  className="text-red-700 hover:bg-red-50 self-start sm:self-center"
                >
                  Cancel Invitation
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Add / Invite User Modal */}
      <Modal
        open={inviteOpen}
        title="Add or Invite Church User"
        subtitle="Assign a role and customize which sections this person may access."
        onClose={() => setInviteOpen(false)}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setInviteOpen(false)} disabled={inviting}>
              Cancel
            </Button>
            <Button type="submit" form="invite-user-form" loading={inviting}>
              Add / Invite User
            </Button>
          </>
        }
      >
        <form id="invite-user-form" onSubmit={handleInviteSubmit} className="space-y-4">
          {inviteError ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {inviteError}
            </div>
          ) : null}

          <FormField
            id="inv-email"
            label="User Email Address"
            required
            hint="If they already have a ChurchDesk account, access is granted immediately."
          >
            <TextInput
              id="inv-email"
              type="email"
              inputMode="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="treasurer@church.org"
              required
            />
          </FormField>

          <FormField
            id="inv-role"
            label="Church Role"
            required
            hint={ROLE_DESCRIPTIONS[inviteRole]}
          >
            <SelectInput
              id="inv-role"
              value={inviteRole}
              onChange={(e) => {
                const nextRole = e.target.value as UserRole;
                setInviteRole(nextRole);
                setInvitePerms(DEFAULT_PERMISSIONS_BY_ROLE[nextRole]);
              }}
            >
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((roleKey) => (
                <option key={roleKey} value={roleKey}>
                  {ROLE_LABELS[roleKey]}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <PermissionCheckboxes permissions={invitePerms} onChange={setInvitePerms} />
        </form>
      </Modal>

      {/* Edit Membership Modal */}
      <Modal
        open={Boolean(editing)}
        title="Edit User Role & Permissions"
        subtitle={editing?.profile?.email}
        onClose={() => setEditing(null)}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)} disabled={savingEdit}>
              Cancel
            </Button>
            <Button type="submit" form="edit-user-form" loading={savingEdit}>
              Save Changes
            </Button>
          </>
        }
      >
        <form id="edit-user-form" onSubmit={handleEditSubmit} className="space-y-4">
          {editError ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {editError}
            </div>
          ) : null}

          <FormField id="edit-role" label="Church Role" required hint={ROLE_DESCRIPTIONS[editRole]}>
            <SelectInput
              id="edit-role"
              value={editRole}
              onChange={(e) => {
                const nextRole = e.target.value as UserRole;
                setEditRole(nextRole);
                setEditPerms(DEFAULT_PERMISSIONS_BY_ROLE[nextRole]);
              }}
            >
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((roleKey) => (
                <option key={roleKey} value={roleKey}>
                  {ROLE_LABELS[roleKey]}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
            <input
              type="checkbox"
              checked={editActive}
              onChange={(e) => setEditActive(e.target.checked)}
              className="h-5 w-5 rounded border-cream-300 text-forest-700"
            />
            <span className="text-sm font-medium text-ink-800">
              Account active for this church
            </span>
          </label>

          <PermissionCheckboxes permissions={editPerms} onChange={setEditPerms} />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove User Access"
        message={`Remove ${deleteTarget?.profile?.full_name || deleteTarget?.profile?.email || 'this user'} from ${activeChurch?.name ?? 'your church'}?`}
        confirmLabel="Remove User"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteMember()}
      />
    </div>
  );
}
