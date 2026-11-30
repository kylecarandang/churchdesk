import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { HandHeart, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge, type BadgeTone } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorAlert } from '../../components/common/ErrorAlert';
import { LoadingState } from '../../components/common/LoadingState';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { FormField } from '../../components/forms/FormField';
import { SelectInput } from '../../components/forms/SelectInput';
import { TextAreaInput } from '../../components/forms/TextAreaInput';
import { TextInput } from '../../components/forms/TextInput';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import {
  COMMON_MINISTRIES,
  COMMON_VOLUNTEER_ROLES,
  fetchChurchPeopleSuggestions,
} from '../../lib/churchSuggestions';
import { formatDatePH, getTodayPH } from '../../lib/format';
import { isQueuedOffline, SYNC_COMPLETED_EVENT } from '../../lib/offlineDb';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import type {
  ChurchEvent,
  VolunteerAssignment,
  VolunteerStatus,
} from '../../types/database';
import {
  createVolunteerAssignment,
  deleteVolunteerAssignment,
  fetchUpcomingEventsSimple,
  fetchVolunteerAssignments,
  updateVolunteerAssignment,
  VOLUNTEERS_PAGE_SIZE,
} from './eventsService';

const STATUS_TONE: Record<VolunteerStatus, BadgeTone> = {
  assigned: 'gold',
  confirmed: 'forest',
  completed: 'success',
  declined: 'danger',
};

