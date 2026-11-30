import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { LifeBuoy, Send, ShieldAlert } from 'lucide-react';
import { Badge, type BadgeTone } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorAlert } from '../../components/common/ErrorAlert';
import { LoadingState } from '../../components/common/LoadingState';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { SelectInput } from '../../components/forms/SelectInput';
import { TextAreaInput } from '../../components/forms/TextAreaInput';
import { TextInput } from '../../components/forms/TextInput';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { formatDateTimePH } from '../../lib/format';
import { isQueuedOffline, SYNC_COMPLETED_EVENT } from '../../lib/offlineDb';
import { getFriendlyErrorMessage, getSupabase } from '../../lib/supabase';
import type { SupportRequest, SupportSection, SupportStatus } from '../../types/database';
import {
  createSupportRequest,
  fetchSupportRequests,
  updateSupportRequestStatus,
} from './supportService';

const SECTION_LABEL: Record<SupportSection, string> = {
  administrative: 'Administrative',
  finance: 'Finance',
  operations: 'Operations',
  general_login: 'General / Login',
};

const STATUS_LABEL: Record<SupportStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under Review',
  in_progress: 'In Progress',
  resolved: 'Resolved',
};

const STATUS_TONE: Record<SupportStatus, BadgeTone> = {
  submitted: 'gold',
  under_review: 'warning',
  in_progress: 'forest',
  resolved: 'success',
};

