import { getSupabase } from '../../lib/supabase';
import type { SupportRequest, SupportSection, SupportStatus } from '../../types/database';

export interface SupportRequestInput {
  affected_section: SupportSection;
  problem_category: string;
  issue_type: string;
  description: string;
}

export async function fetchSupportRequests(churchId: string): Promise<SupportRequest[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('support_requests')
    .select('*')
    .eq('church_id', churchId)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) throw error;
  return (data ?? []) as SupportRequest[];
}

export async function createSupportRequest(
  churchId: string,
  userId: string,
  submittedByName: string,
  input: SupportRequestInput
): Promise<SupportRequest> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('support_requests')
    .insert({
      church_id: churchId,
      submitted_by: userId,
      submitted_by_name: submittedByName,
      affected_section: input.affected_section,
      problem_category: input.problem_category.trim(),
      issue_type: input.issue_type.trim(),
      description: input.description.trim(),
      status: 'submitted',
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as SupportRequest;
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
