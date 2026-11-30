import { getTodayPH } from '../../lib/format';
import {
  enqueueOfflineAction,
  isOfflineError,
  markQueuedOffline,
  readCache,
  writeCache,
} from '../../lib/offlineDb';
import { getSupabase } from '../../lib/supabase';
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
  const cacheKey = `announcements_${churchId}`;
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await readCache<Announcement[]>(cacheKey);
      if (cached?.data) return cached.data;
    }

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
    const list = (data ?? []) as Announcement[];
    await writeCache(cacheKey, '', churchId, list);
    return list;
  } catch (error) {
    if (isOfflineError(error)) {
      const cached = await readCache<Announcement[]>(cacheKey);
      if (cached?.data) return cached.data;
    }
    throw error;
  }
}

export async function createAnnouncement(
  churchId: string,
  userId: string,
  input: AnnouncementInput
): Promise<Announcement> {
  const payload = {
    church_id: churchId,
    title: input.title.trim(),
    body: input.body.trim(),
    publish_date: input.publish_date,
    expires_on: input.expires_on || null,
    is_pinned: input.is_pinned,
    is_active: input.is_active,
    created_by: userId,
    updated_by: userId,
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { data, error } = await sb.from('announcements').insert(payload).select('*').single();
    if (error) throw error;
    return data as Announcement;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'announcement_create',
        label: `Post announcement: ${payload.title}`,
        payload,
      });
      const nowIso = new Date().toISOString();
      return markQueuedOffline({
        id: `offline-${Date.now()}`,
        ...payload,
        created_at: nowIso,
        updated_at: nowIso,
      }) as Announcement;
    }
    throw error;
  }
}

export async function updateAnnouncement(
  id: string,
  userId: string,
  input: AnnouncementInput,
  churchId = ''
): Promise<Announcement> {
  const fields = {
    title: input.title.trim(),
    body: input.body.trim(),
    publish_date: input.publish_date,
    expires_on: input.expires_on || null,
    is_pinned: input.is_pinned,
    is_active: input.is_active,
    updated_by: userId,
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { data, error } = await sb
      .from('announcements')
      .update(fields)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return data as Announcement;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'announcement_update',
        label: `Update announcement: ${fields.title}`,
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
      }) as Announcement;
    }
    throw error;
  }
}

export async function deleteAnnouncement(
  id: string,
  offlineMeta?: { userId: string; churchId: string; label: string }
): Promise<{ queued: boolean }> {
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { error } = await sb.from('announcements').delete().eq('id', id);
    if (error) throw error;
    return { queued: false };
  } catch (error) {
    if (isOfflineError(error) && offlineMeta) {
      await enqueueOfflineAction({
        userId: offlineMeta.userId,
        churchId: offlineMeta.churchId,
        action: 'announcement_delete',
        label: `Delete announcement: ${offlineMeta.label}`,
        payload: { id },
      });
      return { queued: true };
    }
    throw error;
  }
}
