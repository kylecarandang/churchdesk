import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { LoadingState } from '../../components/common/LoadingState';
import { formatTime12h, getCurrentMonthYearPH, getTodayPH } from '../../lib/format';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import type { ChurchEvent } from '../../types/database';
import { fetchEventsForMonth } from './eventsService';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function MonthScheduleView({
  churchId,
  onSelectEvent,
}: {
  churchId: string;
  onSelectEvent: (ev: ChurchEvent) => void;
}) {
  const initial = getCurrentMonthYearPH();
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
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
  }, [loadMonth]);

  const goPrevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const monthLabel = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, 1)));

  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const today = getTodayPH();

  const cells: Array<{ day: number | null; dateStr: string | null }> = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push({ day: null, dateStr: null });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, dateStr });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base sm:text-lg font-semibold text-ink-900">{monthLabel}</h3>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={goPrevMonth}
            aria-label="Previous month"
            icon={<ChevronLeft className="h-4 w-4" />}
          >
            Prev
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
        <LoadingState message="Loading monthly schedule..." />
      ) : (
        <div className="grid grid-cols-7 border-t border-l border-cream-300 rounded-xl overflow-hidden">
          {WEEKDAYS.map((dayName) => (
            <div
              key={dayName}
              className="bg-cream-100 border-r border-b border-cream-300 px-2 py-2 text-xs font-semibold text-ink-700 text-center"
            >
              {dayName}
            </div>
          ))}
          {cells.map((cell, idx) => {
            const dayEvents = cell.dateStr
              ? events.filter((ev) => ev.event_date === cell.dateStr)
              : [];
            const isToday = cell.dateStr === today;

            return (
              <div
                key={idx}
                className={`min-h-[96px] border-r border-b border-cream-300 p-1.5 ${
                  cell.day ? 'bg-white' : 'bg-cream-50/70'
                }`}
              >
                {cell.day ? (
                  <>
                    <div
                      className={`text-xs font-semibold tabular-nums mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full ${
                        isToday ? 'bg-forest-700 text-white' : 'text-ink-700'
                      }`}
                    >
                      {cell.day}
                    </div>
                    <div className="space-y-1">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => onSelectEvent(ev)}
                          className="w-full text-left rounded-md bg-forest-50 hover:bg-forest-100 border border-forest-200 px-1.5 py-1 text-[11px] leading-tight text-forest-900 cursor-pointer truncate"
                          title={`${ev.title} (${formatTime12h(ev.start_time)})`}
                        >
                          <span className="font-semibold tabular-nums">
                            {formatTime12h(ev.start_time)}
                          </span>{' '}
                          {ev.title}
                        </button>
                      ))}
                      {dayEvents.length > 3 ? (
                        <p className="text-[11px] text-ink-500 px-1">
                          +{dayEvents.length - 3} more
                        </p>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
