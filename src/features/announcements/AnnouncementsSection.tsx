import { useState, type FormEvent } from 'react';
import { Megaphone, Pencil, Pin, Plus, Trash2 } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { TextAreaInput } from '../../components/forms/TextAreaInput';
import { TextInput } from '../../components/forms/TextInput';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { formatDatePH, getTodayPH } from '../../lib/format';
import { isQueuedOffline } from '../../lib/offlineDb';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import type { Announcement } from '../../types/database';
import {
  createAnnouncement,
  deleteAnnouncement,
  updateAnnouncement,
} from './announcementsService';

export function AnnouncementsSection({
  announcements,
  onChanged,
}: {
  announcements: Announcement[];
  onChanged: () => void;
}) {
  const { activeChurch, user, can } = useAuth();
  const { showToast } = useToast();

  const canManage =
    can('can_manage_admin') || can('can_manage_operations') || can('can_manage_users');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [publishDate, setPublishDate] = useState(getTodayPH());
  const [expiresOn, setExpiresOn] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setBody('');
    setPublishDate(getTodayPH());
    setExpiresOn('');
    setIsPinned(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: Announcement) => {
    setEditing(item);
    setTitle(item.title);
    setBody(item.body);
    setPublishDate(item.publish_date);
    setExpiresOn(item.expires_on ?? '');
    setIsPinned(item.is_pinned);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeChurch || !user) return;
    setFormError(null);

    if (title.trim().length < 2) {
      setFormError('Please enter an announcement title.');
      return;
    }
    if (body.trim().length < 3) {
      setFormError('Please enter the announcement details.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title,
        body,
        publish_date: publishDate || getTodayPH(),
        expires_on: expiresOn || null,
        is_pinned: isPinned,
        is_active: true,
      };
      if (editing) {
        const res = await updateAnnouncement(editing.id, user.id, payload, activeChurch.id);
        showToast(
          isQueuedOffline(res) ? 'info' : 'success',
          isQueuedOffline(res) ? 'Saved offline' : 'Announcement updated',
          isQueuedOffline(res) ? 'Will sync when internet returns.' : undefined
        );
      } else {
        const res = await createAnnouncement(activeChurch.id, user.id, payload);
        showToast(
          isQueuedOffline(res) ? 'info' : 'success',
          isQueuedOffline(res) ? 'Saved offline' : 'Announcement posted',
          isQueuedOffline(res) ? 'Will sync when internet returns.' : undefined
        );
      }
      setModalOpen(false);
      onChanged();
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
      const res = await deleteAnnouncement(deleteTarget.id, {
        userId: user.id,
        churchId: activeChurch.id,
        label: deleteTarget.title,
      });
      showToast(
        res.queued ? 'info' : 'success',
        res.queued ? 'Delete queued offline' : 'Announcement removed',
        res.queued ? 'Will sync when internet returns.' : undefined
      );
      setDeleteTarget(null);
      onChanged();
    } catch (error) {
      showToast('error', 'Unable to remove announcement', getFriendlyErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Church Announcements"
        subtitle="Important updates for church staff and ministry leaders."
        action={
          canManage ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={openCreate}
              icon={<Plus className="h-4 w-4" />}
            >
              Post Announcement
            </Button>
          ) : null
        }
      />

      {announcements.length === 0 ? (
        <EmptyState
          title="No active announcements"
          description="Announcements posted for your church will appear here."
          icon={<Megaphone className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-3">
          {announcements.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-cream-300 bg-cream-50 p-3.5 sm:p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-sm sm:text-base text-ink-900">
                      {item.title}
                    </h3>
                    {item.is_pinned ? (
                      <Badge tone="gold">
                        <Pin className="h-3 w-3" aria-hidden="true" />
                        Pinned
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-ink-500 mt-0.5 tabular-nums">
                    Posted {formatDatePH(item.publish_date)}
                    {item.expires_on ? ` · Until ${formatDatePH(item.expires_on)}` : ''}
                  </p>
                </div>

                {canManage ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      aria-label={`Edit announcement ${item.title}`}
                      className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-ink-600 hover:bg-cream-200 cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete announcement ${item.title}`}
                      className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </div>
              <p className="text-sm text-ink-700 mt-2 whitespace-pre-line leading-relaxed">
                {item.body}
              </p>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Announcement' : 'Post Announcement'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="announcement-form" loading={saving}>
              Save Changes
            </Button>
          </>
        }
      >
        <form id="announcement-form" onSubmit={handleSave} className="space-y-4">
          {formError ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {formError}
            </div>
          ) : null}

          <FormField id="ann-title" label="Title" required hint="Example: Sunday Prayer & Fasting Reminder">
            <TextInput
              id="ann-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </FormField>

          <FormField id="ann-body" label="Announcement Message" required>
            <TextAreaInput
              id="ann-body"
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the church announcement..."
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="ann-publish" label="Publish Date" required>
              <TextInput
                id="ann-publish"
                type="date"
                value={publishDate}
                onChange={(e) => setPublishDate(e.target.value)}
                required
              />
            </FormField>
            <FormField id="ann-expires" label="Hide After Date (Optional)">
              <TextInput
                id="ann-expires"
                type="date"
                value={expiresOn}
                onChange={(e) => setExpiresOn(e.target.value)}
              />
            </FormField>
          </div>

          <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="h-5 w-5 rounded border-cream-300 text-forest-700"
            />
            <span className="text-sm font-medium text-ink-800">Pin to top of announcements</span>
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Announcement"
        message={`Are you sure you want to delete "${deleteTarget?.title ?? ''}"?`}
        confirmLabel="Delete Announcement"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </Card>
  );
}
