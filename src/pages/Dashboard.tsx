import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  FileText,
  HandHeart,
  LifeBuoy,
  PlusCircle,
  UserPlus,
  Users,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Card, CardHeader } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorAlert } from '../components/common/ErrorAlert';
import { LoadingState } from '../components/common/LoadingState';
import { AnnouncementsSection } from '../features/announcements/AnnouncementsSection';
import { fetchActiveAnnouncements } from '../features/announcements/announcementsService';
import { useAuth } from '../hooks/useAuth';
import { formatDatePH, formatDateTimePH, formatTime12h, getTodayPH } from '../lib/format';
import {
  isOfflineError,
  readCache,
  SYNC_COMPLETED_EVENT,
  writeCache,
} from '../lib/offlineDb';
import { ROLE_LABELS } from '../lib/permissions';
import { getFriendlyErrorMessage, getSupabase } from '../lib/supabase';
import type { Announcement, ChurchEvent, DashboardSummary } from '../types/database';

const EVENT_CATEGORY_LABELS: Record<string, string> = {
  worship_service: 'Worship Service',
  prayer_meeting: 'Prayer Meeting',
  bible_study: 'Bible Study',
  wedding: 'Wedding',
  baptism: 'Baptism',
  church_gathering: 'Church Gathering',
  ministry_activity: 'Ministry Activity',
  other: 'Activity',
};

