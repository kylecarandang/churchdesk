import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { SelectInput } from '../../components/forms/SelectInput';
import { TextInput } from '../../components/forms/TextInput';
import { useUnsavedChanges } from '../../hooks/useUnsavedChanges';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../../lib/finance';
import { getTodayPH } from '../../lib/format';
import { isQueuedOffline } from '../../lib/offlineDb';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import { validatePositiveAmount } from '../../lib/utils';
import type { FinancialTransaction, TransactionType } from '../../types/database';
import { uploadChurchDocument } from '../documents/documentsService';
import { createTransaction, updateTransaction } from './financeService';

const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

export function TransactionFormModal({
  open,
  transactionType,
  transaction,
  churchId,
  userId,
  onClose,
  onSaved,
}: {
  open: boolean;
  transactionType: TransactionType;
  transaction: FinancialTransaction | null;
  churchId: string;
  userId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const categories = transactionType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const [txDate, setTxDate] = useState(getTodayPH());
  const [category, setCategory] = useState<string>(categories[0]);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [departmentName, setDepartmentName] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { confirmDiscard } = useUnsavedChanges(open && isDirty);

  useEffect(() => {
    if (!open) return;
    if (transaction) {
      setTxDate(transaction.transaction_date);
      setCategory(transaction.category);
      setAmount(String(transaction.amount));
      setDescription(transaction.description);
      setReferenceNumber(transaction.reference_number ?? '');
      setDepartmentName(transaction.department_name ?? '');
    } else {
      setTxDate(getTodayPH());
      setCategory(categories[0]);
      setAmount('');
      setDescription('');
      setReferenceNumber('');
      setDepartmentName('');
    }
    setReceiptFile(null);
    setIsDirty(false);
    setErrorMsg(null);
  }, [open, transaction, categories]);

  const handleClose = () => {
    if (saving) return;
    if (!confirmDiscard()) return;
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!txDate) {
      setErrorMsg('Please choose a transaction date.');
      return;
    }

    const amountCheck = validatePositiveAmount(amount);
    if (!amountCheck.valid) {
      setErrorMsg(amountCheck.error ?? 'Please enter a valid positive amount.');
      return;
    }

    if (!description.trim()) {
      setErrorMsg('Please enter a short description.');
      return;
    }

    if (receiptFile) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setErrorMsg(
          'Receipt file uploads require an internet connection. Remove the file attachment to queue this entry offline, or wait until you are back online.'
        );
        return;
      }
      if (receiptFile.size > MAX_RECEIPT_BYTES) {
        setErrorMsg('Receipt file must be 10 MB or smaller.');
        return;
      }
    }

    setSaving(true);
    try {
      let receiptDocId = transaction?.receipt_document_id ?? null;

      if (receiptFile) {
        const uploaded = await uploadChurchDocument({
          churchId,
          userId,
          title: `Receipt - ${description.trim().slice(0, 60)}`,
          category: 'financial',
          notes: `Attached to ${transactionType} on ${txDate}`,
          file: receiptFile,
          isFinancial: true,
        });
        receiptDocId = uploaded.id;
      }

      const payload = {
        transaction_type: transactionType,
        category,
        amount: amountCheck.value,
        transaction_date: txDate,
        description,
        reference_number: referenceNumber || null,
        department_name: departmentName || null,
        receipt_document_id: receiptDocId,
      };

      if (transaction) {
        const res = await updateTransaction(transaction.id, userId, payload, churchId);
        onSaved(
          isQueuedOffline(res)
            ? `Saved offline: ${transactionType} update queued to sync when online.`
            : `Updated ${transactionType === 'income' ? 'income' : 'expense'} entry.`
        );
      } else {
        const res = await createTransaction(churchId, userId, payload);
        onSaved(
          isQueuedOffline(res)
            ? `Saved offline: ${transactionType} entry queued to sync when online.`
            : `Saved ${transactionType === 'income' ? 'income' : 'expense'} entry.`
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

  const title = transaction
    ? transactionType === 'income'
      ? 'Edit Income Entry'
      : 'Edit Expense Entry'
    : transactionType === 'income'
      ? 'Record Income'
      : 'Add Expense';

  return (
    <Modal
      open={open}
      title={title}
      subtitle="All amounts are recorded in Philippine Pesos (₱)."
      onClose={handleClose}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="tx-form" loading={saving}>
            Save Changes
          </Button>
        </>
      }
    >
      <form
        id="tx-form"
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
          <FormField id="tx-date" label="Date" required>
            <TextInput
              id="tx-date"
              type="date"
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              required
            />
          </FormField>

          <FormField id="tx-category" label="Category" required>
            <SelectInput
              id="tx-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </SelectInput>
          </FormField>
        </div>

        <FormField
          id="tx-amount"
          label="Amount (PHP ₱)"
          required
          hint="Example: 2500.00"
        >
          <TextInput
            id="tx-amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="tabular-nums"
            required
          />
        </FormField>

        <FormField
          id="tx-description"
          label="Description"
          required
          hint={
            transactionType === 'income'
              ? 'Example: Sunday Morning Worship Service Offering'
              : 'Example: Meralco electricity bill for February'
          }
        >
          <TextInput
            id="tx-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Clear summary of this entry"
            required
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            id="tx-ref"
            label={transactionType === 'income' ? 'Reference / Envelope # (Optional)' : 'Receipt / OR # (Optional)'}
            hint="Example: OR-2026-041"
          >
            <TextInput
              id="tx-ref"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="Optional reference"
            />
          </FormField>

          <FormField
            id="tx-dept"
            label="Ministry / Fund (Optional)"
            hint="Example: Youth Ministry, Missions"
          >
            <TextInput
              id="tx-dept"
              value={departmentName}
              onChange={(e) => setDepartmentName(e.target.value)}
              placeholder="Optional ministry"
            />
          </FormField>
        </div>

        <FormField
          id="tx-receipt"
          label="Supporting Receipt Image or PDF (Optional)"
          hint="Stored privately in financial-documents (max 10 MB)"
        >
          <input
            id="tx-receipt"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
            className="block w-full min-h-[44px] rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm text-ink-800 file:mr-3 file:rounded-lg file:border-0 file:bg-forest-700 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white cursor-pointer"
          />
        </FormField>
      </form>
    </Modal>
  );
}
