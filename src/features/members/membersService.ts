import {
  enqueueOfflineAction,
  isOfflineError,
  markQueuedOffline,
  readCache,
  writeCache,
} from '../../lib/offlineDb';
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

function membersCacheKey(
  churchId: string,
  page: number,
  status: string,
  search: string
): string {
  return `members_${churchId}_${page}_${status}_${search}`;
}

export async function fetchMembers(params: {
  churchId: string;
  page: number;
  pageSize?: number;
  search?: string;
  status?: MembershipStatus | 'all';
}): Promise<PaginatedResult<Member>> {
  const clean = sanitizeSearchTerm(params.search ?? '');
  const status = params.status ?? 'all';
  const cacheKey = membersCacheKey(params.churchId, params.page, status, clean);

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await readCache<PaginatedResult<Member>>(cacheKey);
      if (cached?.data) return cached.data;
    }

    const sb = getSupabase();
    const pageSize = params.pageSize ?? MEMBERS_PAGE_SIZE;
    const from = (params.page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = sb
      .from('members')
      .select('*', { count: 'exact' })
      .eq('church_id', params.churchId);

    if (status !== 'all') {
      query = query.eq('membership_status', status);
    }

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
    const result = {
      items: (data ?? []) as Member[],
      totalCount: count ?? 0,
    };
    await writeCache(cacheKey, '', params.churchId, result);
    return result;
  } catch (error) {
    if (isOfflineError(error)) {
      const cached = await readCache<PaginatedResult<Member>>(cacheKey);
      if (cached?.data) return cached.data;
    }
    throw error;
  }
}

export async function createMember(
  churchId: string,
  userId: string,
  input: MemberInput
): Promise<Member> {
  const payload = {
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
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { data, error } = await sb.from('members').insert(payload).select('*').single();
    if (error) throw error;
    return data as Member;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'member_create',
        label: `Add member: ${payload.first_name} ${payload.last_name}`,
        payload,
      });
      const nowIso = new Date().toISOString();
      return markQueuedOffline({
        id: `offline-${Date.now()}`,
        ...payload,
        created_at: nowIso,
        updated_at: nowIso,
      }) as Member;
    }
    throw error;
  }
}

export async function updateMember(
  id: string,
  userId: string,
  input: MemberInput,
  churchId = ''
): Promise<Member> {
  const fields = {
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
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { data, error } = await sb
      .from('members')
      .update(fields)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return data as Member;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'member_update',
        label: `Update member: ${fields.first_name} ${fields.last_name}`,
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
      }) as Member;
    }
    throw error;
  }
}

export async function deleteMember(
  id: string,
  offlineMeta?: { userId: string; churchId: string; label: string }
): Promise<{ queued: boolean }> {
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { error } = await sb.from('members').delete().eq('id', id);
    if (error) throw error;
    return { queued: false };
  } catch (error) {
    if (isOfflineError(error) && offlineMeta) {
      await enqueueOfflineAction({
        userId: offlineMeta.userId,
        churchId: offlineMeta.churchId,
        action: 'member_delete',
        label: `Delete member: ${offlineMeta.label}`,
        payload: { id },
      });
      return { queued: true };
    }
    throw error;
  }
}