export default function Dashboard() {
  const { activeChurch, activeMembership, profile, can } = useAuth();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [upcomingEvents, setUpcomingEvents] = useState<ChurchEvent[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  const loadDashboard = useCallback(async () => {
    if (!activeChurch) return;
    setLoading(true);
    setErrorMsg(null);
    const cacheKey = `dashboard_${activeChurch.id}`;

    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const cached = await readCache<{
          summary: DashboardSummary;
          upcomingEvents: ChurchEvent[];
          announcements: Announcement[];
        }>(cacheKey);
        if (cached?.data) {
          setSummary(cached.data.summary);
          setUpcomingEvents(cached.data.upcomingEvents);
          setAnnouncements(cached.data.announcements);
          return;
        }
      }

      const sb = getSupabase();
      const today = getTodayPH();

      const [summaryRes, eventsRes, announcementsData] = await Promise.all([
        sb.rpc('get_church_dashboard_summary', { p_church_id: activeChurch.id }),
        sb
          .from('events')
          .select('*')
          .eq('church_id', activeChurch.id)
          .eq('status', 'scheduled')
          .gte('event_date', today)
          .order('event_date', { ascending: true })
          .order('start_time', { ascending: true })
          .limit(5),
        fetchActiveAnnouncements(activeChurch.id),
      ]);

      if (summaryRes.error) throw summaryRes.error;
      if (eventsRes.error) throw eventsRes.error;

      const nextSummary = summaryRes.data as DashboardSummary;
      const nextEvents = (eventsRes.data ?? []) as ChurchEvent[];
      setSummary(nextSummary);
      setUpcomingEvents(nextEvents);
      setAnnouncements(announcementsData);
      await writeCache(cacheKey, '', activeChurch.id, {
        summary: nextSummary,
        upcomingEvents: nextEvents,
        announcements: announcementsData,
      });
    } catch (error) {
      if (isOfflineError(error)) {
        const cached = await readCache<{
          summary: DashboardSummary;
          upcomingEvents: ChurchEvent[];
          announcements: Announcement[];
        }>(cacheKey);
        if (cached?.data) {
          setSummary(cached.data.summary);
          setUpcomingEvents(cached.data.upcomingEvents);
          setAnnouncements(cached.data.announcements);
          return;
        }
      }
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to load the church overview.'));
    } finally {
      setLoading(false);
    }
  }, [activeChurch]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const onSynced = () => void loadDashboard();
    window.addEventListener(SYNC_COMPLETED_EVENT, onSynced);
    return () => window.removeEventListener(SYNC_COMPLETED_EVENT, onSynced);
  }, [loadDashboard]);

  // Selective Realtime subscription for Events & Announcements only
  useEffect(() => {
    if (!activeChurch) return;
    const sb = getSupabase();
    const channel = sb
      .channel(`dashboard-${activeChurch.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'events', filter: `church_id=eq.${activeChurch.id}` },
        () => {
          void loadDashboard();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'announcements',
          filter: `church_id=eq.${activeChurch.id}`,
        },
        () => {
          void loadDashboard();
        }
      )
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [activeChurch, loadDashboard]);

  if (loading && !summary) {
    return <LoadingState message="Loading church overview..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-forest-700">
            {activeChurch?.name}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink-900 mt-0.5">
            Church Overview
          </h1>
          <p className="text-sm text-ink-600 mt-0.5">
            Welcome, {profile?.full_name || profile?.email} ·{' '}
            <span className="tabular-nums">{formatDatePH(getTodayPH())}</span>
          </p>
        </div>
        {activeMembership ? (
          <Badge tone="forest" className="self-start sm:self-center">
            {ROLE_LABELS[activeMembership.role]}
          </Badge>
        ) : null}
      </div>

      {errorMsg ? <ErrorAlert message={errorMsg} onRetry={() => void loadDashboard()} /> : null}

      {/* Overview Cards — strictly non-financial */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <Card className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-2xl bg-forest-50 text-forest-700 flex items-center justify-center shrink-0">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-ink-600">Registered Members</p>
            <p className="text-2xl font-bold text-ink-900 tabular-nums">
              {summary?.active_members_count ?? 0}
            </p>
            <p className="text-xs text-ink-500 tabular-nums">
              {summary?.total_members_count ?? 0} total profiles
            </p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-2xl bg-gold-50 text-gold-700 flex items-center justify-center shrink-0">
            <CalendarDays className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-ink-600">Upcoming Events</p>
            <p className="text-2xl font-bold text-ink-900 tabular-nums">
              {summary?.upcoming_events_count ?? 0}
            </p>
            <p className="text-xs text-ink-500">Scheduled services &amp; meetings</p>
          </div>
        </Card>

        <Card className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-2xl bg-forest-50 text-forest-700 flex items-center justify-center shrink-0">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-medium text-ink-600">Official Records</p>
            <p className="text-2xl font-bold text-ink-900 tabular-nums">
              {summary?.official_records_count ?? 0}
            </p>
            <p className="text-xs text-ink-500">Baptisms, weddings, funerals</p>
          </div>
        </Card>

        {summary?.open_support_requests_count !== null &&
        summary?.open_support_requests_count !== undefined ? (
          <Card className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-gold-50 text-gold-700 flex items-center justify-center shrink-0">
              <LifeBuoy className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-600">Open Support Requests</p>
              <p className="text-2xl font-bold text-ink-900 tabular-nums">
                {summary.open_support_requests_count}
              </p>
              <p className="text-xs text-ink-500">Needs admin review</p>
            </div>
          </Card>
        ) : (
          <Card className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-gold-50 text-gold-700 flex items-center justify-center shrink-0">
              <HandHeart className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-600">Volunteer Assignments</p>
              <p className="text-2xl font-bold text-ink-900 tabular-nums">
                {summary?.upcoming_volunteers_count ?? 0}
              </p>
              <p className="text-xs text-ink-500">Upcoming ministry duties</p>
            </div>
          </Card>
        )}
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader
          title="Quick Actions"
          subtitle="Common everyday tasks for your role."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {can('can_manage_admin') && (
            <Link
              to="/administrative?tab=members&action=new"
              className="flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-forest-700 text-white font-medium hover:bg-forest-800 transition-colors"
            >
              <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Add Member</span>
            </Link>
          )}

          {can('can_manage_admin') && (
            <Link
              to="/administrative?tab=records&action=new"
              className="flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-white text-ink-800 border border-cream-300 font-medium hover:bg-cream-200 transition-colors"
            >
              <FileText className="h-4 w-4 shrink-0 text-forest-700" aria-hidden="true" />
              <span>Add Official Record</span>
            </Link>
          )}

          {can('can_manage_operations') && (
            <Link
              to="/operations?tab=events&action=new"
              className="flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-gold-500 text-white font-medium hover:bg-gold-600 transition-colors"
            >
              <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Create Event</span>
            </Link>
          )}

          {can('can_access_operations') && (
            <Link
              to="/operations"
              className="flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-white text-ink-800 border border-cream-300 font-medium hover:bg-cream-200 transition-colors"
            >
              <CalendarDays className="h-4 w-4 shrink-0 text-forest-700" aria-hidden="true" />
              <span>View Upcoming Activities</span>
            </Link>
          )}

          {!can('can_manage_admin') && !can('can_manage_operations') && (
            <Link
              to="/help"
              className="flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-white text-ink-800 border border-cream-300 font-medium hover:bg-cream-200 transition-colors"
            >
              <LifeBuoy className="h-4 w-4 shrink-0 text-forest-700" aria-hidden="true" />
              <span>Help &amp; Guides</span>
            </Link>
          )}
        </div>
      </Card>

      {/* Main two-column section: Upcoming Activities & Recent Administrative Updates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader
            title="Upcoming Activities"
            subtitle="Worship services, prayer meetings, and scheduled gatherings."
            action={
              can('can_access_operations') ? (
                <Link
                  to="/operations"
                  className="inline-flex items-center gap-1 min-h-[44px] px-2 text-sm font-medium text-forest-800 hover:underline"
                >
                  <span>View all</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null
            }
          />

          {upcomingEvents.length === 0 ? (
            <EmptyState
              title="No upcoming activities scheduled"
              description="Create a worship service, prayer meeting, or gathering in Operations."
              icon={<CalendarDays className="h-6 w-6" />}
            />
          ) : (
            <div className="space-y-3">
              {upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-cream-300 bg-cream-50 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-sm sm:text-base text-ink-900 truncate">
                        {ev.title}
                      </p>
                      <Badge tone="forest">
                        {EVENT_CATEGORY_LABELS[ev.category] ?? ev.category}
                      </Badge>
                    </div>
                    <p className="text-xs sm:text-sm text-ink-600 mt-1 tabular-nums">
                      {formatDatePH(ev.event_date)} · {formatTime12h(ev.start_time)}
                      {ev.venue ? ` · ${ev.venue}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Recent Administrative Activities"
            subtitle="Summary of recent member, official record, and event updates."
          />

          {!summary?.recent_activities || summary.recent_activities.length === 0 ? (
            <EmptyState
              title="No recent administrative updates"
              description="New member registrations, official records, and scheduled events will appear here."
            />
          ) : (
            <ul className="divide-y divide-cream-300">
              {summary.recent_activities.map((item) => (
                <li key={`${item.kind}-${item.id}`} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink-900">{item.title}</p>
                      <p className="text-xs text-ink-600 mt-0.5">{item.subtitle}</p>
                    </div>
                    <span className="text-xs text-ink-500 shrink-0 tabular-nums">
                      {formatDateTimePH(item.occurred_at)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Announcements */}
      <AnnouncementsSection
        announcements={announcements}
        onChanged={() => void loadDashboard()}
      />
    </div>
  );
}
