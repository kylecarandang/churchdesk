import { useCallback, useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorAlert } from '../../components/common/ErrorAlert';
import { LoadingState } from '../../components/common/LoadingState';
import { useAuth } from '../../hooks/useAuth';
import { formatDatePH, formatTime12h } from '../../lib/format';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import type { ChurchEvent } from '../../types/database';
import { EVENT_CATEGORY_OPTIONS, fetchUpcomingEventsSimple } from './eventsService';

export function SchedulesTab() {
  const { activeChurch } = useAuth();
  const [events, setEvents] = useState<ChurchEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!activeChurch) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchUpcomingEventsSimple(activeChurch.id);
      setEvents(data);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to load church schedules.'));
    } finally {
      setLoading(false);
    }
  }, [activeChurch]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) return <LoadingState message="Loading church schedules..." />;
  if (errorMsg) return <ErrorAlert message={errorMsg} onRetry={() => void loadData()} />;

  if (events.length === 0) {
    return (
      <Card>
        <EmptyState
          title="No upcoming scheduled activities"
          description="Events you create in the Events tab will be organized by activity type here."
          icon={<CalendarClock className="h-6 w-6" />}
        />
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {EVENT_CATEGORY_OPTIONS.map((cat) => {
        const list = events.filter((e) => e.category === cat.value);
        if (list.length === 0) return null;

        return (
          <Card key={cat.value}>
            <CardHeader
              title={cat.label}
              subtitle={`${list.length} upcoming ${list.length === 1 ? 'activity' : 'activities'}`}
            />
            <div className="space-y-2.5">
              {list.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-cream-300 bg-cream-50 p-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-ink-900">{ev.title}</p>
                    <p className="text-xs text-ink-600 mt-0.5 tabular-nums">
                      {formatDatePH(ev.event_date)} · {formatTime12h(ev.start_time)}
                      {ev.venue ? ` · ${ev.venue}` : ''}
                    </p>
                  </div>
                  <Badge tone="forest" className="capitalize shrink-0">
                    {ev.status}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