export function VolunteerAssignmentsTab() {
  const { activeChurch, user, can } = useAuth();
  const { showToast } = useToast();
  const canManage = can('can_manage_operations');

  const [items, setItems] = useState<VolunteerAssignment[]>([]);
  const [eventsList, setEventsList] = useState<ChurchEvent[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<VolunteerStatus | 'all'>('all');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VolunteerAssignment | null>(null);
  const [volunteerName, setVolunteerName] = useState('');
  const [roleTask, setRoleTask] = useState('');
  const [ministryTeam, setMinistryTeam] = useState('');
  const [assignmentDate, setAssignmentDate] = useState(getTodayPH());
  const [eventId, setEventId] = useState('');
  const [status, setStatus] = useState<VolunteerStatus>('assigned');
  const [notes, setNotes] = useState('');
  const [peopleSuggestions, setPeopleSuggestions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<VolunteerAssignment | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadData = useCallback(async () => {
    if (!activeChurch) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [volRes, upcoming, people] = await Promise.all([
        fetchVolunteerAssignments({
          churchId: activeChurch.id,
          page,
          pageSize: VOLUNTEERS_PAGE_SIZE,
          search: debouncedSearch,
          status: statusFilter,
        }),
        fetchUpcomingEventsSimple(activeChurch.id),
        fetchChurchPeopleSuggestions(activeChurch.id),
      ]);
      setItems(volRes.items);
      setTotalCount(volRes.totalCount);
      setEventsList(upcoming);
      setPeopleSuggestions(people);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to load volunteer assignments.'));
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

  const openCreate = () => {
    setEditing(null);
    setVolunteerName('');
    setRoleTask('');
    setMinistryTeam('Worship & Music');
    setAssignmentDate(getTodayPH());
    setEventId('');
    setStatus('assigned');
    setNotes('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: VolunteerAssignment) => {
    setEditing(item);
    setVolunteerName(item.volunteer_name);
    setRoleTask(item.role_task);
    setMinistryTeam(item.ministry_team);
    setAssignmentDate(item.assignment_date);
    setEventId(item.event_id ?? '');
    setStatus(item.status);
    setNotes(item.notes ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeChurch || !user) return;
    setFormError(null);

    if (!volunteerName.trim() || !roleTask.trim()) {
      setFormError('Please enter both the volunteer name and assigned role or task.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        event_id: eventId || null,
        volunteer_name: volunteerName,
        role_task: roleTask,
        ministry_team: ministryTeam || 'General Ministry',
        assignment_date: assignmentDate,
        status,
        notes: notes || null,
      };
      if (editing) {
        const res = await updateVolunteerAssignment(editing.id, user.id, payload, activeChurch.id);
        showToast(
          isQueuedOffline(res) ? 'info' : 'success',
          isQueuedOffline(res) ? 'Saved offline' : 'Volunteer assignment updated',
          isQueuedOffline(res) ? 'Will sync automatically when online.' : undefined
        );
      } else {
        const res = await createVolunteerAssignment(activeChurch.id, user.id, payload);
        showToast(
          isQueuedOffline(res) ? 'info' : 'success',
          isQueuedOffline(res) ? 'Saved offline' : 'Volunteer assigned',
          isQueuedOffline(res) ? 'Will sync automatically when online.' : undefined
        );
      }
      setModalOpen(false);
      await loadData();
    } catch (error) {
      setFormError(getFriendlyErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !activeChurch || !user) return;
    setDeleting(true);
    try {
      const res = await deleteVolunteerAssignment(deleteTarget.id, {
        userId: user.id,
        churchId: activeChurch.id,
        label: deleteTarget.volunteer_name,
      });
      showToast(
        res.queued ? 'info' : 'success',
        res.queued ? 'Delete queued offline' : 'Assignment removed',
        res.queued ? 'Will sync when online.' : undefined
      );
      setDeleteTarget(null);
      await loadData();
    } catch (error) {
      showToast('error', 'Unable to delete assignment', getFriendlyErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div className="relative flex-1">
              <Search
                className="h-4 w-4 text-ink-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <TextInput
                type="search"
                aria-label="Search volunteer assignments"
                placeholder="Search volunteer, task, or ministry team..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="sm:w-44">
              <SelectInput
                aria-label="Filter by assignment status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as VolunteerStatus | 'all');
                  setPage(1);
                }}
              >
                <option value="all">All Statuses</option>
                <option value="assigned">Assigned</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="declined">Declined</option>
              </SelectInput>
            </div>
          </div>

          {canManage ? (
            <Button onClick={openCreate} icon={<Plus className="h-4 w-4" />} className="shrink-0">
              Assign Volunteer
            </Button>
          ) : null}
        </div>

        {errorMsg ? <ErrorAlert message={errorMsg} onRetry={() => void loadData()} /> : null}

        {loading ? (
          <LoadingState message="Loading volunteer assignments..." />
        ) : items.length === 0 ? (
          <EmptyState
            title="No volunteer assignments yet"
            description="Record who is serving as ushers, worship leaders, sound operators, or teachers for upcoming activities."
            icon={<HandHeart className="h-6 w-6" />}
          />
        ) : (
          <>
            <div className="md:hidden space-y-3">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-cream-300 bg-cream-50 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base text-ink-900">
                        {item.volunteer_name}
                      </h3>
                      <p className="text-sm text-ink-700">{item.role_task}</p>
                    </div>
                    <Badge tone={STATUS_TONE[item.status]} className="capitalize">
                      {item.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-ink-600 tabular-nums">
                    {item.ministry_team} · {formatDatePH(item.assignment_date)}
                    {item.event ? ` · ${item.event.title}` : ''}
                  </p>
                  {canManage ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openEdit(item)}
                        icon={<Pencil className="h-4 w-4" />}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteTarget(item)}
                        className="text-red-700 hover:bg-red-50"
                        icon={<Trash2 className="h-4 w-4" />}
                      >
                        Delete
                      </Button>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-cream-300 text-xs font-semibold uppercase tracking-wide text-ink-600">
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Volunteer</th>
                    <th className="py-3 px-3">Role / Task</th>
                    <th className="py-3 px-3">Ministry Team</th>
                    <th className="py-3 px-3">Activity</th>
                    <th className="py-3 px-3">Status</th>
                    {canManage ? <th className="py-3 px-3 text-right">Actions</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-200 text-sm">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-cream-50">
                      <td className="py-3 px-3 text-ink-700 whitespace-nowrap tabular-nums">
                        {formatDatePH(item.assignment_date)}
                      </td>
                      <td className="py-3 px-3 font-medium text-ink-900">{item.volunteer_name}</td>
                      <td className="py-3 px-3 text-ink-800">{item.role_task}</td>
                      <td className="py-3 px-3 text-ink-700">{item.ministry_team}</td>
                      <td className="py-3 px-3 text-ink-600">{item.event?.title ?? '—'}</td>
                      <td className="py-3 px-3">
                        <Badge tone={STATUS_TONE[item.status]} className="capitalize">
                          {item.status}
                        </Badge>
                      </td>
                      {canManage ? (
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              aria-label={`Edit assignment for ${item.volunteer_name}`}
                              className="min-h-[40px] min-w-[40px] rounded-lg inline-flex items-center justify-center text-ink-700 hover:bg-cream-200 cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Delete assignment for ${item.volunteer_name}`}
                              className="min-h-[40px] min-w-[40px] rounded-lg inline-flex items-center justify-center text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={page}
              pageSize={VOLUNTEERS_PAGE_SIZE}
              totalCount={totalCount}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Volunteer Assignment' : 'Assign Volunteer'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="volunteer-form" loading={saving}>
              Save Changes
            </Button>
          </>
        }
      >
        <form id="volunteer-form" onSubmit={handleSave} className="space-y-4">
          {formError ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {formError}
            </div>
          ) : null}

          <FormField
            id="vol-name"
            label="Volunteer Name"
            required
            hint="Pick from list or type any name"
          >
            <TextInput
              id="vol-name"
              list="vol-people-suggestions"
              value={volunteerName}
              onChange={(e) => setVolunteerName(e.target.value)}
              placeholder="Select or type volunteer name"
              required
            />
          </FormField>

          <FormField
            id="vol-role"
            label="Assigned Role / Task"
            required
            hint="Pick from list or type a role"
          >
            <TextInput
              id="vol-role"
              list="vol-role-suggestions"
              value={roleTask}
              onChange={(e) => setRoleTask(e.target.value)}
              placeholder="Select or type role"
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="vol-team"
              label="Ministry Team"
              required
              hint="Pick from list or type a ministry"
            >
              <TextInput
                id="vol-team"
                list="vol-ministry-suggestions"
                value={ministryTeam}
                onChange={(e) => setMinistryTeam(e.target.value)}
                placeholder="Select or type team"
                required
              />
            </FormField>

            <datalist id="vol-people-suggestions">
              {peopleSuggestions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>

            <datalist id="vol-role-suggestions">
              {COMMON_VOLUNTEER_ROLES.map((role) => (
                <option key={role} value={role} />
              ))}
            </datalist>

            <datalist id="vol-ministry-suggestions">
              {COMMON_MINISTRIES.map((ministry) => (
                <option key={ministry} value={ministry} />
              ))}
            </datalist>

            <FormField id="vol-date" label="Service / Duty Date" required>
              <TextInput
                id="vol-date"
                type="date"
                value={assignmentDate}
                onChange={(e) => setAssignmentDate(e.target.value)}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="vol-event" label="Linked Event (Optional)">
              <SelectInput
                id="vol-event"
                value={eventId}
                onChange={(e) => {
                  const id = e.target.value;
                  setEventId(id);
                  const found = eventsList.find((ev) => ev.id === id);
                  if (found) setAssignmentDate(found.event_date);
                }}
              >
                <option value="">General Duty (No specific event)</option>
                {eventsList.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {formatDatePH(ev.event_date)} — {ev.title}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField id="vol-status" label="Status" required>
              <SelectInput
                id="vol-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as VolunteerStatus)}
              >
                <option value="assigned">Assigned</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="declined">Declined</option>
              </SelectInput>
            </FormField>
          </div>

          <FormField id="vol-notes" label="Notes (Optional)">
            <TextAreaInput
              id="vol-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Schedule reminders or instructions..."
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Volunteer Assignment"
        message={`Remove the assignment for ${deleteTarget?.volunteer_name ?? ''}?`}
        confirmLabel="Remove Assignment"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
