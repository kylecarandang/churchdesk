import { useState, type FormEvent } from 'react';
import { Upload } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { SelectInput } from '../../components/forms/SelectInput';
import { TextAreaInput } from '../../components/forms/TextAreaInput';
import { TextInput } from '../../components/forms/TextInput';
import { formatFileSize } from '../../lib/format';
import { getFriendlyErrorMessage } from '../../lib/supabase';
import type { DocumentCategory } from '../../types/database';
import { uploadChurchDocument } from './documentsService';

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export function DocumentUploadModal({
  open,
  churchId,
  userId,
  onClose,
  onUploaded,
}: {
  open: boolean;
  churchId: string;
  userId: string;
  onClose: () => void;
  onUploaded: (message: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('administrative');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reset = () => {
    setTitle('');
    setCategory('administrative');
    setNotes('');
    setFile(null);
    setErrorMsg(null);
  };

  const handleClose = () => {
    if (uploading) return;
    reset();
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setErrorMsg('Please enter a document title.');
      return;
    }
    if (!file) {
      setErrorMsg('Please choose a file from your device.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg('File size must be 10 MB or smaller.');
      return;
    }

    setUploading(true);
    try {
      await uploadChurchDocument({
        churchId,
        userId,
        title,
        category,
        notes: notes || null,
        file,
        isFinancial: false,
      });
      onUploaded(`Uploaded "${title.trim()}" securely to private church storage.`);
      reset();
      onClose();
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Upload Church Document"
      subtitle="Files are stored privately for authorized church staff only."
      onClose={handleClose}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={uploading}>
            Cancel
          </Button>
          <Button type="submit" form="doc-upload-form" loading={uploading} icon={<Upload className="h-4 w-4" />}>
            Upload Document
          </Button>
        </>
      }
    >
      <form id="doc-upload-form" onSubmit={handleSubmit} className="space-y-4">
        {errorMsg ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {errorMsg}
          </div>
        ) : null}

        <FormField id="doc-title" label="Document Title" required hint="Example: 2026 Church Directory or SEC Registration Copy">
          <TextInput
            id="doc-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Descriptive document title"
            required
          />
        </FormField>

        <FormField id="doc-category" label="Category" required>
          <SelectInput
            id="doc-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as DocumentCategory)}
          >
            <option value="administrative">Administrative</option>
            <option value="official_record">Official Record Attachment</option>
            <option value="ministry">Ministry File</option>
            <option value="policy">Church Policy / Bylaws</option>
            <option value="other">Other</option>
          </SelectInput>
        </FormField>

        <FormField id="doc-file" label="Select File" required hint="PDF, image, or document up to 10 MB">
          <input
            id="doc-file"
            type="file"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.txt"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full min-h-[44px] rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm text-ink-800 file:mr-3 file:rounded-lg file:border-0 file:bg-forest-700 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-forest-800 cursor-pointer"
          />
          {file ? (
            <p className="text-xs text-forest-800 mt-1">
              Selected: {file.name} ({formatFileSize(file.size)})
            </p>
          ) : null}
        </FormField>

        <FormField id="doc-notes" label="Notes (Optional)">
          <TextAreaInput
            id="doc-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Brief description of what this document contains..."
          />
        </FormField>
      </form>
    </Modal>
  );
}
