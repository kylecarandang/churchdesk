import {
  enqueueOfflineAction,
  isOfflineError,
  markQueuedOffline,
  readCache,
  writeCache,
} from '../../lib/offlineDb';
import { getSupabase } from '../../lib/supabase';
import type { SupportRequest, SupportSection, SupportStatus } from '../../types/database';

export interface SupportRequestInput {
  affected_section: SupportSection;
  problem_category: string;
  issue_type: string;
  description: string;
}

export async function fetchSupportRequests(churchId: string): Promise<SupportRequest[]> {
  const cacheKey = `support_${churchId}`;
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await readCache<SupportRequest[]>(cacheKey);
      if (cached?.data) return cached.data;
    }

    const sb = getSupabase();
    const { data, error } = await sb
      .from('support_requests')
      .select('*')
      .eq('church_id', churchId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;
    const list = (data ?? []) as SupportRequest[];
    await writeCache(cacheKey, '', churchId, list);
    return list;
  } catch (error) {
    if (isOfflineError(error)) {
      const cached = await readCache<SupportRequest[]>(cacheKey);
      if (cached?.data) return cached.data;
    }
    throw error;
  }
}

export async function createSupportRequest(
  churchId: string,
  userId: string,
  submittedByName: string,
  input: SupportRequestInput
): Promise<SupportRequest> {
  const payload = {
    church_id: churchId,
    submitted_by: userId,
    submitted_by_name: submittedByName,
    affected_section: input.affected_section,
    problem_category: input.problem_category.trim(),
    issue_type: input.issue_type.trim(),
    description: input.description.trim(),
    status: 'submitted' as SupportStatus,
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { data, error } = await sb
      .from('support_requests')
      .insert(payload)
      .select('*')
      .single();
    if (error) throw error;
    return data as SupportRequest;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'support_create',
        label: `Support request: ${payload.issue_type}`,
        payload,
      });
      const nowIso = new Date().toISOString();
      return markQueuedOffline({
        id: `offline-${Date.now()}`,
        ...payload,
        resolution_notes: null,
        reviewed_by: null,
        created_at: nowIso,
        updated_at: nowIso,
      }) as SupportRequest;
    }
    throw error;
  }
}

export async function updateSupportRequestStatus(
  id: string,
  reviewerId: string,
  status: SupportStatus,
  resolutionNotes: string | null
): Promise<SupportRequest> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('support_requests')
    .update({
      status,
      resolution_notes: resolutionNotes?.trim() || null,
      reviewed_by: reviewerId,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data as SupportRequest;
}
