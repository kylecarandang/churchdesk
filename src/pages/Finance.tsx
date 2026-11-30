import { useCallback, useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Lock, PiggyBank, Wallet } from 'lucide-react';
import { AccessRestricted } from '../components/common/AccessRestricted';
import { Card } from '../components/common/Card';
import { ErrorAlert } from '../components/common/ErrorAlert';
import { LoadingState } from '../components/common/LoadingState';
import { Tabs, type TabOption } from '../components/common/Tabs';
import { SelectInput } from '../components/forms/SelectInput';
import { TextInput } from '../components/forms/TextInput';
import { BudgetsTab } from '../features/finance/BudgetsTab';
import { FinanceOverviewTab } from '../features/finance/FinanceOverviewTab';
import { TransactionsTab } from '../features/finance/TransactionsTab';
import { fetchTransactionsForPeriod } from '../features/finance/financeService';
import { useAuth } from '../hooks/useAuth';
import { getPeriodDateRange, getTodayPH } from '../lib/format';
import { SYNC_COMPLETED_EVENT } from '../lib/offlineDb';
import { getFriendlyErrorMessage } from '../lib/supabase';
import type { FinancialTransaction, PeriodPreset } from '../types/database';

type FinanceTab = 'overview' | 'income' | 'expenses' | 'budgets';

const FINANCE_TABS: TabOption<FinanceTab>[] = [
  { id: 'overview', label: 'Overview', icon: <Wallet className="h-4 w-4" /> },
  { id: 'income', label: 'Income & Offerings', icon: <ArrowDownLeft className="h-4 w-4" /> },
  { id: 'expenses', label: 'Expenses', icon: <ArrowUpRight className="h-4 w-4" /> },
  { id: 'budgets', label: 'Budgets', icon: <PiggyBank className="h-4 w-4" /> },
];

export default function Finance() {
  const { activeChurch, can } = useAuth();
  const canAccess = can('can_access_finance');
  const canManage = can('can_manage_finance');

  const [activeTab, setActiveTab] = useState<FinanceTab>('overview');
  const [quickNewType, setQuickNewType] = useState<'income' | 'expense' | null>(null);

  const [preset, setPreset] = useState<PeriodPreset>('current_month');
  const today = getTodayPH();
  const [customStart, setCustomStart] = useState(`${today.slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState(today);

  const dateRange = getPeriodDateRange(preset, customStart, customEnd);

  const [periodTransactions, setPeriodTransactions] = useState<FinancialTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadPeriodData = useCallback(async () => {
    if (!activeChurch || !canAccess) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchTransactionsForPeriod({
        churchId: activeChurch.id,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      });
      setPeriodTransactions(data);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to load financial summary.'));
    } finally {
      setLoading(false);
    }
  }, [activeChurch, canAccess, dateRange.startDate, dateRange.endDate]);

  useEffect(() => {
    void loadPeriodData();
  }, [loadPeriodData]);

  useEffect(() => {
    const onSynced = () => void loadPeriodData();
    window.addEventListener(SYNC_COMPLETED_EVENT, onSynced);
    return () => window.removeEventListener(SYNC_COMPLETED_EVENT, onSynced);
  }, [loadPeriodData]);

  if (!canAccess) {
    return (
      <AccessRestricted
        sectionName="Finance"
        description="Financial records, tithes, offerings, donations, and expenses are restricted to authorized Pastors, Administrators, and Treasurers."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-ink-900">Finance</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-gold-50 border border-gold-200 px-2.5 py-0.5 text-xs font-medium text-gold-700">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Restricted Section
            </span>
          </div>
          <p className="text-sm text-ink-600 mt-1">
            Dedicated stewardship ledger for tithes, offerings, donations, expenses, and budgets.
          </p>
        </div>
      </div>

      {/* Period Filter */}
      {activeTab !== 'budgets' ? (
        <Card className="p-3.5 sm:p-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="sm:w-56">
              <label htmlFor="fin-period-preset" className="block text-xs font-semibold text-ink-700 mb-1">
                Reporting Period
              </label>
              <SelectInput
                id="fin-period-preset"
                value={preset}
                onChange={(e) => setPreset(e.target.value as PeriodPreset)}
              >
                <option value="current_month">Current Month</option>
                <option value="previous_month">Previous Month</option>
                <option value="current_year">Current Year</option>
                <option value="custom">Custom Date Range</option>
              </SelectInput>
            </div>

            {preset === 'custom' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                <div>
                  <label htmlFor="fin-custom-start" className="block text-xs font-semibold text-ink-700 mb-1">
                    From Date
                  </label>
                  <TextInput
                    id="fin-custom-start"
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="fin-custom-end" className="block text-xs font-semibold text-ink-700 mb-1">
                    To Date
                  </label>
                  <TextInput
                    id="fin-custom-end"
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <p className="text-sm text-ink-600 sm:pb-2.5 tabular-nums">
                Showing: <strong className="text-ink-900">{dateRange.label}</strong>
              </p>
            )}
          </div>
        </Card>
      ) : null}

      <Tabs
        tabs={FINANCE_TABS}
        activeTab={activeTab}
        onChange={(tab) => {
          setQuickNewType(null);
          setActiveTab(tab);
        }}
        ariaLabel="Finance sections"
      />

      {errorMsg ? <ErrorAlert message={errorMsg} onRetry={() => void loadPeriodData()} /> : null}

      {activeTab === 'overview' ? (
        loading ? (
          <LoadingState message="Calculating financial summary..." />
        ) : (
          <FinanceOverviewTab
            transactions={periodTransactions}
            dateRange={dateRange}
            canManage={canManage}
            onQuickRecord={(type) => {
              setQuickNewType(type);
              setActiveTab(type === 'income' ? 'income' : 'expenses');
            }}
          />
        )
      ) : activeTab === 'income' ? (
        <TransactionsTab
          transactionType="income"
          dateRange={dateRange}
          canManage={canManage}
          openNewSignal={quickNewType === 'income'}
          onDataChanged={() => void loadPeriodData()}
        />
      ) : activeTab === 'expenses' ? (
        <TransactionsTab
          transactionType="expense"
          dateRange={dateRange}
          canManage={canManage}
          openNewSignal={quickNewType === 'expense'}
          onDataChanged={() => void loadPeriodData()}
        />
      ) : (
        <BudgetsTab canManage={canManage} />
      )}
    </div>
  );
}
