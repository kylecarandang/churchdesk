import {
  enqueueOfflineAction,
  isOfflineError,
  markQueuedOffline,
  readCache,
  writeCache,
} from '../../lib/offlineDb';
import { getSupabase } from '../../lib/supabase';
import { sanitizeSearchTerm } from '../../lib/utils';
import type { OfficialRecord, OfficialRecordType, PaginatedResult } from '../../types/database';

export const RECORDS_PAGE_SIZE = 15;

export interface OfficialRecordInput {
  record_type: OfficialRecordType;
  person_involved: string;
  secondary_person: string | null;
  event_date: string;
  reference_number: string | null;
  officiant: string | null;
  location: string | null;
  notes: string | null;
}

export async function fetchOfficialRecords(params: {
  churchId: string;
  page: number;
  pageSize?: number;
  search?: string;
  recordType?: OfficialRecordType | 'all';
}): Promise<PaginatedResult<OfficialRecord>> {
  const clean = sanitizeSearchTerm(params.search ?? '');
  const recordType = params.recordType ?? 'all';
  const cacheKey = `records_${params.churchId}_${params.page}_${recordType}_${clean}`;

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await readCache<PaginatedResult<OfficialRecord>>(cacheKey);
      if (cached?.data) return cached.data;
    }

    const sb = getSupabase();
    const pageSize = params.pageSize ?? RECORDS_PAGE_SIZE;
    const from = (params.page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = sb
      .from('official_records')
      .select('*', { count: 'exact' })
      .eq('church_id', params.churchId);

    if (recordType !== 'all') {
      query = query.eq('record_type', recordType);
    }

    if (clean) {
      query = query.or(
        `person_involved.ilike.%${clean}%,secondary_person.ilike.%${clean}%,reference_number.ilike.%${clean}%,officiant.ilike.%${clean}%`
      );
    }

    const { data, count, error } = await query
      .order('event_date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) throw error;
    const result = {
      items: (data ?? []) as OfficialRecord[],
      totalCount: count ?? 0,
    };
    await writeCache(cacheKey, '', params.churchId, result);
    return result;
  } catch (error) {
    if (isOfflineError(error)) {
      const cached = await readCache<PaginatedResult<OfficialRecord>>(cacheKey);
      if (cached?.data) return cached.data;
    }
    throw error;
  }
}

export async function createOfficialRecord(
  churchId: string,
  userId: string,
  input: OfficialRecordInput
): Promise<OfficialRecord> {
  const payload = {
    church_id: churchId,
    record_type: input.record_type,
    person_involved: input.person_involved.trim(),
    secondary_person: input.secondary_person?.trim() || null,
    event_date: input.event_date,
    reference_number: input.reference_number?.trim() || null,
    officiant: input.officiant?.trim() || null,
    location: input.location?.trim() || null,
    notes: input.notes?.trim() || null,
    created_by: userId,
    updated_by: userId,
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { data, error } = await sb
      .from('official_records')
      .insert(payload)
      .select('*')
      .single();
    if (error) throw error;
    return data as OfficialRecord;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'official_record_create',
        label: `Add ${payload.record_type} record: ${payload.person_involved}`,
        payload,
      });
      const nowIso = new Date().toISOString();
      return markQueuedOffline({
        id: `offline-${Date.now()}`,
        ...payload,
        created_at: nowIso,
        updated_at: nowIso,
      }) as OfficialRecord;
    }
    throw error;
  }
}

export async function updateOfficialRecord(
  id: string,
  userId: string,
  input: OfficialRecordInput,
  churchId = ''
): Promise<OfficialRecord> {
  const fields = {
    record_type: input.record_type,
    person_involved: input.person_involved.trim(),
    secondary_person: input.secondary_person?.trim() || null,
    event_date: input.event_date,
    reference_number: input.reference_number?.trim() || null,
    officiant: input.officiant?.trim() || null,
    location: input.location?.trim() || null,
    notes: input.notes?.trim() || null,
    updated_by: userId,
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { data, error } = await sb
      .from('official_records')
      .update(fields)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return data as OfficialRecord;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'official_record_update',
        label: `Update ${fields.record_type} record: ${fields.person_involved}`,
        payload: { id, ...fields },
      });
      const nowIso = new Date().toISOString();
      return markQueuedOffline({
        id,
        church_id: churchId,
        ...fields,
        created_by: userId,
        created_at: nowIso,
        updated_at: nowIso,
      }) as OfficialRecord;
    }
    throw error;
  }
}

export async function deleteOfficialRecord(
  id: string,
  offlineMeta?: { userId: string; churchId: string; label: string }
): Promise<{ queued: boolean }> {
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { error } = await sb.from('official_records').delete().eq('id', id);
    if (error) throw error;
    return { queued: false };
  } catch (error) {
    if (isOfflineError(error) && offlineMeta) {
      await enqueueOfflineAction({
        userId: offlineMeta.userId,
        churchId: offlineMeta.churchId,
        action: 'official_record_delete',
        label: `Delete record: ${offlineMeta.label}`,
        payload: { id },
      });
      return { queued: true };
    }
    throw error;
  }
}
