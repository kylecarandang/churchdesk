import { getSupabase } from '../../lib/supabase';
import { getTodayPH } from '../../lib/format';
import type { Announcement } from '../../types/database';

export interface AnnouncementInput {
  title: string;
  body: string;
  publish_date: string;
  expires_on: string | null;
  is_pinned: boolean;
  is_active: boolean;
}

export async function fetchActiveAnnouncements(churchId: string): Promise<Announcement[]> {
  const sb = getSupabase();
  const today = getTodayPH();

  const { data, error } = await sb
    .from('announcements')
    .select('*')
    .eq('church_id', churchId)
    .eq('is_active', true)
    .lte('publish_date', today)
    .or(`expires_on.is.null,expires_on.gte.${today}`)
    .order('is_pinned', { ascending: false })
    .order('publish_date', { ascending: false })
    .limit(6);

  if (error) throw error;
  return (data ?? []) as Announcement[];
}

export async function createAnnouncement(
  churchId: string,
  userId: string,
  input: AnnouncementInput
): Promise<Announcement> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('announcements')
    .insert({
      church_id: churchId,
      title: input.title.trim(),
      body: input.body.trim(),
      publish_date: input.publish_date,
      expires_on: input.expires_on || null,
      is_pinned: input.is_pinned,
      is_active: input.is_active,
      created_by: userId,
      updated_by: userId,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as Announcement;
}

export async function updateAnnouncement(
  id: string,
  userId: string,
  input: AnnouncementInput
): Promise<Announcement> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('announcements')
    .update({
      title: input.title.trim(),
      body: input.body.trim(),
      publish_date: input.publish_date,
      expires_on: input.expires_on || null,
      is_pinned: input.is_pinned,
      is_active: input.is_active,
      updated_by: userId,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data as Announcement;
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from('announcements').delete().eq('id', id);
  if (error) throw error;
}
