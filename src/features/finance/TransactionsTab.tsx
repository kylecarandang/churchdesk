import { useCallback, useEffect, useState } from 'react';
import { FileCheck, Pencil, Plus, Search, Trash2, Wallet } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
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
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../../lib/finance';
import { formatDatePH, formatPHP } from '../../lib/format';
import { SYNC_COMPLETED_EVENT } from '../../lib/offlineDb';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import type { DateRange, FinancialTransaction, TransactionType } from '../../types/database';
import { getPrivateDocumentUrl } from '../documents/documentsService';
import {
  deleteTransaction,
  fetchTransactionsPaginated,
  TRANSACTIONS_PAGE_SIZE,
} from './financeService';
import { TransactionFormModal } from './TransactionFormModal';

export function TransactionsTab({
  transactionType,
  dateRange,
  canManage,
  openNewSignal,
  onDataChanged,
}: {
  transactionType: TransactionType;
  dateRange: DateRange;
  canManage: boolean;
  openNewSignal?: boolean;
  onDataChanged: () => void;
}) {
  const { activeChurch, user } = useAuth();
  const { showToast } = useToast();

  const categories = transactionType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const [items, setItems] = useState<FinancialTransaction[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FinancialTransaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FinancialTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [dateRange.startDate, dateRange.endDate, transactionType]);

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
      const res = await fetchTransactionsPaginated({
        churchId: activeChurch.id,
        transactionType,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        page,
        pageSize: TRANSACTIONS_PAGE_SIZE,
        search: debouncedSearch,
        category: categoryFilter,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to load financial transactions.'));
    } finally {
      setLoading(false);
    }
  }, [
    activeChurch,
    transactionType,
    dateRange.startDate,
    dateRange.endDate,
    page,
    debouncedSearch,
    categoryFilter,
  ]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onSynced = () => void loadData();
    window.addEventListener(SYNC_COMPLETED_EVENT, onSynced);
    return () => window.removeEventListener(SYNC_COMPLETED_EVENT, onSynced);
  }, [loadData]);

  const handleOpenReceipt = async (tx: FinancialTransaction) => {
    if (!tx.receipt_document) return;
    try {
      const url = await getPrivateDocumentUrl(
        tx.receipt_document.bucket_name,
        tx.receipt_document.storage_path
      );
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      showToast('error', 'Unable to open receipt', getFriendlyErrorMessage(error));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !activeChurch || !user) return;
    setDeleting(true);
    try {
      const res = await deleteTransaction(deleteTarget.id, {
        userId: user.id,
        churchId: activeChurch.id,
        label: deleteTarget.description,
      });
      showToast(
        res.queued ? 'info' : 'success',
        res.queued ? 'Delete queued offline' : 'Transaction deleted',
        res.queued ? 'Will sync when internet returns.' : undefined
      );
      setDeleteTarget(null);
      await loadData();
      onDataChanged();
    } catch (error) {
      showToast('error', 'Unable to delete transaction', getFriendlyErrorMessage(error));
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
                aria-label={`Search ${transactionType} records`}
                placeholder="Search description, reference #, or fund..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="sm:w-52">
              <SelectInput
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </SelectInput>
            </div>
          </div>

          {canManage ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              icon={<Plus className="h-4 w-4" />}
              className="shrink-0"
            >
              {transactionType === 'income' ? 'Record Income' : 'Add Expense'}
            </Button>
          ) : null}
        </div>

        {errorMsg ? <ErrorAlert message={errorMsg} onRetry={() => void loadData()} /> : null}

        {loading ? (
          <LoadingState message="Loading financial records..." />
        ) : items.length === 0 ? (
          <EmptyState
            title={`No ${transactionType === 'income' ? 'income' : 'expense'} entries for ${dateRange.label}`}
            description="Record an entry or adjust your date range or category filter."
            icon={<Wallet className="h-6 w-6" />}
          />
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {items.map((tx) => (
                <article
                  key={tx.id}
                  className="rounded-xl border border-cream-300 bg-cream-50 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Badge tone={transactionType === 'income' ? 'forest' : 'warning'}>
                        {tx.category}
                      </Badge>
                      <h3 className="font-semibold text-sm text-ink-900 mt-1.5">
                        {tx.description}
                      </h3>
                    </div>
                    <p
                      className={`font-bold text-base shrink-0 tabular-nums ${
                        transactionType === 'income' ? 'text-forest-800' : 'text-red-800'
                      }`}
                    >
                      {formatPHP(tx.amount)}
                    </p>
                  </div>

                  <p className="text-xs text-ink-600 tabular-nums">
                    {formatDatePH(tx.transaction_date)}
                    {tx.reference_number ? ` · Ref: ${tx.reference_number}` : ''}
                    {tx.department_name ? ` · ${tx.department_name}` : ''}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {tx.receipt_document ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleOpenReceipt(tx)}
                        icon={<FileCheck className="h-4 w-4" />}
                      >
                        Receipt
                      </Button>
                    ) : null}
                    {canManage ? (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setEditing(tx);
                            setFormOpen(true);
                          }}
                          icon={<Pencil className="h-4 w-4" />}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(tx)}
                          className="text-red-700 hover:bg-red-50"
                          icon={<Trash2 className="h-4 w-4" />}
                        >
                          Delete
                        </Button>
                      </>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-cream-300 text-xs font-semibold uppercase tracking-wide text-ink-600">
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Description</th>
                    <th className="py-3 px-3">Ref #</th>
                    <th className="py-3 px-3 text-right">Amount</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-200 text-sm">
                  {items.map((tx) => (
                    <tr key={tx.id} className="hover:bg-cream-50">
                      <td className="py-3 px-3 text-ink-700 whitespace-nowrap tabular-nums">
                        {formatDatePH(tx.transaction_date)}
                      </td>
                      <td className="py-3 px-3">
                        <Badge tone={transactionType === 'income' ? 'forest' : 'warning'}>
                          {tx.category}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-ink-900">
                        <p className="font-medium">{tx.description}</p>
                        {tx.department_name ? (
                          <p className="text-xs text-ink-500">{tx.department_name}</p>
                        ) : null}
                      </td>
                      <td className="py-3 px-3 text-ink-600 tabular-nums">
                        {tx.reference_number || '—'}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-semibold tabular-nums whitespace-nowrap ${
                          transactionType === 'income' ? 'text-forest-800' : 'text-red-800'
                        }`}
                      >
                        {formatPHP(tx.amount)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {tx.receipt_document ? (
                            <button
                              type="button"
                              onClick={() => void handleOpenReceipt(tx)}
                              aria-label="View supporting receipt"
                              className="min-h-[40px] min-w-[40px] rounded-lg inline-flex items-center justify-center text-forest-700 hover:bg-forest-50 cursor-pointer"
                            >
                              <FileCheck className="h-4 w-4" aria-hidden="true" />
                            </button>
                          ) : null}
                          {canManage ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(tx);
                                  setFormOpen(true);
                                }}
                                aria-label={`Edit ${tx.description}`}
                                className="min-h-[40px] min-w-[40px] rounded-lg inline-flex items-center justify-center text-ink-700 hover:bg-cream-200 cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(tx)}
                                aria-label={`Delete ${tx.description}`}
                                className="min-h-[40px] min-w-[40px] rounded-lg inline-flex items-center justify-center text-red-700 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={page}
              pageSize={TRANSACTIONS_PAGE_SIZE}
              totalCount={totalCount}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {activeChurch && user ? (
        <TransactionFormModal
          open={formOpen}
          transactionType={transactionType}
          transaction={editing}
          churchId={activeChurch.id}
          userId={user.id}
          onClose={() => setFormOpen(false)}
          onSaved={(msg) => {
            showToast('success', 'Financial entry saved', msg);
            void loadData();
            onDataChanged();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Financial Entry"
        message={`Are you sure you want to delete "${deleteTarget?.description ?? ''}" (${deleteTarget ? formatPHP(deleteTarget.amount) : ''})?`}
        confirmLabel="Delete Entry"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
