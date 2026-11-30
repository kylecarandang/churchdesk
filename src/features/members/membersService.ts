import { getSupabase } from '../../lib/supabase';
import { sanitizeSearchTerm } from '../../lib/utils';
import type { Member, MembershipStatus, PaginatedResult } from '../../types/database';

export const MEMBERS_PAGE_SIZE = 15;

export interface MemberInput {
  first_name: string;
  last_name: string;
  contact_number: string | null;
  email: string | null;
  address: string | null;
  date_registered: string;
  membership_status: MembershipStatus;
  ministry_department: string | null;
  notes: string | null;
}

export async function fetchMembers(params: {
  churchId: string;
  page: number;
  pageSize?: number;
  search?: string;
  status?: MembershipStatus | 'all';
}): Promise<PaginatedResult<Member>> {
  const sb = getSupabase();
  const pageSize = params.pageSize ?? MEMBERS_PAGE_SIZE;
  const from = (params.page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = sb
    .from('members')
    .select('*', { count: 'exact' })
    .eq('church_id', params.churchId);

  if (params.status && params.status !== 'all') {
    query = query.eq('membership_status', params.status);
  }

  const clean = sanitizeSearchTerm(params.search ?? '');
  if (clean) {
    query = query.or(
      `first_name.ilike.%${clean}%,last_name.ilike.%${clean}%,contact_number.ilike.%${clean}%,ministry_department.ilike.%${clean}%`
    );
  }

  const { data, count, error } = await query
    .order('last_name', { ascending: true })
    .order('first_name', { ascending: true })
    .range(from, to);

  if (error) throw error;
  return {
    items: (data ?? []) as Member[],
    totalCount: count ?? 0,
  };
}

export async function createMember(
  churchId: string,
  userId: string,
  input: MemberInput
): Promise<Member> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('members')
    .insert({
      church_id: churchId,
      first_name: input.first_name.trim(),
      last_name: input.last_name.trim(),
      contact_number: input.contact_number?.trim() || null,
      email: input.email?.trim() || null,
      address: input.address?.trim() || null,
      date_registered: input.date_registered,
      membership_status: input.membership_status,
      ministry_department: input.ministry_department?.trim() || null,
      notes: input.notes?.trim() || null,
      created_by: userId,
      updated_by: userId,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as Member;
}

export async function updateMember(
  id: string,
  userId: string,
  input: MemberInput
): Promise<Member> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('members')
    .update({
      first_name: input.first_name.trim(),
      last_name: input.last_name.trim(),
      contact_number: input.contact_number?.trim() || null,
      email: input.email?.trim() || null,
      address: input.address?.trim() || null,
      date_registered: input.date_registered,
      membership_status: input.membership_status,
      ministry_department: input.ministry_department?.trim() || null,
      notes: input.notes?.trim() || null,
      updated_by: userId,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data as Member;
}

export async function deleteMember(id: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from('members').delete().eq('id', id);
  if (error) throw error;
}
