import { useCallback, useEffect, useState } from 'react';
import { Download, FolderLock, Lock, Plus, Search, Trash2 } from 'lucide-react';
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
import { formatDatePH, formatFileSize } from '../../lib/format';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import type { ChurchDocument, DocumentCategory } from '../../types/database';
import {
  deleteChurchDocument,
  DOCUMENTS_PAGE_SIZE,
  fetchAdminDocuments,
  getPrivateDocumentUrl,
} from './documentsService';
import { DocumentUploadModal } from './DocumentUploadModal';

const CATEGORY_LABEL: Record<DocumentCategory, string> = {
  administrative: 'Administrative',
  official_record: 'Official Record',
  ministry: 'Ministry',
  financial: 'Financial',
  policy: 'Policy / Bylaws',
  other: 'Other',
};

export function DocumentsTab() {
  const { activeChurch, user, can } = useAuth();
  const { showToast } = useToast();
  const canManage = can('can_manage_admin');

  const [items, setItems] = useState<ChurchDocument[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<DocumentCategory | 'all'>('all');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChurchDocument | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadData = useCallback(async () => {
    if (!activeChurch) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchAdminDocuments({
        churchId: activeChurch.id,
        page,
        pageSize: DOCUMENTS_PAGE_SIZE,
        search: debouncedSearch,
        category: categoryFilter,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to load church documents.'));
    } finally {
      setLoading(false);
    }
  }, [activeChurch, page, debouncedSearch, categoryFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDownload = async (doc: ChurchDocument) => {
    setDownloadingId(doc.id);
    try {
      const url = await getPrivateDocumentUrl(doc.bucket_name, doc.storage_path);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      showToast('error', 'Unable to open document', getFriendlyErrorMessage(error));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteChurchDocument(deleteTarget);
      showToast('success', 'Document deleted');
      setDeleteTarget(null);
      await loadData();
    } catch (error) {
      showToast('error', 'Unable to delete document', getFriendlyErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-forest-200 bg-forest-50/70 px-4 py-3 text-xs sm:text-sm text-forest-900 flex items-start gap-2.5">
        <Lock className="h-4 w-4 text-forest-700 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          Documents uploaded here are stored in a private Supabase Storage bucket (<code className="font-mono">church-documents</code>). Financial receipts are kept separately in the protected Finance section.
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
                aria-label="Search documents"
                placeholder="Search document title or filename..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="sm:w-48">
              <SelectInput
                aria-label="Filter by document category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value as DocumentCategory | 'all');
                  setPage(1);
                }}
              >
                <option value="all">All Categories</option>
                <option value="administrative">Administrative</option>
                <option value="official_record">Official Record</option>
                <option value="ministry">Ministry</option>
                <option value="policy">Policy / Bylaws</option>
                <option value="other">Other</option>
              </SelectInput>
            </div>
          </div>

          {canManage ? (
            <Button
              onClick={() => setUploadOpen(true)}
              icon={<Plus className="h-4 w-4" />}
              className="shrink-0"
            >
              Upload Document
            </Button>
          ) : null}
        </div>

        {errorMsg ? <ErrorAlert message={errorMsg} onRetry={() => void loadData()} /> : null}

        {loading ? (
          <LoadingState message="Loading church documents..." />
        ) : items.length === 0 ? (
          <EmptyState
            title="No documents uploaded yet"
            description="Store church policies, ministry forms, and administrative attachments safely."
            icon={<FolderLock className="h-6 w-6" />}
          />
        ) : (
          <>
            <div className="space-y-3">
              {items.map((doc) => (
                <article
                  key={doc.id}
                  className="rounded-xl border border-cream-300 bg-cream-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-sm sm:text-base text-ink-900 truncate">
                        {doc.title}
                      </h3>
                      <Badge tone="forest">{CATEGORY_LABEL[doc.category]}</Badge>
                    </div>
                    <p className="text-xs text-ink-600 mt-1 truncate tabular-nums">
                      {doc.file_name} · {formatFileSize(doc.file_size)} · Uploaded{' '}
                      {formatDatePH(doc.created_at)}
                    </p>
                    {doc.notes ? (
                      <p className="text-xs text-ink-700 mt-1">{doc.notes}</p>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={downloadingId === doc.id}
                      onClick={() => void handleDownload(doc)}
                      icon={<Download className="h-4 w-4" />}
                    >
                      Download
                    </Button>
                    {canManage ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteTarget(doc)}
                        className="text-red-700 hover:bg-red-50"
                        icon={<Trash2 className="h-4 w-4" />}
                      >
                        Delete
                      </Button>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>

            <Pagination
              page={page}
              pageSize={DOCUMENTS_PAGE_SIZE}
              totalCount={totalCount}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {activeChurch && user ? (
        <DocumentUploadModal
          open={uploadOpen}
          churchId={activeChurch.id}
          userId={user.id}
          onClose={() => setUploadOpen(false)}
          onUploaded={(msg) => {
            showToast('success', 'Document uploaded', msg);
            void loadData();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Document"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title ?? ''}"?`}
        confirmLabel="Delete Document"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
