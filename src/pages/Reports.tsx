import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, Info, Lock, Printer } from 'lucide-react';
import { AccessRestricted } from '../components/common/AccessRestricted';
import { Button } from '../components/common/Button';
import { Card, CardHeader } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorAlert } from '../components/common/ErrorAlert';
import { LoadingState } from '../components/common/LoadingState';
import { SelectInput } from '../components/forms/SelectInput';
import { TextInput } from '../components/forms/TextInput';
import { EVENT_CATEGORY_LABEL } from '../features/events/eventsService';
import { useAuth } from '../hooks/useAuth';
import { exportToCsv } from '../lib/csv';
import {
  calculateFinancialSummary,
  calculateMonthlyYearlyBreakdown,
} from '../lib/finance';
import {
  formatDatePH,
  formatPHP,
  formatTime12h,
  getCurrentMonthYearPH,
  getPeriodDateRange,
  getTodayPH,
} from '../lib/format';
import { getFriendlyErrorMessage, getSupabase } from '../lib/supabase';
import type {
  ChurchEvent,
  FinancialTransaction,
  Member,
  OfficialRecord,
  PeriodPreset,
  VolunteerAssignment,
} from '../types/database';

type ReportKind =
  | 'member_directory'
  | 'official_records'
  | 'finance_income'
  | 'finance_expenses'
  | 'finance_yearly'
  | 'finance_transactions'
  | 'events_upcoming'
  | 'events_past'
  | 'volunteers';

