import { ArrowDownLeft, ArrowUpRight, Info, Plus, Scale } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { calculateFinancialSummary } from '../../lib/finance';
import { formatDatePH, formatPHP } from '../../lib/format';
import type { DateRange, FinancialTransaction } from '../../types/database';

export function FinanceOverviewTab({
  transactions,
  dateRange,
  canManage,
  onQuickRecord,
}: {
  transactions: FinancialTransaction[];
  dateRange: DateRange;
  canManage: boolean;
  onQuickRecord: (type: 'income' | 'expense') => void;
}) {
  const summary = calculateFinancialSummary(transactions);
  const recent = transactions.slice(0, 8);

  return (
    <div className="space-y-5">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
        <Card className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-ink-600">Total Income ({dateRange.label})</p>
            <p className="text-2xl font-bold text-forest-800 mt-1 tabular-nums">
              {formatPHP(summary.totalIncome)}
            </p>
            <p className="text-xs text-ink-500 mt-1 tabular-nums">
              {summary.incomeCount} {summary.incomeCount === 1 ? 'entry' : 'entries'}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-forest-50 text-forest-700 flex items-center justify-center shrink-0">
            <ArrowDownLeft className="h-5 w-5" aria-hidden="true" />
          </div>
        </Card>

        <Card className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-ink-600">Total Expenses ({dateRange.label})</p>
            <p className="text-2xl font-bold text-red-800 mt-1 tabular-nums">
              {formatPHP(summary.totalExpenses)}
            </p>
            <p className="text-xs text-ink-500 mt-1 tabular-nums">
              {summary.expenseCount} {summary.expenseCount === 1 ? 'entry' : 'entries'}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
            <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
          </div>
        </Card>

        <Card className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-ink-600">Net Financial Activity</p>
            <p
              className={`text-2xl font-bold mt-1 tabular-nums ${
                summary.netActivity >= 0 ? 'text-ink-900' : 'text-red-800'
              }`}
            >
              {formatPHP(summary.netActivity)}
            </p>
            <p className="text-xs text-ink-500 mt-1">Income minus expenses for period</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-gold-50 text-gold-700 flex items-center justify-center shrink-0">
            <Scale className="h-5 w-5" aria-hidden="true" />
          </div>
        </Card>
      </div>

      {/* Accounting distinction notice */}
      <div className="rounded-xl border border-gold-200 bg-gold-50 px-4 py-3 text-xs sm:text-sm text-ink-800 flex items-start gap-2.5">
        <Info className="h-4 w-4 text-gold-700 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong>Accounting Note:</strong> Net financial activity shows Income minus Expenses for the selected date range. It does not automatically reflect actual cash-on-hand or bank balances unless opening balances are reconciled separately.
        </p>
      </div>

      {canManage ? (
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => onQuickRecord('income')} icon={<Plus className="h-4 w-4" />}>
            Record Income
          </Button>
          <Button
            variant="secondary"
            onClick={() => onQuickRecord('expense')}
            icon={<Plus className="h-4 w-4" />}
          >
            Add Expense
          </Button>
        </div>
      ) : null}

      {/* Category Summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader title="Income Summary by Category" subtitle={dateRange.label} />
          {summary.incomeByCategory.length === 0 ? (
            <EmptyState
              title="No income recorded"
              description="Tithes, offerings, and donations recorded for this period will be summarized here."
            />
          ) : (
            <ul className="divide-y divide-cream-200 text-sm">
              {summary.incomeByCategory.map((item) => (
                <li key={item.category} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-ink-900">{item.category}</p>
                    <p className="text-xs text-ink-500 tabular-nums">
                      {item.count} {item.count === 1 ? 'record' : 'records'}
                    </p>
                  </div>
                  <p className="font-semibold text-forest-800 tabular-nums">
                    {formatPHP(item.total)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Expense Summary by Category" subtitle={dateRange.label} />
          {summary.expenseByCategory.length === 0 ? (
            <EmptyState
              title="No expenses recorded"
              description="Church expenses recorded for this period will be summarized here."
            />
          ) : (
            <ul className="divide-y divide-cream-200 text-sm">
              {summary.expenseByCategory.map((item) => (
                <li key={item.category} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-ink-900">{item.category}</p>
                    <p className="text-xs text-ink-500 tabular-nums">
                      {item.count} {item.count === 1 ? 'record' : 'records'}
                    </p>
                  </div>
                  <p className="font-semibold text-red-800 tabular-nums">
                    {formatPHP(item.total)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader title="Recent Financial Transactions" subtitle={dateRange.label} />
        {recent.length === 0 ? (
          <EmptyState
            title="No transactions for this period"
            description="Select another period or record an income or expense entry."
          />
        ) : (
          <div className="space-y-2.5">
            {recent.map((tx) => (
              <div
                key={tx.id}
                className="rounded-xl border border-cream-300 bg-cream-50 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={tx.transaction_type === 'income' ? 'success' : 'danger'}>
                      {tx.transaction_type === 'income' ? 'Income' : 'Expense'}
                    </Badge>
                    <span className="font-semibold text-sm text-ink-900">{tx.category}</span>
                  </div>
                  <p className="text-sm text-ink-700 mt-1">{tx.description}</p>
                  <p className="text-xs text-ink-500 mt-0.5 tabular-nums">
                    {formatDatePH(tx.transaction_date)}
                    {tx.reference_number ? ` · Ref: ${tx.reference_number}` : ''}
                  </p>
                </div>
                <p
                  className={`text-base font-bold shrink-0 tabular-nums ${
                    tx.transaction_type === 'income' ? 'text-forest-800' : 'text-red-800'
                  }`}
                >
                  {tx.transaction_type === 'income' ? '+' : '-'}
                  {formatPHP(tx.amount)}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
