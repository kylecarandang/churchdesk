import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, type BadgeTone } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingState } from '../../components/common/LoadingState';
import {
  formatDatePH,
  formatTime12h,
  getCurrentMonthYearPH,
  getTodayPH,
} from '../../lib/format';
import { SYNC_COMPLETED_EVENT } from '../../lib/offlineDb';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import type { ChurchEvent, EventStatus } from '../../types/database';
import { EVENT_CATEGORY_LABEL, fetchEventsForMonth } from './eventsService';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_TONE: Record<EventStatus, BadgeTone> = {
  scheduled: 'forest',
  completed: 'success',
  postponed: 'warning',
  cancelled: 'danger',
};

export function MonthScheduleView({
  churchId,
  canManage,
  onAddForDate,
  onEditEvent,
  onDeleteEvent,
  refreshSignal,
}: {
  churchId: string;
  canManage: boolean;
  onAddForDate: (dateStr: string) => void;
  onEditEvent: (ev: ChurchEvent) => void;
  onDeleteEvent: (ev: ChurchEvent) => void;
  refreshSignal: number;
}) {
  const initial = getCurrentMonthYearPH();
  const today = getTodayPH();

  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [selectedDate, setSelectedDate] = useState(today);
  const [events, setEvents] = useState<ChurchEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadMonth = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchEventsForMonth(churchId, year, month);
      setEvents(data);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [churchId, year, month]);

  useEffect(() => {
    void loadMonth();
  }, [loadMonth, refreshSignal]);

  useEffect(() => {
    const onSynced = () => void loadMonth();
    window.addEventListener(SYNC_COMPLETED_EVENT, onSynced);
    return () => window.removeEventListener(SYNC_COMPLETED_EVENT, onSynced);
  }, [loadMonth]);

  const goPrevMonth = () => {
    const nextMonth = month === 1 ? 12 : month - 1;
    const nextYear = month === 1 ? year - 1 : year;
    setMonth(nextMonth);
    setYear(nextYear);
    setSelectedDate(`${nextYear}-${String(nextMonth).padStart(2, '0')}-01`);
  };

  const goNextMonth = () => {
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    setMonth(nextMonth);
    setYear(nextYear);
    setSelectedDate(`${nextYear}-${String(nextMonth).padStart(2, '0')}-01`);
  };

  const goToday = () => {
    const curr = getCurrentMonthYearPH();
    setYear(curr.year);
    setMonth(curr.month);
    setSelectedDate(getTodayPH());
  };

  const monthLabel = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, 1)));

  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const cells: Array<{ day: number | null; dateStr: string | null }> = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push({ day: null, dateStr: null });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, dateStr });
  }

  const selectedDayEvents = events.filter((ev) => ev.event_date === selectedDate);

  return (
    <div className="space-y-5">
      {/* Calendar Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h3 className="text-lg font-bold text-ink-900">{monthLabel}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={goPrevMonth}
            aria-label="Previous month"
            icon={<ChevronLeft className="h-4 w-4" />}
          >
            Prev
          </Button>
          <Button variant="secondary" size="sm" onClick={goToday}>
            Today
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={goNextMonth}
            aria-label="Next month"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {errorMsg ? (
        <p role="alert" className="text-sm text-red-700">
          {errorMsg}
        </p>
      ) : null}

      {loading ? (
        <LoadingState message="Loading church calendar..." />
      ) : (
        <div className="grid grid-cols-7 border-t border-l border-cream-300 rounded-xl overflow-hidden">
          {WEEKDAYS.map((dayName) => (
            <div
              key={dayName}
              className="bg-cream-100 border-r border-b border-cream-300 px-1 py-2 text-[11px] sm:text-xs font-semibold text-ink-700 text-center"
            >
              {dayName}
            </div>
          ))}
          {cells.map((cell, idx) => {
            const dayEvents = cell.dateStr
              ? events.filter((ev) => ev.event_date === cell.dateStr)
              : [];
            const isToday = cell.dateStr === today;
            const isSelected = cell.dateStr === selectedDate;

            if (!cell.day || !cell.dateStr) {
              return (
                <div
                  key={idx}
                  className="min-h-[54px] md:min-h-[96px] border-r border-b border-cream-300 bg-cream-50/70"
                />
              );
            }

            return (
              <div
                key={cell.dateStr}
                role="button"
                tabIndex={0}
                aria-label={`${formatDatePH(cell.dateStr)} (${dayEvents.length} events)`}
                aria-pressed={isSelected}
                onClick={() => setSelectedDate(cell.dateStr!)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedDate(cell.dateStr!);
                  }
                }}
                className={`min-h-[54px] md:min-h-[96px] border-r border-b border-cream-300 p-1 md:p-1.5 text-left transition-colors cursor-pointer flex flex-col ${
                  isSelected
                    ? 'bg-forest-50 ring-2 ring-inset ring-forest-700'
                    : 'bg-white hover:bg-cream-50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-xs font-semibold tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full ${
                      isToday
                        ? 'bg-forest-700 text-white'
                        : isSelected
                          ? 'text-forest-900 font-bold'
                          : 'text-ink-700'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {dayEvents.length > 0 ? (
                    <span className="md:hidden text-[10px] font-semibold text-forest-800 tabular-nums">
                      {dayEvents.length}
                    </span>
                  ) : null}
                </div>

                {/* Mobile: event dots */}
                {dayEvents.length > 0 ? (
                  <div className="flex md:hidden flex-wrap gap-1 mt-1.5 px-0.5">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <span
                        key={ev.id}
                        className="h-1.5 w-1.5 rounded-full bg-forest-700"
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                ) : null}

                {/* Desktop: event pills */}
                <div className="hidden md:block space-y-1 mt-1">
                  {dayEvents.slice(0, 2).map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDate(cell.dateStr!);
                      }}
                      className="w-full text-left rounded-md bg-forest-50 hover:bg-forest-100 border border-forest-200 px-1.5 py-0.5 text-[11px] leading-tight text-forest-900 cursor-pointer truncate"
                      title={`${ev.title} (${formatTime12h(ev.start_time)})`}
                    >
                      <span className="font-semibold tabular-nums">
                        {formatTime12h(ev.start_time)}
                      </span>{' '}
                      {ev.title}
                    </button>
                  ))}
                  {dayEvents.length > 2 ? (
                    <p className="text-[11px] text-ink-500 px-1">
                      +{dayEvents.length - 2} more
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Day Schedule Panel */}
      <div className="rounded-2xl border border-cream-300 bg-cream-50 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h4 className="font-semibold text-base text-ink-900">
              Schedule for {formatDatePH(selectedDate)}
            </h4>
            <p className="text-xs text-ink-600 tabular-nums">
              {selectedDayEvents.length === 0
                ? 'No activities scheduled on this day'
                : `${selectedDayEvents.length} ${
                    selectedDayEvents.length === 1 ? 'activity' : 'activities'
                  } scheduled`}
            </p>
          </div>
          {canManage ? (
            <Button
              size="sm"
              onClick={() => onAddForDate(selectedDate)}
              icon={<Plus className="h-4 w-4" />}
              className="shrink-0"
            >
              Add Event on This Date
            </Button>
          ) : null}
        </div>

        {selectedDayEvents.length === 0 ? (
          <EmptyState
            title="Open day on the calendar"
            description="Tap a highlighted date above to view its activities, or add a new event for this date."
            icon={<CalendarDays className="h-5 w-5" />}
          />
        ) : (
          <div className="space-y-2.5">
            {selectedDayEvents.map((ev) => (
              <article
                key={ev.id}
                className="rounded-xl border border-cream-300 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h5 className="font-semibold text-sm sm:text-base text-ink-900">
                      {ev.title}
                    </h5>
                    <Badge tone={STATUS_TONE[ev.status]} className="capitalize">
                      {ev.status}
                    </Badge>
                    <Badge tone="neutral">{EVENT_CATEGORY_LABEL[ev.category]}</Badge>
                  </div>
                  <p className="text-xs sm:text-sm text-ink-600 tabular-nums">
                    {formatTime12h(ev.start_time)}
                    {ev.end_time ? ` – ${formatTime12h(ev.end_time)}` : ''}
                    {ev.venue ? ` · ${ev.venue}` : ''}
                    {ev.coordinator_name ? ` · Coordinator: ${ev.coordinator_name}` : ''}
                  </p>
                </div>

                {canManage ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onEditEvent(ev)}
                      icon={<Pencil className="h-4 w-4" />}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDeleteEvent(ev)}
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
        )}
      </div>
    </div>
  );
}
