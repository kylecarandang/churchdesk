import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { SelectInput } from '../../components/forms/SelectInput';
import { TextAreaInput } from '../../components/forms/TextAreaInput';
import { TextInput } from '../../components/forms/TextInput';
import { useUnsavedChanges } from '../../hooks/useUnsavedChanges';
import { COMMON_MINISTRIES, fetchChurchPeopleSuggestions } from '../../lib/churchSuggestions';
import { getTodayPH } from '../../lib/format';
import { isQueuedOffline } from '../../lib/offlineDb';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import type { ChurchEvent, EventCategory, EventStatus } from '../../types/database';
import { createEvent, EVENT_CATEGORY_OPTIONS, updateEvent } from './eventsService';

export function EventFormModal({
  open,
  eventItem,
  initialDate,
  churchId,
  userId,
  onClose,
  onSaved,
}: {
  open: boolean;
  eventItem: ChurchEvent | null;
  initialDate?: string;
  churchId: string;
  userId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EventCategory>('worship_service');
  const [eventDate, setEventDate] = useState(getTodayPH());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('');
  const [venue, setVenue] = useState('');
  const [coordinator, setCoordinator] = useState('');
  const [ministryDepartment, setMinistryDepartment] = useState('');
  const [status, setStatus] = useState<EventStatus>('scheduled');
  const [description, setDescription] = useState('');
  const [peopleSuggestions, setPeopleSuggestions] = useState<string[]>([]);

  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { confirmDiscard } = useUnsavedChanges(open && isDirty);

  useEffect(() => {
    if (!open) return;
    void fetchChurchPeopleSuggestions(churchId).then(setPeopleSuggestions);
    if (eventItem) {
      setTitle(eventItem.title);
      setCategory(eventItem.category);
      setEventDate(eventItem.event_date);
      setStartTime(eventItem.start_time.slice(0, 5));
      setEndTime(eventItem.end_time ? eventItem.end_time.slice(0, 5) : '');
      setVenue(eventItem.venue);
      setCoordinator(eventItem.coordinator_name ?? '');
      setMinistryDepartment(eventItem.ministry_department ?? '');
      setStatus(eventItem.status);
      setDescription(eventItem.description ?? '');
    } else {
      setTitle('');
      setCategory('worship_service');
      setEventDate(initialDate || getTodayPH());
      setStartTime('09:00');
      setEndTime('');
      setVenue('');
      setCoordinator('');
      setMinistryDepartment('');
      setStatus('scheduled');
      setDescription('');
    }
    setIsDirty(false);
    setErrorMsg(null);
  }, [open, eventItem, initialDate, churchId]);

  const handleClose = () => {
    if (saving) return;
    if (!confirmDiscard()) return;
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setErrorMsg('Please enter the event name.');
      return;
    }
    if (!eventDate || !startTime) {
      setErrorMsg('Please provide both the date and start time.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title,
        category,
        event_date: eventDate,
        start_time: startTime,
        end_time: endTime || null,
        venue,
        description: description || null,
        coordinator_name: coordinator || null,
        ministry_department: ministryDepartment || null,
        status,
      };
      if (eventItem) {
        const res = await updateEvent(eventItem.id, userId, payload, churchId);
        onSaved(
          isQueuedOffline(res)
            ? `Saved offline: "${title.trim()}" will sync when online.`
            : `Updated "${title.trim()}".`
        );
      } else {
        const res = await createEvent(churchId, userId, payload);
        onSaved(
          isQueuedOffline(res)
            ? `Saved offline: "${title.trim()}" queued to sync when online.`
            : `Created event "${title.trim()}".`
        );
      }
      setIsDirty(false);
      onClose();
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={eventItem ? 'Edit Event' : 'Create Event'}
      subtitle="Schedule worship services, prayer meetings, and church activities."
      onClose={handleClose}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="event-form" loading={saving}>
            Save Changes
          </Button>
        </>
      }
    >
      <form
        id="event-form"
        onSubmit={handleSubmit}
        onChange={() => setIsDirty(true)}
        className="space-y-4"
        noValidate
      >
        {errorMsg ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {errorMsg}
          </div>
        ) : null}

        <FormField
          id="event-title"
          label="Event Name"
          required
          hint="Example: Sunday Morning Worship Service"
        >
          <TextInput
            id="event-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Event or service name"
            required
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="event-category" label="Event Category" required>
            <SelectInput
              id="event-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as EventCategory)}
            >
              {EVENT_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField id="event-status" label="Status" required>
            <SelectInput
              id="event-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as EventStatus)}
            >
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
              <option value="postponed">Postponed</option>
              <option value="cancelled">Cancelled</option>
            </SelectInput>
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField id="event-date" label="Date" required>
            <TextInput
              id="event-date"
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              required
            />
          </FormField>

          <FormField id="event-start" label="Start Time" required>
            <TextInput
              id="event-start"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
          </FormField>

          <FormField id="event-end" label="End Time (Optional)">
            <TextInput
              id="event-end"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </FormField>
        </div>

        <FormField id="event-venue" label="Venue" hint="Example: Main Sanctuary, Fellowship Hall">
          <TextInput
            id="event-venue"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Location or room"
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            id="event-coordinator"
            label="Assigned Coordinator (Optional)"
            hint="Pick from list or type any name"
          >
            <TextInput
              id="event-coordinator"
              list="event-people-suggestions"
              value={coordinator}
              onChange={(e) => setCoordinator(e.target.value)}
              placeholder="Select or type coordinator name"
            />
          </FormField>

          <FormField
            id="event-ministry"
            label="Ministry Team (Optional)"
            hint="Pick from list or type a ministry"
          >
            <TextInput
              id="event-ministry"
              list="event-ministry-suggestions"
              value={ministryDepartment}
              onChange={(e) => setMinistryDepartment(e.target.value)}
              placeholder="Select or type ministry"
            />
          </FormField>
        </div>

        <datalist id="event-people-suggestions">
          {peopleSuggestions.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        <datalist id="event-ministry-suggestions">
          {COMMON_MINISTRIES.map((ministry) => (
            <option key={ministry} value={ministry} />
          ))}
        </datalist>

        <FormField id="event-desc" label="Description (Optional)">
          <TextAreaInput
            id="event-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Notes, speaker, or program reminders..."
          />
        </FormField>
      </form>
    </Modal>
  );
}
