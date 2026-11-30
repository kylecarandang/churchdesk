import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { SelectInput } from '../../components/forms/SelectInput';
import { TextAreaInput } from '../../components/forms/TextAreaInput';
import { TextInput } from '../../components/forms/TextInput';
import { useUnsavedChanges } from '../../hooks/useUnsavedChanges';
import { getTodayPH } from '../../lib/format';
import { isQueuedOffline } from '../../lib/offlineDb';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import { isValidEmail } from '../../lib/utils';
import type { Member, MembershipStatus } from '../../types/database';
import { createMember, updateMember } from './membersService';

export function MemberFormModal({
  open,
  member,
  churchId,
  userId,
  onClose,
  onSaved,
}: {
  open: boolean;
  member: Member | null;
  churchId: string;
  userId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [dateRegistered, setDateRegistered] = useState(getTodayPH());
  const [status, setStatus] = useState<MembershipStatus>('active');
  const [ministryDepartment, setMinistryDepartment] = useState('');
  const [notes, setNotes] = useState('');

  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { confirmDiscard } = useUnsavedChanges(open && isDirty);

  useEffect(() => {
    if (!open) return;
    if (member) {
      setFirstName(member.first_name);
      setLastName(member.last_name);
      setContactNumber(member.contact_number ?? '');
      setEmail(member.email ?? '');
      setAddress(member.address ?? '');
      setDateRegistered(member.date_registered);
      setStatus(member.membership_status);
      setMinistryDepartment(member.ministry_department ?? '');
      setNotes(member.notes ?? '');
    } else {
      setFirstName('');
      setLastName('');
      setContactNumber('');
      setEmail('');
      setAddress('');
      setDateRegistered(getTodayPH());
      setStatus('active');
      setMinistryDepartment('');
      setNotes('');
    }
    setIsDirty(false);
    setErrorMsg(null);
  }, [open, member]);

  const handleClose = () => {
    if (saving) return;
    if (!confirmDiscard()) return;
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!firstName.trim() || !lastName.trim()) {
      setErrorMsg('Please enter both first name and last name.');
      return;
    }
    if (email.trim() && !isValidEmail(email)) {
      setErrorMsg('Please enter a valid email address or leave it blank.');
      return;
    }
    if (!dateRegistered) {
      setErrorMsg('Please choose the registration date.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        first_name: firstName,
        last_name: lastName,
        contact_number: contactNumber || null,
        email: email || null,
        address: address || null,
        date_registered: dateRegistered,
        membership_status: status,
        ministry_department: ministryDepartment || null,
        notes: notes || null,
      };
      if (member) {
        const res = await updateMember(member.id, userId, payload, churchId);
        onSaved(
          isQueuedOffline(res)
            ? `Saved offline for ${firstName.trim()} ${lastName.trim()}. Will sync automatically when online.`
            : `Updated member record for ${firstName.trim()} ${lastName.trim()}.`
        );
      } else {
        const res = await createMember(churchId, userId, payload);
        onSaved(
          isQueuedOffline(res)
            ? `Saved offline: ${firstName.trim()} ${lastName.trim()} queued to sync when online.`
            : `Added ${firstName.trim()} ${lastName.trim()} to church members.`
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
      title={member ? 'Edit Member' : 'Add Member'}
      subtitle="Fields marked with * are required."
      onClose={handleClose}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="member-form" loading={saving}>
            Save Changes
          </Button>
        </>
      }
    >
      <form
        id="member-form"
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
          <FormField id="member-first-name" label="First Name" required hint="Example: Maria">
            <TextInput
              id="member-first-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="First name"
              required
            />
          </FormField>

          <FormField id="member-last-name" label="Last Name" required hint="Example: Santos">
            <TextInput
              id="member-last-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Last name"
              required
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="member-contact" label="Contact Number" hint="Example: 0917 123 4567">
            <TextInput
              id="member-contact"
              type="tel"
              inputMode="tel"
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
              placeholder="09XX XXX XXXX"
            />
          </FormField>

          <FormField id="member-email" label="Email Address (Optional)" hint="Example: maria@email.com">
            <TextInput
              id="member-email"
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Optional email"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="member-date" label="Date Registered" required>
            <TextInput
              id="member-date"
              type="date"
              value={dateRegistered}
              onChange={(e) => setDateRegistered(e.target.value)}
              required
            />
          </FormField>

          <FormField id="member-status" label="Membership Status" required>
            <SelectInput
              id="member-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as MembershipStatus)}
            >
              <option value="active">Active Member</option>
              <option value="visitor">Regular Visitor</option>
              <option value="inactive">Inactive</option>
              <option value="transferred">Transferred</option>
              <option value="deceased">Deceased</option>
            </SelectInput>
          </FormField>
        </div>

        <FormField
          id="member-ministry"
          label="Ministry / Department (Optional)"
          hint="Example: Youth Ministry, Worship Team, Women's Fellowship"
        >
          <TextInput
            id="member-ministry"
            value={ministryDepartment}
            onChange={(e) => setMinistryDepartment(e.target.value)}
            placeholder="Ministry or small group"
          />
        </FormField>

        <FormField id="member-address" label="Home Address (Optional)" hint="Barangay, City / Municipality">
          <TextInput
            id="member-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, Barangay, City"
          />
        </FormField>

        <FormField id="member-notes" label="Additional Notes (Optional)">
          <TextAreaInput
            id="member-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Family links, baptism note, or pastoral care note..."
          />
        </FormField>
      </form>
    </Modal>
  );
}
