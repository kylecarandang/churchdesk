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
  const sb = getSupabase();
  const pageSize = params.pageSize ?? RECORDS_PAGE_SIZE;
  const from = (params.page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = sb
    .from('official_records')
    .select('*', { count: 'exact' })
    .eq('church_id', params.churchId);

  if (params.recordType && params.recordType !== 'all') {
    query = query.eq('record_type', params.recordType);
  }

  const clean = sanitizeSearchTerm(params.search ?? '');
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
  return {
    items: (data ?? []) as OfficialRecord[],
    totalCount: count ?? 0,
  };
}

export async function createOfficialRecord(
  churchId: string,
  userId: string,
  input: OfficialRecordInput
): Promise<OfficialRecord> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('official_records')
    .insert({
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
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as OfficialRecord;
}

export async function updateOfficialRecord(
  id: string,
  userId: string,
  input: OfficialRecordInput
): Promise<OfficialRecord> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('official_records')
    .update({
      record_type: input.record_type,
      person_involved: input.person_involved.trim(),
      secondary_person: input.secondary_person?.trim() || null,
      event_date: input.event_date,
      reference_number: input.reference_number?.trim() || null,
      officiant: input.officiant?.trim() || null,
      location: input.location?.trim() || null,
      notes: input.notes?.trim() || null,
      updated_by: userId,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data as OfficialRecord;
}

export async function deleteOfficialRecord(id: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from('official_records').delete().eq('id', id);
  if (error) throw error;
}