export default function Reports() {
  const { activeChurch, can } = useAuth();
  const canViewReports = can('can_view_reports');
  const canAdmin = can('can_access_admin');
  const canFinance = can('can_access_finance');
  const canOperations = can('can_access_operations');

  const defaultReport: ReportKind = canAdmin
    ? 'member_directory'
    : canOperations
      ? 'events_upcoming'
      : 'finance_income';

  const [reportKind, setReportKind] = useState<ReportKind>(defaultReport);
  const [preset, setPreset] = useState<PeriodPreset>('current_month');
  const today = getTodayPH();
  const [customStart, setCustomStart] = useState(`${today.slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState(today);
  const currentYear = getCurrentMonthYearPH().year;
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const dateRange = getPeriodDateRange(preset, customStart, customEnd);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [members, setMembers] = useState<Member[]>([]);
  const [officialRecords, setOfficialRecords] = useState<OfficialRecord[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [events, setEvents] = useState<ChurchEvent[]>([]);
  const [volunteers, setVolunteers] = useState<VolunteerAssignment[]>([]);

  const isFinanceReport = reportKind.startsWith('finance_');
  const isAdminReport = reportKind === 'member_directory' || reportKind === 'official_records';
  const isOperationsReport =
    reportKind === 'events_upcoming' ||
    reportKind === 'events_past' ||
    reportKind === 'volunteers';

  const isAuthorizedForSelected =
    (isAdminReport && canAdmin) ||
    (isFinanceReport && canFinance) ||
    (isOperationsReport && canOperations);

  const loadReport = useCallback(async () => {
    if (!activeChurch || !canViewReports || !isAuthorizedForSelected) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const sb = getSupabase();

      if (reportKind === 'member_directory') {
        const { data, error } = await sb
          .from('members')
          .select('*')
          .eq('church_id', activeChurch.id)
          .order('last_name', { ascending: true })
          .order('first_name', { ascending: true })
          .limit(1000);
        if (error) throw error;
        setMembers((data ?? []) as Member[]);
      } else if (reportKind === 'official_records') {
        const { data, error } = await sb
          .from('official_records')
          .select('*')
          .eq('church_id', activeChurch.id)
          .order('event_date', { ascending: false })
          .limit(1000);
        if (error) throw error;
        setOfficialRecords((data ?? []) as OfficialRecord[]);
      } else if (isFinanceReport) {
        const start =
          reportKind === 'finance_yearly' ? `${selectedYear}-01-01` : dateRange.startDate;
        const end =
          reportKind === 'finance_yearly' ? `${selectedYear}-12-31` : dateRange.endDate;

        const { data, error } = await sb
          .from('financial_transactions')
          .select('*')
          .eq('church_id', activeChurch.id)
          .gte('transaction_date', start)
          .lte('transaction_date', end)
          .order('transaction_date', { ascending: false })
          .limit(1500);
        if (error) throw error;
        setTransactions((data ?? []) as FinancialTransaction[]);
      } else if (reportKind === 'events_upcoming' || reportKind === 'events_past') {
        let query = sb
          .from('events')
          .select('*')
          .eq('church_id', activeChurch.id);

        if (reportKind === 'events_upcoming') {
          query = query.gte('event_date', today).order('event_date', { ascending: true });
        } else {
          query = query.lt('event_date', today).order('event_date', { ascending: false });
        }

        const { data, error } = await query.limit(500);
        if (error) throw error;
        setEvents((data ?? []) as ChurchEvent[]);
      } else if (reportKind === 'volunteers') {
        const { data, error } = await sb
          .from('volunteer_assignments')
          .select('*, event:events(id, title, event_date)')
          .eq('church_id', activeChurch.id)
          .order('assignment_date', { ascending: false })
          .limit(500);
        if (error) throw error;
        setVolunteers((data ?? []) as VolunteerAssignment[]);
      }
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to generate report.'));
    } finally {
      setLoading(false);
    }
  }, [
    activeChurch,
    canViewReports,
    isAuthorizedForSelected,
    reportKind,
    isFinanceReport,
    selectedYear,
    dateRange.startDate,
    dateRange.endDate,
    today,
  ]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  if (!canViewReports) {
    return <AccessRestricted sectionName="Reports" />;
  }

  const handleExportCsv = () => {
    if (!activeChurch || !isAuthorizedForSelected) return;
    const churchHeader = [`Church: ${activeChurch.name}`, `Generated: ${formatDatePH(today)}`];

    if (reportKind === 'member_directory') {
      exportToCsv(
        `churchdesk-members-${today}`,
        ['Last Name', 'First Name', 'Status', 'Contact Number', 'Email', 'Ministry', 'Date Registered'],
        members.map((m) => [
          m.last_name,
          m.first_name,
          m.membership_status,
          m.contact_number ?? '',
          m.email ?? '',
          m.ministry_department ?? '',
          m.date_registered,
        ]),
        [...churchHeader, 'Report: Member Directory']
      );
      return;
    }

    if (reportKind === 'official_records') {
      exportToCsv(
        `churchdesk-official-records-${today}`,
        ['Type', 'Person(s) Involved', 'Date', 'Reference #', 'Officiant', 'Location'],
        officialRecords.map((r) => [
          r.record_type,
          r.person_involved,
          r.event_date,
          r.reference_number ?? '',
          r.officiant ?? '',
          r.location ?? '',
        ]),
        [...churchHeader, 'Report: Official Church Records (Internal Registry Only)']
      );
      return;
    }

    if (reportKind === 'finance_income' || reportKind === 'finance_expenses') {
      const summary = calculateFinancialSummary(transactions);
      const rows =
        reportKind === 'finance_income' ? summary.incomeByCategory : summary.expenseByCategory;
      exportToCsv(
        `churchdesk-${reportKind}-${today}`,
        ['Category', 'Entries', 'Total (PHP)'],
        rows.map((r) => [r.category, r.count, r.total.toFixed(2)]),
        [
          ...churchHeader,
          `Report: ${reportKind === 'finance_income' ? 'Income Summary' : 'Expense Summary'}`,
          `Period: ${dateRange.label}`,
        ]
      );
      return;
    }

    if (reportKind === 'finance_yearly') {
      const monthly = calculateMonthlyYearlyBreakdown(transactions, selectedYear);
      exportToCsv(
        `churchdesk-yearly-finance-${selectedYear}`,
        ['Month', 'Income (PHP)', 'Expenses (PHP)', 'Net Activity (PHP)'],
        monthly.map((m) => [
          m.monthLabel,
          m.income.toFixed(2),
          m.expenses.toFixed(2),
          m.netActivity.toFixed(2),
        ]),
        [...churchHeader, `Report: Yearly Financial Summary (${selectedYear})`]
      );
      return;
    }

    if (reportKind === 'finance_transactions') {
      exportToCsv(
        `churchdesk-transactions-${today}`,
        ['Date', 'Type', 'Category', 'Description', 'Reference #', 'Amount (PHP)'],
        transactions.map((t) => [
          t.transaction_date,
          t.transaction_type,
          t.category,
          t.description,
          t.reference_number ?? '',
          Number(t.amount).toFixed(2),
        ]),
        [...churchHeader, 'Report: Financial Transaction History', `Period: ${dateRange.label}`]
      );
      return;
    }

    if (reportKind === 'events_upcoming' || reportKind === 'events_past') {
      exportToCsv(
        `churchdesk-${reportKind}-${today}`,
        ['Date', 'Start Time', 'Title', 'Category', 'Venue', 'Coordinator', 'Status'],
        events.map((ev) => [
          ev.event_date,
          ev.start_time,
          ev.title,
          EVENT_CATEGORY_LABEL[ev.category],
          ev.venue,
          ev.coordinator_name ?? '',
          ev.status,
        ]),
        [...churchHeader, `Report: ${reportKind === 'events_upcoming' ? 'Upcoming Events' : 'Past Events'}`]
      );
      return;
    }

    if (reportKind === 'volunteers') {
      exportToCsv(
        `churchdesk-volunteers-${today}`,
        ['Date', 'Volunteer', 'Role / Task', 'Ministry Team', 'Event', 'Status'],
        volunteers.map((v) => [
          v.assignment_date,
          v.volunteer_name,
          v.role_task,
          v.ministry_team,
          v.event?.title ?? '',
          v.status,
        ]),
        [...churchHeader, 'Report: Volunteer Assignments']
      );
    }
  };

  const financeSummary = calculateFinancialSummary(transactions);
  const yearlyRows = calculateMonthlyYearlyBreakdown(transactions, selectedYear);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between no-print">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink-900">Reports</h1>
          <p className="text-sm text-ink-600 mt-1">
            View, print, or export CSV summaries for authorized church sections.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => window.print()}
            disabled={!isAuthorizedForSelected || loading}
            icon={<Printer className="h-4 w-4" />}
          >
            Print Report
          </Button>
          <Button
            onClick={handleExportCsv}
            disabled={!isAuthorizedForSelected || loading}
            icon={<Download className="h-4 w-4" />}
          >
            Export CSV
          </Button>
        </div>
      </div>

      {/* Report Selector */}
      <Card className="no-print">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="report-select" className="block text-xs font-semibold text-ink-700 mb-1">
              Select Report
            </label>
            <SelectInput
              id="report-select"
              value={reportKind}
              onChange={(e) => setReportKind(e.target.value as ReportKind)}
            >
              {canAdmin ? (
                <optgroup label="Administrative Reports">
                  <option value="member_directory">Member Directory</option>
                  <option value="official_records">Official Records List</option>
                </optgroup>
              ) : null}

              {canFinance ? (
                <optgroup label="Finance Reports (Authorized Only)">
                  <option value="finance_income">Income Summary</option>
                  <option value="finance_expenses">Expense Summary</option>
                  <option value="finance_yearly">Yearly Financial Summary</option>
                  <option value="finance_transactions">Transaction History</option>
                </optgroup>
              ) : null}

              {canOperations ? (
                <optgroup label="Operations Reports">
                  <option value="events_upcoming">Upcoming Events</option>
                  <option value="events_past">Past Events</option>
                  <option value="volunteers">Volunteer Assignments</option>
                </optgroup>
              ) : null}
            </SelectInput>
          </div>

          {isFinanceReport && reportKind !== 'finance_yearly' ? (
            <>
              <div>
                <label htmlFor="rep-period" className="block text-xs font-semibold text-ink-700 mb-1">
                  Period
                </label>
                <SelectInput
                  id="rep-period"
                  value={preset}
                  onChange={(e) => setPreset(e.target.value as PeriodPreset)}
                >
                  <option value="current_month">Current Month</option>
                  <option value="previous_month">Previous Month</option>
                  <option value="current_year">Current Year</option>
                  <option value="custom">Custom Range</option>
                </SelectInput>
              </div>
              {preset === 'custom' ? (
                <div className="grid grid-cols-2 gap-2">
                  <TextInput
                    type="date"
                    aria-label="Report start date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                  />
                  <TextInput
                    type="date"
                    aria-label="Report end date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                  />
                </div>
              ) : null}
            </>
          ) : null}

          {reportKind === 'finance_yearly' ? (
            <div>
              <label htmlFor="rep-year" className="block text-xs font-semibold text-ink-700 mb-1">
                Year
              </label>
              <SelectInput
                id="rep-year"
                value={String(selectedYear)}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
              >
                {[currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </SelectInput>
            </div>
          ) : null}
        </div>
      </Card>

      {/* Print Header */}
      <div className="hidden print-only mb-4 border-b border-gray-300 pb-3">
        <p className="text-lg font-bold">{activeChurch?.name}</p>
        <p className="text-sm text-gray-700">
          ChurchDesk Report · Generated on {formatDatePH(today)} (Asia/Manila)
        </p>
      </div>

      {!isAuthorizedForSelected ? (
        <AccessRestricted sectionName="This Report" />
      ) : errorMsg ? (
        <ErrorAlert message={errorMsg} onRetry={() => void loadReport()} />
      ) : loading ? (
        <LoadingState message="Preparing report..." />
      ) : (
        <Card>
          {reportKind === 'member_directory' && (
            <>
              <CardHeader
                title="Member Directory"
                subtitle={`${members.length} member records`}
              />
              {members.length === 0 ? (
                <EmptyState title="No members recorded" description="Add members in Administrative to include them in this report." icon={<BarChart3 className="h-6 w-6" />} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-cream-300 text-xs font-semibold uppercase text-ink-600">
                        <th className="py-2.5 px-3">Name</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Contact</th>
                        <th className="py-2.5 px-3">Ministry</th>
                        <th className="py-2.5 px-3">Registered</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cream-200">
                      {members.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2.5 px-3 font-medium">
                            {m.last_name}, {m.first_name}
                          </td>
                          <td className="py-2.5 px-3 capitalize">{m.membership_status}</td>
                          <td className="py-2.5 px-3 tabular-nums">{m.contact_number || '—'}</td>
                          <td className="py-2.5 px-3">{m.ministry_department || '—'}</td>
                          <td className="py-2.5 px-3 tabular-nums">{formatDatePH(m.date_registered)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {reportKind === 'official_records' && (
            <>
              <CardHeader
                title="Official Church Records List"
                subtitle="Internal church registry (non-legal certificates)"
              />
              {officialRecords.length === 0 ? (
                <EmptyState title="No official records" description="Baptism, wedding, and funeral records will appear here." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-cream-300 text-xs font-semibold uppercase text-ink-600">
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Person(s) Involved</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Reference #</th>
                        <th className="py-2.5 px-3">Officiant</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cream-200">
                      {officialRecords.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 px-3 capitalize">{r.record_type}</td>
                          <td className="py-2.5 px-3 font-medium">{r.person_involved}</td>
                          <td className="py-2.5 px-3 tabular-nums">{formatDatePH(r.event_date)}</td>
                          <td className="py-2.5 px-3 tabular-nums">{r.reference_number || '—'}</td>
                          <td className="py-2.5 px-3">{r.officiant || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {(reportKind === 'finance_income' || reportKind === 'finance_expenses') && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-medium text-gold-700">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restricted Financial Report · {dateRange.label}</span>
              </div>
              <CardHeader
                title={
                  reportKind === 'finance_income'
                    ? 'Income Summary by Category'
                    : 'Expense Summary by Category'
                }
                subtitle={`Total: ${formatPHP(
                  reportKind === 'finance_income'
                    ? financeSummary.totalIncome
                    : financeSummary.totalExpenses
                )}`}
              />
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-cream-300 text-xs font-semibold uppercase text-ink-600">
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3 text-right">Entries</th>
                      <th className="py-2.5 px-3 text-right">Total (PHP)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-200">
                    {(reportKind === 'finance_income'
                      ? financeSummary.incomeByCategory
                      : financeSummary.expenseByCategory
                    ).map((row) => (
                      <tr key={row.category}>
                        <td className="py-2.5 px-3 font-medium">{row.category}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums">{row.count}</td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                          {formatPHP(row.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {reportKind === 'finance_yearly' && (
            <div className="space-y-4">
              <CardHeader
                title={`Yearly Financial Summary (${selectedYear})`}
                subtitle={`Total Income: ${formatPHP(financeSummary.totalIncome)} · Total Expenses: ${formatPHP(financeSummary.totalExpenses)} · Net Activity: ${formatPHP(financeSummary.netActivity)}`}
              />
              <div className="rounded-xl border border-gold-200 bg-gold-50 p-3 text-xs text-ink-800 flex items-start gap-2">
                <Info className="h-4 w-4 text-gold-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Net financial activity equals Income minus Expenses for each month and does not represent reconciled bank balances.
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-cream-300 text-xs font-semibold uppercase text-ink-600">
                      <th className="py-2.5 px-3">Month</th>
                      <th className="py-2.5 px-3 text-right">Income</th>
                      <th className="py-2.5 px-3 text-right">Expenses</th>
                      <th className="py-2.5 px-3 text-right">Net Activity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-200 tabular-nums">
                    {yearlyRows.map((r) => (
                      <tr key={r.month}>
                        <td className="py-2.5 px-3 font-medium">{r.monthLabel}</td>
                        <td className="py-2.5 px-3 text-right text-forest-800">
                          {formatPHP(r.income)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-red-800">
                          {formatPHP(r.expenses)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold">
                          {formatPHP(r.netActivity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {reportKind === 'finance_transactions' && (
            <div className="space-y-4">
              <CardHeader
                title="Financial Transaction History"
                subtitle={`${dateRange.label} · ${transactions.length} transactions`}
              />
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-cream-300 text-xs font-semibold uppercase text-ink-600">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-200">
                    {transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                          {formatDatePH(t.transaction_date)}
                        </td>
                        <td className="py-2.5 px-3 capitalize">{t.transaction_type}</td>
                        <td className="py-2.5 px-3">{t.category}</td>
                        <td className="py-2.5 px-3">{t.description}</td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap">
                          {formatPHP(t.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(reportKind === 'events_upcoming' || reportKind === 'events_past') && (
            <>
              <CardHeader
                title={
                  reportKind === 'events_upcoming'
                    ? 'Upcoming Church Events'
                    : 'Past Church Events'
                }
                subtitle={`${events.length} scheduled records`}
              />
              {events.length === 0 ? (
                <EmptyState title="No events in this report" description="Events scheduled in Operations will appear here." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-cream-300 text-xs font-semibold uppercase text-ink-600">
                        <th className="py-2.5 px-3">Date &amp; Time</th>
                        <th className="py-2.5 px-3">Event</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Venue</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cream-200">
                      {events.map((ev) => (
                        <tr key={ev.id}>
                          <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                            {formatDatePH(ev.event_date)} · {formatTime12h(ev.start_time)}
                          </td>
                          <td className="py-2.5 px-3 font-medium">{ev.title}</td>
                          <td className="py-2.5 px-3">{EVENT_CATEGORY_LABEL[ev.category]}</td>
                          <td className="py-2.5 px-3">{ev.venue || '—'}</td>
                          <td className="py-2.5 px-3 capitalize">{ev.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {reportKind === 'volunteers' && (
            <>
              <CardHeader
                title="Volunteer Assignments Roster"
                subtitle={`${volunteers.length} assignment records`}
              />
              {volunteers.length === 0 ? (
                <EmptyState title="No volunteer assignments" description="Assign volunteers in Operations to view them here." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-cream-300 text-xs font-semibold uppercase text-ink-600">
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Volunteer</th>
                        <th className="py-2.5 px-3">Role / Task</th>
                        <th className="py-2.5 px-3">Ministry Team</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cream-200">
                      {volunteers.map((v) => (
                        <tr key={v.id}>
                          <td className="py-2.5 px-3 tabular-nums">
                            {formatDatePH(v.assignment_date)}
                          </td>
                          <td className="py-2.5 px-3 font-medium">{v.volunteer_name}</td>
                          <td className="py-2.5 px-3">{v.role_task}</td>
                          <td className="py-2.5 px-3">{v.ministry_team}</td>
                          <td className="py-2.5 px-3 capitalize">{v.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </Card>
      )}
    </div>
  );
}
