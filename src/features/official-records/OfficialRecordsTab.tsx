import { useCallback, useEffect, useState } from 'react';
import { Eye, FileText, Info, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge, type BadgeTone } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorAlert } from '../../components/common/ErrorAlert';
import { LoadingState } from '../../components/common/LoadingState';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { SelectInput } from '../../components/forms/SelectInput';
import { TextInput } from '../../components/forms/TextInput';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { formatDatePH } from '../../lib/format';
import { SYNC_COMPLETED_EVENT } from '../../lib/offlineDb';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import type { OfficialRecord, OfficialRecordType } from '../../types/database';
import { OfficialRecordFormModal } from './OfficialRecordFormModal';
import {
  deleteOfficialRecord,
  fetchOfficialRecords,
  RECORDS_PAGE_SIZE,
} from './officialRecordsService';

const TYPE_LABEL: Record<OfficialRecordType, string> = {
  baptism: 'Baptism',
  wedding: 'Wedding',
  funeral: 'Funeral',
};

const TYPE_TONE: Record<OfficialRecordType, BadgeTone> = {
  baptism: 'forest',
  wedding: 'gold',
  funeral: 'neutral',
};

export function OfficialRecordsTab({ openNewSignal }: { openNewSignal?: boolean }) {
  const { activeChurch, user, can } = useAuth();
  const { showToast } = useToast();
  const canManage = can('can_manage_admin');

  const [items, setItems] = useState<OfficialRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<OfficialRecordType | 'all'>('all');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<OfficialRecord | null>(null);
  const [viewing, setViewing] = useState<OfficialRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OfficialRecord | null>(null);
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
      const res = await fetchOfficialRecords({
        churchId: activeChurch.id,
        page,
        pageSize: RECORDS_PAGE_SIZE,
        search: debouncedSearch,
        recordType: typeFilter,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to load official church records.'));
    } finally {
      setLoading(false);
    }
  }, [activeChurch, page, debouncedSearch, typeFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onSynced = () => void loadData();
    window.addEventListener(SYNC_COMPLETED_EVENT, onSynced);
    return () => window.removeEventListener(SYNC_COMPLETED_EVENT, onSynced);
  }, [loadData]);

  const handleDelete = async () => {
    if (!deleteTarget || !activeChurch || !user) return;
    setDeleting(true);
    try {
      const res = await deleteOfficialRecord(deleteTarget.id, {
        userId: user.id,
        churchId: activeChurch.id,
        label: deleteTarget.person_involved,
      });
      showToast(
        res.queued ? 'info' : 'success',
        res.queued ? 'Delete queued offline' : 'Official record deleted',
        res.queued ? 'Will sync when internet connection returns.' : undefined
      );
      setDeleteTarget(null);
      await loadData();
    } catch (error) {
      showToast('error', 'Unable to delete record', getFriendlyErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gold-200 bg-gold-50 px-4 py-3 text-xs sm:text-sm text-ink-800 flex items-start gap-2.5">
        <Info className="h-4 w-4 text-gold-700 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          These records are for internal church registry and administration only. Information stored or printed here is not a government-issued or legally binding certificate.
        </p>
      </div>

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
                aria-label="Search official records"
                placeholder="Search person, reference number, or pastor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="sm:w-48">
              <SelectInput
                aria-label="Filter by record type"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value as OfficialRecordType | 'all');
                  setPage(1);
                }}
              >
                <option value="all">All Record Types</option>
                <option value="baptism">Baptisms</option>
                <option value="wedding">Weddings</option>
                <option value="funeral">Funerals</option>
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
              Add Official Record
            </Button>
          ) : null}
        </div>

        {errorMsg ? <ErrorAlert message={errorMsg} onRetry={() => void loadData()} /> : null}

        {loading ? (
          <LoadingState message="Loading official records..." />
        ) : items.length === 0 ? (
          <EmptyState
            title="No official records found"
            description="Keep baptism, wedding, and funeral registries organized in one searchable place."
            icon={<FileText className="h-6 w-6" />}
          />
        ) : (
          <>
            {/* Mobile cards */}
            <div className="md:hidden space-y-3">
              {items.map((rec) => (
                <article
                  key={rec.id}
                  className="rounded-xl border border-cream-300 bg-cream-50 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base text-ink-900">
                        {rec.person_involved}
                      </h3>
                      <p className="text-xs text-ink-600 mt-0.5 tabular-nums">
                        Date: {formatDatePH(rec.event_date)}
                        {rec.reference_number ? ` · Ref: ${rec.reference_number}` : ''}
                      </p>
                    </div>
                    <Badge tone={TYPE_TONE[rec.record_type]}>{TYPE_LABEL[rec.record_type]}</Badge>
                  </div>

                  {rec.officiant ? (
                    <p className="text-xs text-ink-700">Officiant: {rec.officiant}</p>
                  ) : null}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setViewing(rec)}
                      icon={<Eye className="h-4 w-4" />}
                    >
                      View
                    </Button>
                    {canManage ? (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setEditing(rec);
                            setFormOpen(true);
                          }}
                          icon={<Pencil className="h-4 w-4" />}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(rec)}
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

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-cream-300 text-xs font-semibold uppercase tracking-wide text-ink-600">
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Person(s) Involved</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Reference #</th>
                    <th className="py-3 px-3">Officiant</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-200 text-sm">
                  {items.map((rec) => (
                    <tr key={rec.id} className="hover:bg-cream-50">
                      <td className="py-3 px-3">
                        <Badge tone={TYPE_TONE[rec.record_type]}>
                          {TYPE_LABEL[rec.record_type]}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 font-medium text-ink-900">
                        {rec.person_involved}
                      </td>
                      <td className="py-3 px-3 text-ink-700 tabular-nums">
                        {formatDatePH(rec.event_date)}
                      </td>
                      <td className="py-3 px-3 text-ink-600 tabular-nums">
                        {rec.reference_number || '—'}
                      </td>
                      <td className="py-3 px-3 text-ink-700">{rec.officiant || '—'}</td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewing(rec)}
                            aria-label={`View record for ${rec.person_involved}`}
                            className="min-h-[40px] min-w-[40px] rounded-lg inline-flex items-center justify-center text-ink-700 hover:bg-cream-200 cursor-pointer"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>
                          {canManage ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(rec);
                                  setFormOpen(true);
                                }}
                                aria-label={`Edit record for ${rec.person_involved}`}
                                className="min-h-[40px] min-w-[40px] rounded-lg inline-flex items-center justify-center text-ink-700 hover:bg-cream-200 cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(rec)}
                                aria-label={`Delete record for ${rec.person_involved}`}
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
              pageSize={RECORDS_PAGE_SIZE}
              totalCount={totalCount}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {/* View Official Record Modal */}
      <Modal
        open={Boolean(viewing)}
        title={viewing ? `${TYPE_LABEL[viewing.record_type]} Record` : 'Official Record'}
        onClose={() => setViewing(null)}
        footer={
          <Button variant="secondary" onClick={() => setViewing(null)}>
            Close
          </Button>
        }
      >
        {viewing ? (
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-cream-200 pb-2">
              <dt className="text-ink-600">Person(s) Involved</dt>
              <dd className="font-semibold text-ink-900 text-right">{viewing.person_involved}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-cream-200 pb-2">
              <dt className="text-ink-600">Event Date</dt>
              <dd className="font-medium text-ink-900 tabular-nums">
                {formatDatePH(viewing.event_date)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-cream-200 pb-2">
              <dt className="text-ink-600">Reference Number</dt>
              <dd className="font-medium text-ink-900 tabular-nums">
                {viewing.reference_number || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-cream-200 pb-2">
              <dt className="text-ink-600">Parents / Witnesses</dt>
              <dd className="font-medium text-ink-900 text-right">
                {viewing.secondary_person || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-cream-200 pb-2">
              <dt className="text-ink-600">Officiating Pastor</dt>
              <dd className="font-medium text-ink-900">{viewing.officiant || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-cream-200 pb-2">
              <dt className="text-ink-600">Location</dt>
              <dd className="font-medium text-ink-900">{viewing.location || '—'}</dd>
            </div>
            <div>
              <dt className="text-ink-600">Notes</dt>
              <dd className="text-ink-800 mt-0.5 whitespace-pre-line">
                {viewing.notes || 'No notes recorded.'}
              </dd>
            </div>
            <p className="text-xs text-ink-500 pt-2 border-t border-cream-200">
              Date created: {formatDatePH(viewing.created_at)} · Internal church record only.
            </p>
          </dl>
        ) : null}
      </Modal>

      {activeChurch && user ? (
        <OfficialRecordFormModal
          open={formOpen}
          record={editing}
          churchId={activeChurch.id}
          userId={user.id}
          onClose={() => setFormOpen(false)}
          onSaved={(msg) => {
            showToast('success', 'Record saved', msg);
            void loadData();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Official Record"
        message={`Are you sure you want to delete this ${deleteTarget ? TYPE_LABEL[deleteTarget.record_type].toLowerCase() : ''} record for ${deleteTarget?.person_involved ?? ''}?`}
        confirmLabel="Delete Record"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
