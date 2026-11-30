import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, LayoutGrid, List, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge, type BadgeTone } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorAlert } from '../../components/common/ErrorAlert';
import { LoadingState } from '../../components/common/LoadingState';
import { Pagination } from '../../components/common/Pagination';
import { SelectInput } from '../../components/forms/SelectInput';
import { TextInput } from '../../components/forms/TextInput';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { formatDatePH, formatTime12h } from '../../lib/format';
import { SYNC_COMPLETED_EVENT } from '../../lib/offlineDb';
import { getFriendlyErrorMessage, getSupabase } from '../../lib/supabase';
import type { ChurchEvent, EventCategory, EventStatus } from '../../types/database';
import { EventFormModal } from './EventFormModal';
import {
  deleteEvent,
  EVENT_CATEGORY_LABEL,
  EVENT_CATEGORY_OPTIONS,
  EVENTS_PAGE_SIZE,
  fetchEvents,
} from './eventsService';
import { MonthScheduleView } from './MonthScheduleView';

const STATUS_TONE: Record<EventStatus, BadgeTone> = {
  scheduled: 'forest',
  completed: 'success',
  postponed: 'warning',
  cancelled: 'danger',
};

export function EventsTab({ openNewSignal }: { openNewSignal?: boolean }) {
  const { activeChurch, user, can } = useAuth();
  const { showToast } = useToast();
  const canManage = can('can_manage_operations');

  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [timeframe, setTimeframe] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [categoryFilter, setCategoryFilter] = useState<EventCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<ChurchEvent[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ChurchEvent | null>(null);
  const [initialEventDate, setInitialEventDate] = useState<string | undefined>(undefined);
  const [calendarRefreshSignal, setCalendarRefreshSignal] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<ChurchEvent | null>(null);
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
      setEditing(null);
      setFormOpen(true);
    }
  }, [openNewSignal, canManage]);

  const loadData = useCallback(async () => {
    if (!activeChurch) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchEvents({
        churchId: activeChurch.id,
        page,
        pageSize: EVENTS_PAGE_SIZE,
        timeframe,
        category: categoryFilter,
        search: debouncedSearch,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to load church events.'));
    } finally {
      setLoading(false);
    }
  }, [activeChurch, page, timeframe, categoryFilter, debouncedSearch]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!activeChurch) return;
    const sb = getSupabase();
    const channel = sb
      .channel(`events-tab-${activeChurch.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'events', filter: `church_id=eq.${activeChurch.id}` },
        () => {
          void loadData();
        }
      )
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [activeChurch, loadData]);

  useEffect(() => {
    const onSynced = () => void loadData();
    window.addEventListener(SYNC_COMPLETED_EVENT, onSynced);
    return () => window.removeEventListener(SYNC_COMPLETED_EVENT, onSynced);
  }, [loadData]);

  const handleDelete = async () => {
    if (!deleteTarget || !activeChurch || !user) return;
    setDeleting(true);
    try {
      const res = await deleteEvent(deleteTarget.id, {
        userId: user.id,
        churchId: activeChurch.id,
        label: deleteTarget.title,
      });
      showToast(
        res.queued ? 'info' : 'success',
        res.queued ? 'Delete queued offline' : 'Event deleted',
        res.queued ? 'Will sync when internet connection returns.' : undefined
      );
      setDeleteTarget(null);
      setCalendarRefreshSignal((n) => n + 1);
      await loadData();
    } catch (error) {
      showToast('error', 'Unable to delete event', getFriendlyErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-4">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div className="relative flex-1">
              <Search
                className="h-4 w-4 text-ink-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <TextInput
                type="search"
                aria-label="Search events"
                placeholder="Search event, venue, or coordinator..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="sm:w-40">
              <SelectInput
                aria-label="Filter by timeframe"
                value={timeframe}
                onChange={(e) => {
                  setTimeframe(e.target.value as 'upcoming' | 'past' | 'all');
                  setPage(1);
                }}
              >
                <option value="upcoming">Upcoming</option>
                <option value="past">Past Events</option>
                <option value="all">All Events</option>
              </SelectInput>
            </div>

            <div className="sm:w-48">
              <SelectInput
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value as EventCategory | 'all');
                  setPage(1);
                }}
              >
                <option value="all">All Categories</option>
                {EVENT_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </SelectInput>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="inline-flex rounded-xl border border-cream-300 bg-cream-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                  viewMode === 'calendar' ? 'bg-white shadow-xs text-ink-900 font-semibold' : 'text-ink-600'
                }`}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                Calendar
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                  viewMode === 'list' ? 'bg-white shadow-xs text-ink-900 font-semibold' : 'text-ink-600'
                }`}
              >
                <List className="h-4 w-4" aria-hidden="true" />
                List
              </button>
            </div>

            {canManage ? (
              <Button
                onClick={() => {
                  setEditing(null);
                  setInitialEventDate(undefined);
                  setFormOpen(true);
                }}
                icon={<Plus className="h-4 w-4" />}
              >
                Create Event
              </Button>
            ) : null}
          </div>
        </div>

        {viewMode === 'calendar' && activeChurch ? (
          <MonthScheduleView
            churchId={activeChurch.id}
            canManage={canManage}
            refreshSignal={calendarRefreshSignal}
            onAddForDate={(dateStr) => {
              setEditing(null);
              setInitialEventDate(dateStr);
              setFormOpen(true);
            }}
            onEditEvent={(ev) => {
              setEditing(ev);
              setInitialEventDate(undefined);
              setFormOpen(true);
            }}
            onDeleteEvent={(ev) => setDeleteTarget(ev)}
          />
        ) : (
          <>
            {errorMsg ? <ErrorAlert message={errorMsg} onRetry={() => void loadData()} /> : null}

            {loading ? (
              <LoadingState message="Loading church events..." />
            ) : items.length === 0 ? (
              <EmptyState
                title="No events found"
                description="Schedule worship services, prayer meetings, Bible studies, and church gatherings."
                icon={<CalendarDays className="h-6 w-6" />}
                action={
                  canManage ? (
                    <Button
                      onClick={() => {
                        setEditing(null);
                        setFormOpen(true);
                      }}
                      icon={<Plus className="h-4 w-4" />}
                    >
                      Create Event
                    </Button>
                  ) : null
                }
              />
            ) : (
              <>
                {/* Mobile Cards */}
                <div className="md:hidden space-y-3">
                  {items.map((ev) => (
                    <article
                      key={ev.id}
                      className="rounded-xl border border-cream-300 bg-cream-50 p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-base text-ink-900">{ev.title}</h3>
                          <p className="text-xs text-ink-600 mt-0.5 tabular-nums">
                            {formatDatePH(ev.event_date)} · {formatTime12h(ev.start_time)}
                            {ev.end_time ? ` – ${formatTime12h(ev.end_time)}` : ''}
                          </p>
                        </div>
                        <Badge tone={STATUS_TONE[ev.status]} className="capitalize">
                          {ev.status}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone="neutral">{EVENT_CATEGORY_LABEL[ev.category]}</Badge>
                        {ev.venue ? <Badge tone="neutral">{ev.venue}</Badge> : null}
                      </div>

                      {ev.coordinator_name ? (
                        <p className="text-xs text-ink-600">Coordinator: {ev.coordinator_name}</p>
                      ) : null}

                      {canManage ? (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setEditing(ev);
                              setFormOpen(true);
                            }}
                            icon={<Pencil className="h-4 w-4" />}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(ev)}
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

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-cream-300 text-xs font-semibold uppercase tracking-wide text-ink-600">
                        <th className="py-3 px-3">Date &amp; Time</th>
                        <th className="py-3 px-3">Event</th>
                        <th className="py-3 px-3">Category</th>
                        <th className="py-3 px-3">Venue</th>
                        <th className="py-3 px-3">Coordinator</th>
                        <th className="py-3 px-3">Status</th>
                        {canManage ? <th className="py-3 px-3 text-right">Actions</th> : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cream-200 text-sm">
                      {items.map((ev) => (
                        <tr key={ev.id} className="hover:bg-cream-50">
                          <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                            <p className="font-medium text-ink-900">{formatDatePH(ev.event_date)}</p>
                            <p className="text-xs text-ink-600">
                              {formatTime12h(ev.start_time)}
                              {ev.end_time ? ` – ${formatTime12h(ev.end_time)}` : ''}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-medium text-ink-900">{ev.title}</p>
                            {ev.ministry_department ? (
                              <p className="text-xs text-ink-500">{ev.ministry_department}</p>
                            ) : null}
                          </td>
                          <td className="py-3 px-3 text-ink-700">
                            {EVENT_CATEGORY_LABEL[ev.category]}
                          </td>
                          <td className="py-3 px-3 text-ink-700">{ev.venue || '—'}</td>
                          <td className="py-3 px-3 text-ink-700">{ev.coordinator_name || '—'}</td>
                          <td className="py-3 px-3">
                            <Badge tone={STATUS_TONE[ev.status]} className="capitalize">
                              {ev.status}
                            </Badge>
                          </td>
                          {canManage ? (
                            <td className="py-3 px-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditing(ev);
                                    setFormOpen(true);
                                  }}
                                  aria-label={`Edit ${ev.title}`}
                                  className="min-h-[40px] min-w-[40px] rounded-lg inline-flex items-center justify-center text-ink-700 hover:bg-cream-200 cursor-pointer"
                                >
                                  <Pencil className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(ev)}
                                  aria-label={`Delete ${ev.title}`}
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
                  pageSize={EVENTS_PAGE_SIZE}
                  totalCount={totalCount}
                  onPageChange={setPage}
                />
              </>
            )}
          </>
        )}
      </Card>

      {activeChurch && user ? (
        <EventFormModal
          open={formOpen}
          eventItem={editing}
          initialDate={initialEventDate}
          churchId={activeChurch.id}
          userId={user.id}
          onClose={() => setFormOpen(false)}
          onSaved={(msg) => {
            showToast('success', 'Event saved', msg);
            setCalendarRefreshSignal((n) => n + 1);
            void loadData();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Event"
        message={`Are you sure you want to delete "${deleteTarget?.title ?? ''}"?`}
        confirmLabel="Delete Event"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
