import { getSupabase } from '../../lib/supabase';
import { sanitizeFileName, sanitizeSearchTerm } from '../../lib/utils';
import type { ChurchDocument, DocumentCategory, PaginatedResult } from '../../types/database';

export const DOCUMENTS_PAGE_SIZE = 15;

export async function fetchAdminDocuments(params: {
  churchId: string;
  page: number;
  pageSize?: number;
  search?: string;
  category?: DocumentCategory | 'all';
}): Promise<PaginatedResult<ChurchDocument>> {
  const sb = getSupabase();
  const pageSize = params.pageSize ?? DOCUMENTS_PAGE_SIZE;
  const from = (params.page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = sb
    .from('documents')
    .select('*', { count: 'exact' })
    .eq('church_id', params.churchId)
    .eq('is_financial', false)
    .eq('bucket_name', 'church-documents');

  if (params.category && params.category !== 'all') {
    query = query.eq('category', params.category);
  }

  const clean = sanitizeSearchTerm(params.search ?? '');
  if (clean) {
    query = query.or(`title.ilike.%${clean}%,file_name.ilike.%${clean}%`);
  }

  const { data, count, error } = await query
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw error;
  return {
    items: (data ?? []) as ChurchDocument[],
    totalCount: count ?? 0,
  };
}

export async function uploadChurchDocument(params: {
  churchId: string;
  userId: string;
  title: string;
  category: DocumentCategory;
  notes: string | null;
  file: File;
  isFinancial: boolean;
}): Promise<ChurchDocument> {
  const sb = getSupabase();
  const bucket = params.isFinancial ? 'financial-documents' : 'church-documents';
  const uniquePrefix = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
  const safeName = sanitizeFileName(params.file.name);
  const storagePath = `${params.churchId}/${uniquePrefix}-${safeName}`;

  const { error: uploadError } = await sb.storage
    .from(bucket)
    .upload(storagePath, params.file, {
      contentType: params.file.type || 'application/octet-stream',
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data, error: dbError } = await sb
    .from('documents')
    .insert({
      church_id: params.churchId,
      title: params.title.trim(),
      category: params.category,
      bucket_name: bucket,
      storage_path: storagePath,
      file_name: params.file.name,
      file_size: params.file.size,
      mime_type: params.file.type || 'application/octet-stream',
      is_financial: params.isFinancial,
      notes: params.notes?.trim() || null,
      uploaded_by: params.userId,
    })
    .select('*')
    .single();

  if (dbError) {
    // Roll back storage upload if metadata insert fails
    await sb.storage.from(bucket).remove([storagePath]);
    throw dbError;
  }

  return data as ChurchDocument;
}

export async function getPrivateDocumentUrl(
  bucketName: 'church-documents' | 'financial-documents',
  storagePath: string
): Promise<string> {
  const sb = getSupabase();
  const { data, error } = await sb.storage
    .from(bucketName)
    .createSignedUrl(storagePath, 60);

  if (error) throw error;
  return data.signedUrl;
}

export async function deleteChurchDocument(doc: Pick<ChurchDocument, 'id' | 'bucket_name' | 'storage_path'>): Promise<void> {
  const sb = getSupabase();
  const { error: storageError } = await sb.storage
    .from(doc.bucket_name)
    .remove([doc.storage_path]);
  if (storageError) {
    throw storageError;
  }

  const { error: dbError } = await sb.from('documents').delete().eq('id', doc.id);
  if (dbError) throw dbError;
}