export function SupportRequestSection() {
  const { activeChurch, user, profile, can } = useAuth();
  const { showToast } = useToast();
  const canReview = can('can_manage_users');

  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [affectedSection, setAffectedSection] = useState<SupportSection>('general_login');
  const [problemCategory, setProblemCategory] = useState('Cannot Save Information');
  const [issueType, setIssueType] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [reviewing, setReviewing] = useState<SupportRequest | null>(null);
  const [nextStatus, setNextStatus] = useState<SupportStatus>('under_review');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const loadData = useCallback(async () => {
    if (!activeChurch) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchSupportRequests(activeChurch.id);
      setRequests(data);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Unable to load support requests.'));
    } finally {
      setLoading(false);
    }
  }, [activeChurch]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onSynced = () => void loadData();
    window.addEventListener(SYNC_COMPLETED_EVENT, onSynced);
    return () => window.removeEventListener(SYNC_COMPLETED_EVENT, onSynced);
  }, [loadData]);

  // Targeted Realtime subscription for support requests
  useEffect(() => {
    if (!activeChurch) return;
    const sb = getSupabase();
    const channel = sb
      .channel(`support-${activeChurch.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'support_requests',
          filter: `church_id=eq.${activeChurch.id}`,
        },
        () => {
          void loadData();
        }
      )
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [activeChurch, loadData]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeChurch || !user) return;
    setFormError(null);

    if (!issueType.trim()) {
      setFormError('Please enter a short summary of the issue.');
      return;
    }
    if (description.trim().length < 10) {
      setFormError('Please describe what happened (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createSupportRequest(
        activeChurch.id,
        user.id,
        profile?.full_name || user.email || 'Church User',
        {
          affected_section: affectedSection,
          problem_category: problemCategory,
          issue_type: issueType,
          description,
        }
      );
      if (isQueuedOffline(created)) {
        showToast(
          'info',
          'Support request saved offline',
          'It will be sent automatically when your internet returns.'
        );
      } else {
        showToast(
          'success',
          'Support request submitted',
          'Your church administrator can now review your request.'
        );
      }
      setIssueType('');
      setDescription('');
      await loadData();
    } catch (error) {
      setFormError(getFriendlyErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewing || !user) return;
    setSavingReview(true);
    try {
      await updateSupportRequestStatus(reviewing.id, user.id, nextStatus, resolutionNotes || null);
      showToast('success', 'Support request updated');
      setReviewing(null);
      await loadData();
    } catch (error) {
      showToast('error', 'Unable to update request', getFriendlyErrorMessage(error));
    } finally {
      setSavingReview(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Request Technical Assistance"
          subtitle="Send a support note to your church administrator."
        />

        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-950 flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            <strong>Security Reminder:</strong> Never include your password, bank account numbers, or confidential financial details in support descriptions.
          </p>
        </div>

        {formError ? (
          <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {formError}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="sup-section" label="Affected Section" required>
              <SelectInput
                id="sup-section"
                value={affectedSection}
                onChange={(e) => setAffectedSection(e.target.value as SupportSection)}
              >
                <option value="general_login">General / Login</option>
                <option value="administrative">Administrative</option>
                <option value="finance">Finance</option>
                <option value="operations">Operations</option>
              </SelectInput>
            </FormField>

            <FormField id="sup-category" label="Problem Category" required>
              <SelectInput
                id="sup-category"
                value={problemCategory}
                onChange={(e) => setProblemCategory(e.target.value)}
              >
                <option value="Login / Account Access">Login / Account Access</option>
                <option value="Cannot Save Information">Cannot Save Information</option>
                <option value="Permission / Role Access">Permission / Role Access</option>
                <option value="Document Upload / Download">Document Upload / Download</option>
                <option value="Reports / Printing">Reports / Printing</option>
                <option value="Other Technical Issue">Other Technical Issue</option>
              </SelectInput>
            </FormField>
          </div>

          <FormField
            id="sup-issue"
            label="Issue Summary"
            required
            hint="Example: Cannot upload baptism scan from Android phone"
          >
            <TextInput
              id="sup-issue"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
              placeholder="Short title of the problem"
              required
            />
          </FormField>

          <FormField
            id="sup-desc"
            label="Description"
            required
            hint="Describe what you tapped and any error message shown on screen."
          >
            <TextAreaInput
              id="sup-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what happened..."
              required
            />
          </FormField>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
            <p className="text-xs text-ink-500">
              Submitted by: {profile?.full_name || user?.email}
            </p>
            <Button type="submit" loading={submitting} icon={<Send className="h-4 w-4" />}>
              Request Help
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader
          title={canReview ? 'Church Support Requests' : 'My Support Requests'}
          subtitle={
            canReview
              ? 'Review and update assistance requests from your church team.'
              : 'Track the status of help requests you submitted.'
          }
        />

        {errorMsg ? <ErrorAlert message={errorMsg} onRetry={() => void loadData()} /> : null}

        {loading ? (
          <LoadingState message="Loading support requests..." />
        ) : requests.length === 0 ? (
          <EmptyState
            title="No support requests yet"
            description="Submitted help requests will appear here with their current status."
            icon={<LifeBuoy className="h-6 w-6" />}
          />
        ) : (
          <div className="space-y-3">
            {requests.map((req) => (
              <article
                key={req.id}
                className="rounded-xl border border-cream-300 bg-cream-50 p-4 space-y-2"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-sm sm:text-base text-ink-900">
                        {req.issue_type}
                      </h3>
                      <Badge tone={STATUS_TONE[req.status]}>{STATUS_LABEL[req.status]}</Badge>
                      <Badge tone="neutral">{SECTION_LABEL[req.affected_section]}</Badge>
                    </div>
                    <p className="text-xs text-ink-500 mt-1 tabular-nums">
                      {req.problem_category} · Submitted by {req.submitted_by_name} on{' '}
                      {formatDateTimePH(req.created_at)}
                    </p>
                  </div>

                  {canReview ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setReviewing(req);
                        setNextStatus(req.status);
                        setResolutionNotes(req.resolution_notes ?? '');
                      }}
                      className="shrink-0"
                    >
                      Update Status
                    </Button>
                  ) : null}
                </div>

                <p className="text-sm text-ink-800 whitespace-pre-line">{req.description}</p>

                {req.resolution_notes ? (
                  <div className="rounded-lg border border-forest-200 bg-forest-50 px-3 py-2 text-xs text-forest-900">
                    <strong>Administrator Note:</strong> {req.resolution_notes}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(reviewing)}
        title="Review Support Request"
        subtitle={reviewing?.issue_type}
        onClose={() => setReviewing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setReviewing(null)} disabled={savingReview}>
              Cancel
            </Button>
            <Button type="submit" form="review-support-form" loading={savingReview}>
              Save Changes
            </Button>
          </>
        }
      >
        <form id="review-support-form" onSubmit={handleSaveReview} className="space-y-4">
          <FormField id="rev-status" label="Request Status" required>
            <SelectInput
              id="rev-status"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as SupportStatus)}
            >
              <option value="submitted">Submitted</option>
              <option value="under_review">Under Review</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </SelectInput>
          </FormField>

          <FormField id="rev-notes" label="Resolution / Response Notes (Optional)">
            <TextAreaInput
              id="rev-notes"
              rows={3}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="Explain the guidance or fix provided..."
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
