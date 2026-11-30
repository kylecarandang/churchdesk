import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { SelectInput } from '../../components/forms/SelectInput';
import { TextAreaInput } from '../../components/forms/TextAreaInput';
import { TextInput } from '../../components/forms/TextInput';
import { useUnsavedChanges } from '../../hooks/useUnsavedChanges';
import { fetchChurchPeopleSuggestions } from '../../lib/churchSuggestions';
import { getTodayPH } from '../../lib/format';
import { isQueuedOffline } from '../../lib/offlineDb';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import type { OfficialRecord, OfficialRecordType } from '../../types/database';
import { createOfficialRecord, updateOfficialRecord } from './officialRecordsService';

export function OfficialRecordFormModal({
  open,
  record,
  churchId,
  userId,
  onClose,
  onSaved,
}: {
  open: boolean;
  record: OfficialRecord | null;
  churchId: string;
  userId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [recordType, setRecordType] = useState<OfficialRecordType>('baptism');
  const [personInvolved, setPersonInvolved] = useState('');
  const [secondaryPerson, setSecondaryPerson] = useState('');
  const [eventDate, setEventDate] = useState(getTodayPH());
  const [referenceNumber, setReferenceNumber] = useState('');
  const [officiant, setOfficiant] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [peopleSuggestions, setPeopleSuggestions] = useState<string[]>([]);

  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { confirmDiscard } = useUnsavedChanges(open && isDirty);

  useEffect(() => {
    if (!open) return;
    void fetchChurchPeopleSuggestions(churchId).then(setPeopleSuggestions);
    if (record) {
      setRecordType(record.record_type);
      setPersonInvolved(record.person_involved);
      setSecondaryPerson(record.secondary_person ?? '');
      setEventDate(record.event_date);
      setReferenceNumber(record.reference_number ?? '');
      setOfficiant(record.officiant ?? '');
      setLocation(record.location ?? '');
      setNotes(record.notes ?? '');
    } else {
      setRecordType('baptism');
      setPersonInvolved('');
      setSecondaryPerson('');
      setEventDate(getTodayPH());
      setReferenceNumber('');
      setOfficiant('');
      setLocation('');
      setNotes('');
    }
    setIsDirty(false);
    setErrorMsg(null);
  }, [open, record, churchId]);

  const handleClose = () => {
    if (saving) return;
    if (!confirmDiscard()) return;
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!personInvolved.trim()) {
      setErrorMsg('Please enter the person or persons involved.');
      return;
    }
    if (!eventDate) {
      setErrorMsg('Please select the date of the ceremony or record.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        record_type: recordType,
        person_involved: personInvolved,
        secondary_person: secondaryPerson || null,
        event_date: eventDate,
        reference_number: referenceNumber || null,
        officiant: officiant || null,
        location: location || null,
        notes: notes || null,
      };
      if (record) {
        const res = await updateOfficialRecord(record.id, userId, payload, churchId);
        onSaved(
          isQueuedOffline(res)
            ? 'Official record saved offline. Will sync automatically when online.'
            : 'Updated official church record.'
        );
      } else {
        const res = await createOfficialRecord(churchId, userId, payload);
        onSaved(
          isQueuedOffline(res)
            ? 'Official record queued offline. Will sync automatically when online.'
            : 'Added new official church record.'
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
      title={record ? 'Edit Official Record' : 'Add Official Record'}
      subtitle="Internal church record keeping (baptism, wedding, or funeral)."
      onClose={handleClose}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="official-record-form" loading={saving}>
            Save Changes
          </Button>
        </>
      }
    >
      <form
        id="official-record-form"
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="rec-type" label="Record Type" required>
            <SelectInput
              id="rec-type"
              value={recordType}
              onChange={(e) => setRecordType(e.target.value as OfficialRecordType)}
            >
              <option value="baptism">Baptism Record</option>
              <option value="wedding">Wedding Record</option>
              <option value="funeral">Funeral / Memorial Record</option>
            </SelectInput>
          </FormField>

          <FormField id="rec-date" label="Relevant Date" required>
            <TextInput
              id="rec-date"
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              required
            />
          </FormField>
        </div>

        <FormField
          id="rec-person"
          label={recordType === 'wedding' ? 'Bride & Groom / Primary Person' : 'Person Involved'}
          required
          hint={
            recordType === 'wedding'
              ? 'Pick from list or type names (e.g. Juan Dela Cruz & Maria Santos)'
              : 'Pick from list or type full name'
          }
        >
          <TextInput
            id="rec-person"
            list="rec-people-suggestions"
            value={personInvolved}
            onChange={(e) => setPersonInvolved(e.target.value)}
            placeholder="Select or type full name(s)"
            required
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            id="rec-secondary"
            label={recordType === 'wedding' ? 'Witnesses / Sponsors (Optional)' : 'Parents / Next of Kin (Optional)'}
          >
            <TextInput
              id="rec-secondary"
              value={secondaryPerson}
              onChange={(e) => setSecondaryPerson(e.target.value)}
              placeholder="Optional"
            />
          </FormField>

          <FormField id="rec-ref" label="Reference Number (Optional)" hint="Example: BAP-2026-014">
            <TextInput
              id="rec-ref"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="Book or registry number"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            id="rec-officiant"
            label="Officiating Pastor (Optional)"
            hint="Pick from list or type any pastor name"
          >
            <TextInput
              id="rec-officiant"
              list="rec-people-suggestions"
              value={officiant}
              onChange={(e) => setOfficiant(e.target.value)}
              placeholder="Select or type pastor name"
            />
          </FormField>

          <datalist id="rec-people-suggestions">
            {peopleSuggestions.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>

          <FormField id="rec-location" label="Venue / Location (Optional)">
            <TextInput
              id="rec-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Sanctuary, chapel, etc."
            />
          </FormField>
        </div>

        <FormField id="rec-notes" label="Notes (Optional)">
          <TextAreaInput
            id="rec-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Registry volume, page, or remarks..."
          />
        </FormField>
      </form>
    </Modal>
  );
}
