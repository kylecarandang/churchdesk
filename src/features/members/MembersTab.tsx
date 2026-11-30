import { useCallback, useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { Badge, type BadgeTone } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorAlert } from '../../components/common/ErrorAlert';
import { LoadingState } from '../../components/common/LoadingState';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { SelectInput } from '../../components/forms/SelectInput';
import { TextInput } from '../../components/forms/TextInput';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { formatDatePH } from '../../lib/format';
import { SYNC_COMPLETED_EVENT } from '../../lib/offlineDb';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import type { Member, MembershipStatus } from '../../types/database';
import { MemberFormModal } from './MemberFormModal';
import { deleteMember, fetchMembers, MEMBERS_PAGE_SIZE } from './membersService';

const STATUS_LABEL: Record<MembershipStatus, string> = {
  active: 'Active',
  visitor: 'Visitor',
  inactive: 'Inactive',
  transferred: 'Transferred',
  deceased: 'Deceased',
};

const STATUS_TONE: Record<MembershipStatus, BadgeTone> = {
  active: 'success',
  visitor: 'gold',
  inactive: 'neutral',
  transferred: 'warning',
  deceased: 'neutral',
};

export function MembersTab({ openNewSignal }: { openNewSignal?: boolean }) {
  const { activeChurch, user, can } = useAuth();
  const { showToast } = useToast();
  const canManage = can('can_manage_admin');

  const [items, setItems] = useState<Member[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MembershipStatus | 'all'>('all');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [viewingMember, setViewingMember] = useState<Member | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (openNewSignal && canManage) {
      setEditingMember(null);
      setFormOpen(true);
    }
  }, [openNewSignal, canManage]);

  const loadData = useCallback(async () => {
    if (!activeChurch) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchMembers({
        churchId: activeChurch.id,
        page,
        pageSize: MEMBERS_PAGE_SIZE,
        search: debouncedSearch,
        status: statusFilter,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to load church members.'));
    } finally {
      setLoading(false);
    }
  }, [activeChurch, page, debouncedSearch, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onSynced = () => void loadData();
    window.addEventListener(SYNC_COMPLETED_EVENT, onSynced);
    return () => window.removeEventListener(SYNC_COMPLETED_EVENT, onSynced);
  }, [loadData]);

  const handleDelete = async () => {
    if (!deleteTarget || !activeChurch || !user) return;
    setDeleting(true);
    try {
      const res = await deleteMember(deleteTarget.id, {
        userId: user.id,
        churchId: activeChurch.id,
        label: `${deleteTarget.first_name} ${deleteTarget.last_name}`,
      });
      showToast(
        res.queued ? 'info' : 'success',
        res.queued ? 'Delete queued offline' : 'Member deleted',
        res.queued
          ? `Removal of ${deleteTarget.first_name} ${deleteTarget.last_name} will sync when online.`
          : `${deleteTarget.first_name} ${deleteTarget.last_name} was removed.`
      );
      setDeleteTarget(null);
      await loadData();
    } catch (error) {
      showToast('error', 'Unable to delete member', getFriendlyErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        {/* Search, filter & primary Add Member button */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div className="relative flex-1">
              <Search
                className="h-4 w-4 text-ink-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <TextInput
                type="search"
                aria-label="Search members"
                placeholder="Search by name, contact, or ministry..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="sm:w-48">
              <SelectInput
                aria-label="Filter by membership status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as MembershipStatus | 'all');
                  setPage(1);
                }}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="visitor">Visitor</option>
                <option value="inactive">Inactive</option>
                <option value="transferred">Transferred</option>
                <option value="deceased">Deceased</option>
              </SelectInput>
            </div>
          </div>

          {canManage ? (
            <Button
              onClick={() => {
                setEditingMember(null);
                setFormOpen(true);
              }}
              icon={<Plus className="h-4 w-4" />}
              className="shrink-0"
            >
              Add Member
            </Button>
          ) : null}
        </div>

        {errorMsg ? <ErrorAlert message={errorMsg} onRetry={() => void loadData()} /> : null}

        {loading ? (
          <LoadingState message="Loading church members..." />
        ) : items.length === 0 ? (
          <EmptyState
            title="No members match your filter"
            description="Add your first church member or clear the search filter to view records."
            icon={<Users className="h-6 w-6" />}
            action={
              canManage ? (
                <Button
                  onClick={() => {
                    setEditingMember(null);
                    setFormOpen(true);
                  }}
                  icon={<Plus className="h-4 w-4" />}
                >
                  Add Member
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden space-y-3">
              {items.map((member) => (
                <article
                  key={member.id}
                  className="rounded-xl border border-cream-300 bg-cream-50 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base text-ink-900">
                        {member.last_name}, {member.first_name}
                      </h3>
                      <p className="text-xs text-ink-600 mt-0.5">
                        {member.ministry_department || 'General Congregation'}
                      </p>
                    </div>
                    <Badge tone={STATUS_TONE[member.membership_status]}>
                      {STATUS_LABEL[member.membership_status]}
                    </Badge>
                  </div>

                  <div className="text-sm text-ink-700 space-y-1">
                    {member.contact_number ? (
                      <p className="tabular-nums">Contact: {member.contact_number}</p>
                    ) : null}
                    <p className="text-xs text-ink-500 tabular-nums">
                      Registered: {formatDatePH(member.date_registered)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setViewingMember(member)}
                      icon={<Eye className="h-4 w-4" />}
                    >
                      View
                    </Button>
                    {canManage ? (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setEditingMember(member);
                            setFormOpen(true);
                          }}
                          icon={<Pencil className="h-4 w-4" />}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(member)}
                          className="text-red-700 hover:bg-red-50"
                          icon={<Trash2 className="h-4 w-4" />}
                        >
                          Delete
                        </Button>
                      </>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-cream-300 text-xs font-semibold uppercase tracking-wide text-ink-600">
                    <th className="py-3 px-3">Name</th>
                    <th className="py-3 px-3">Contact</th>
                    <th className="py-3 px-3">Ministry / Group</th>
                    <th className="py-3 px-3">Date Registered</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-200 text-sm">
                  {items.map((member) => (
                    <tr key={member.id} className="hover:bg-cream-50">
                      <td className="py-3 px-3 font-medium text-ink-900">
                        {member.last_name}, {member.first_name}
                      </td>
                      <td className="py-3 px-3 text-ink-700 tabular-nums">
                        {member.contact_number || '—'}
                      </td>
                      <td className="py-3 px-3 text-ink-700">
                        {member.ministry_department || '—'}
                      </td>
                      <td className="py-3 px-3 text-ink-600 tabular-nums">
                        {formatDatePH(member.date_registered)}
                      </td>
                      <td className="py-3 px-3">
                        <Badge tone={STATUS_TONE[member.membership_status]}>
                          {STATUS_LABEL[member.membership_status]}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingMember(member)}
                            aria-label={`View ${member.first_name} ${member.last_name}`}
                            className="min-h-[40px] min-w-[40px] rounded-lg inline-flex items-center justify-center text-ink-700 hover:bg-cream-200 cursor-pointer"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>
                          {canManage ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMember(member);
                                  setFormOpen(true);
                                }}
                                aria-label={`Edit ${member.first_name} ${member.last_name}`}
                                className="min-h-[40px] min-w-[40px] rounded-lg inline-flex items-center justify-center text-ink-700 hover:bg-cream-200 cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(member)}
                                aria-label={`Delete ${member.first_name} ${member.last_name}`}
                                className="min-h-[40px] min-w-[40px] rounded-lg inline-flex items-center justify-center text-red-700 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={page}
              pageSize={MEMBERS_PAGE_SIZE}
              totalCount={totalCount}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {/* View Member Modal */}
      <Modal
        open={Boolean(viewingMember)}
        title={
          viewingMember ? `${viewingMember.first_name} ${viewingMember.last_name}` : 'Member Profile'
        }
        onClose={() => setViewingMember(null)}
        footer={
          <Button variant="secondary" onClick={() => setViewingMember(null)}>
            Close
          </Button>
        }
      >
        {viewingMember ? (
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-cream-200 pb-2">
              <dt className="text-ink-600">Status</dt>
              <dd>
                <Badge tone={STATUS_TONE[viewingMember.membership_status]}>
                  {STATUS_LABEL[viewingMember.membership_status]}
                </Badge>
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-cream-200 pb-2">
              <dt className="text-ink-600">Contact Number</dt>
              <dd className="font-medium text-ink-900 tabular-nums">
                {viewingMember.contact_number || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-cream-200 pb-2">
              <dt className="text-ink-600">Email</dt>
              <dd className="font-medium text-ink-900">{viewingMember.email || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-cream-200 pb-2">
              <dt className="text-ink-600">Ministry / Department</dt>
              <dd className="font-medium text-ink-900">
                {viewingMember.ministry_department || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-cream-200 pb-2">
              <dt className="text-ink-600">Date Registered</dt>
              <dd className="font-medium text-ink-900 tabular-nums">
                {formatDatePH(viewingMember.date_registered)}
              </dd>
            </div>
            <div>
              <dt className="text-ink-600">Address</dt>
              <dd className="font-medium text-ink-900 mt-0.5">{viewingMember.address || '—'}</dd>
            </div>
            <div>
              <dt className="text-ink-600">Notes</dt>
              <dd className="text-ink-800 mt-0.5 whitespace-pre-line">
                {viewingMember.notes || 'No notes recorded.'}
              </dd>
            </div>
          </dl>
        ) : null}
      </Modal>

      {activeChurch && user ? (
        <MemberFormModal
          open={formOpen}
          member={editingMember}
          churchId={activeChurch.id}
          userId={user.id}
          onClose={() => setFormOpen(false)}
          onSaved={(msg) => {
            showToast('success', 'Member saved', msg);
            void loadData();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Member Record"
        message={`Are you sure you want to delete the member record for ${deleteTarget?.first_name ?? ''} ${deleteTarget?.last_name ?? ''}?`}
        confirmLabel="Delete Member"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
