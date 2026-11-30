import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorAlert } from '../../components/common/ErrorAlert';
import { LoadingState } from '../../components/common/LoadingState';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { SelectInput } from '../../components/forms/SelectInput';
import { TextInput } from '../../components/forms/TextInput';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { ALL_BUDGET_CATEGORIES } from '../../lib/finance';
import { formatPHP, getCurrentMonthYearPH } from '../../lib/format';
import { isQueuedOffline, SYNC_COMPLETED_EVENT } from '../../lib/offlineDb';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import { validatePositiveAmount } from '../../lib/utils';
import type { Budget, FinancialTransaction } from '../../types/database';
import {
  deleteBudget,
  fetchBudgets,
  fetchTransactionsForPeriod,
  saveBudget,
} from './financeService';

const MONTH_OPTIONS = [
  { value: '', label: 'Annual (Whole Year)' },
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

export function BudgetsTab({ canManage }: { canManage: boolean }) {
  const { activeChurch, user } = useAuth();
  const { showToast } = useToast();

  const currentYear = getCurrentMonthYearPH().year;
  const [year, setYear] = useState(currentYear);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [expenses, setExpenses] = useState<FinancialTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [category, setCategory] = useState<string>(ALL_BUDGET_CATEGORIES[0]);
  const [periodMonth, setPeriodMonth] = useState<string>('');
  const [allocatedAmount, setAllocatedAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Budget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!activeChurch) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [budgetList, expenseList] = await Promise.all([
        fetchBudgets(activeChurch.id, year),
        fetchTransactionsForPeriod({
          churchId: activeChurch.id,
          startDate: `${year}-01-01`,
          endDate: `${year}-12-31`,
          transactionType: 'expense',
        }),
      ]);
      setBudgets(budgetList);
      setExpenses(expenseList);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to load budgets.'));
    } finally {
      setLoading(false);
    }
  }, [activeChurch, year]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onSynced = () => void loadData();
    window.addEventListener(SYNC_COMPLETED_EVENT, onSynced);
    return () => window.removeEventListener(SYNC_COMPLETED_EVENT, onSynced);
  }, [loadData]);

  const computeActualSpent = (budget: Budget): number => {
    let total = 0;
    for (const tx of expenses) {
      if (tx.category !== budget.category) continue;
      if (budget.period_month !== null) {
        const txMonth = Number(tx.transaction_date.slice(5, 7));
        if (txMonth !== budget.period_month) continue;
      }
      total += Number(tx.amount);
    }
    return Math.round(total * 100) / 100;
  };

  const openCreate = () => {
    setEditing(null);
    setCategory(ALL_BUDGET_CATEGORIES[0]);
    setPeriodMonth('');
    setAllocatedAmount('');
    setNotes('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (b: Budget) => {
    setEditing(b);
    setCategory(b.category);
    setPeriodMonth(b.period_month === null ? '' : String(b.period_month));
    setAllocatedAmount(String(b.allocated_amount));
    setNotes(b.notes ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeChurch || !user) return;
    setFormError(null);

    const check = validatePositiveAmount(allocatedAmount);
    if (!check.valid) {
      setFormError(check.error ?? 'Please enter a positive budget amount.');
      return;
    }

    setSaving(true);
    try {
      const saved = await saveBudget(activeChurch.id, user.id, {
        id: editing?.id,
        category,
        period_year: year,
        period_month: periodMonth ? Number(periodMonth) : null,
        allocated_amount: check.value,
        notes: notes || null,
      });
      showToast(
        isQueuedOffline(saved) ? 'info' : 'success',
        isQueuedOffline(saved) ? 'Budget saved offline' : 'Budget saved',
        isQueuedOffline(saved) ? 'Will sync automatically when online.' : undefined
      );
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
      const res = await deleteBudget(deleteTarget.id, {
        userId: user.id,
        churchId: activeChurch.id,
        label: deleteTarget.category,
      });
      showToast(
        res.queued ? 'info' : 'success',
        res.queued ? 'Delete queued offline' : 'Budget removed',
        res.queued ? 'Will sync when internet returns.' : undefined
      );
      setDeleteTarget(null);
      await loadData();
    } catch (error) {
      showToast('error', 'Unable to delete budget', getFriendlyErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title={`Ministry & Expense Budgets (${year})`}
          subtitle="Compare planned expense allocations with actual recorded spending."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <SelectInput
                aria-label="Budget year"
                value={String(year)}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-28"
              >
                {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </SelectInput>

              {canManage ? (
                <Button onClick={openCreate} icon={<Plus className="h-4 w-4" />}>
                  Add Budget
                </Button>
              ) : null}
            </div>
          }
        />

        {errorMsg ? <ErrorAlert message={errorMsg} onRetry={() => void loadData()} /> : null}

        {loading ? (
          <LoadingState message="Loading budgets..." />
        ) : budgets.length === 0 ? (
          <EmptyState
            title={`No budgets set for ${year}`}
            description="Set monthly or annual expense allocations to monitor church stewardship."
            icon={<PiggyBank className="h-6 w-6" />}
          />
        ) : (
          <div className="space-y-3">
            {budgets.map((b) => {
              const allocated = Number(b.allocated_amount);
              const spent = computeActualSpent(b);
              const remaining = Math.round((allocated - spent) * 100) / 100;
              const pct = allocated > 0 ? Math.min(100, Math.round((spent / allocated) * 100)) : 0;
              const overBudget = spent > allocated;
              const monthLabel =
                b.period_month === null
                  ? `Annual ${b.period_year}`
                  : `${MONTH_OPTIONS.find((m) => m.value === String(b.period_month))?.label ?? ''} ${b.period_year}`;

              return (
                <article
                  key={b.id}
                  className="rounded-xl border border-cream-300 bg-cream-50 p-4 space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-base text-ink-900">{b.category}</h3>
                        <Badge tone="neutral">{monthLabel}</Badge>
                        {overBudget ? <Badge tone="danger">Over Budget</Badge> : null}
                      </div>
                      {b.notes ? <p className="text-xs text-ink-600 mt-1">{b.notes}</p> : null}
                    </div>

                    {canManage ? (
                      <div className="flex items-center gap-1 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => openEdit(b)}
                          aria-label={`Edit budget ${b.category}`}
                          className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-ink-700 hover:bg-cream-200 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(b)}
                          aria-label={`Delete budget ${b.category}`}
                          className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : null}
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-cream-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        overBudget ? 'bg-red-600' : 'bg-forest-700'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs sm:text-sm tabular-nums">
                    <div>
                      <span className="text-ink-500 block">Allocated</span>
                      <span className="font-semibold text-ink-900">{formatPHP(allocated)}</span>
                    </div>
                    <div>
                      <span className="text-ink-500 block">Actual Spent</span>
                      <span className="font-semibold text-ink-900">{formatPHP(spent)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-ink-500 block">Remaining</span>
                      <span
                        className={`font-semibold ${
                          overBudget ? 'text-red-700' : 'text-forest-800'
                        }`}
                      >
                        {formatPHP(remaining)}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Budget Allocation' : 'Add Budget Allocation'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="budget-form" loading={saving}>
              Save Changes
            </Button>
          </>
        }
      >
        <form id="budget-form" onSubmit={handleSave} className="space-y-4">
          {formError ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {formError}
            </div>
          ) : null}

          <FormField id="budget-category" label="Expense Category" required>
            <SelectInput
              id="budget-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {ALL_BUDGET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField id="budget-month" label="Budget Period" required>
            <SelectInput
              id="budget-month"
              value={periodMonth}
              onChange={(e) => setPeriodMonth(e.target.value)}
            >
              {MONTH_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} ({year})
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField id="budget-amount" label="Allocated Amount (PHP ₱)" required hint="Example: 15000.00">
            <TextInput
              id="budget-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              value={allocatedAmount}
              onChange={(e) => setAllocatedAmount(e.target.value)}
              className="tabular-nums"
              required
            />
          </FormField>

          <FormField id="budget-notes" label="Notes (Optional)">
            <TextInput
              id="budget-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note"
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Budget"
        message={`Are you sure you want to delete the budget for ${deleteTarget?.category ?? ''}?`}
        confirmLabel="Delete Budget"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
