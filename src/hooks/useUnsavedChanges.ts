import { useCallback, useEffect } from 'react';

export function useUnsavedChanges(
  isDirty: boolean,
  draftKey?: string,
  draftData?: unknown
) {
  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (!draftKey || !isDirty || draftData === undefined) return;
    try {
      sessionStorage.setItem(`churchdesk_draft_${draftKey}`, JSON.stringify(draftData));
    } catch {
      // Ignore sessionStorage quota issues
    }
  }, [draftKey, isDirty, draftData]);

  const confirmDiscard = useCallback((): boolean => {
    if (!isDirty) return true;
    return window.confirm('You have unsaved changes. Leave without saving?');
  }, [isDirty]);

  const loadDraft = useCallback(<T,>(): T | null => {
    if (!draftKey) return null;
    try {
      const raw = sessionStorage.getItem(`churchdesk_draft_${draftKey}`);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }, [draftKey]);

  const clearDraft = useCallback(() => {
    if (!draftKey) return;
    try {
      sessionStorage.removeItem(`churchdesk_draft_${draftKey}`);
    } catch {
      // Ignore
    }
  }, [draftKey]);

  return { confirmDiscard, loadDraft, clearDraft };
}
