import { getTodayPH } from '../../lib/format';
import {
  enqueueOfflineAction,
  isOfflineError,
  markQueuedOffline,
  readCache,
  writeCache,
} from '../../lib/offlineDb';
import { getSupabase } from '../../lib/supabase';
import { sanitizeSearchTerm } from '../../lib/utils';
import type {
  ChurchEvent,
  EventCategory,
  EventStatus,
  PaginatedResult,
  VolunteerAssignment,
  VolunteerStatus,
} from '../../types/database';

export const EVENTS_PAGE_SIZE = 15;
export const VOLUNTEERS_PAGE_SIZE = 15;

export const EVENT_CATEGORY_OPTIONS: Array<{ value: EventCategory; label: string }> = [
  { value: 'worship_service', label: 'Worship Service' },
  { value: 'prayer_meeting', label: 'Prayer Meeting' },
  { value: 'bible_study', label: 'Bible Study' },
  { value: 'wedding', label: 'Wedding' },
  { value: 'baptism', label: 'Baptism' },
  { value: 'church_gathering', label: 'Church Gathering' },
  { value: 'ministry_activity', label: 'Ministry Activity' },
  { value: 'other', label: 'Other Activity' },
];

export const EVENT_CATEGORY_LABEL: Record<EventCategory, string> = Object.fromEntries(
  EVENT_CATEGORY_OPTIONS.map((item) => [item.value, item.label])
) as Record<EventCategory, string>;

export interface EventInput {
  title: string;
  category: EventCategory;
  event_date: string;
  start_time: string;
  end_time: string | null;
  venue: string;
  description: string | null;
  coordinator_name: string | null;
  ministry_department: string | null;
  status: EventStatus;
}

export async function fetchEvents(params: {
  churchId: string;
  page: number;
  pageSize?: number;
  timeframe: 'upcoming' | 'past' | 'all';
  category?: EventCategory | 'all';
  search?: string;
}): Promise<PaginatedResult<ChurchEvent>> {
  const clean = sanitizeSearchTerm(params.search ?? '');
  const category = params.category ?? 'all';
  const cacheKey = `events_${params.churchId}_${params.page}_${params.timeframe}_${category}_${clean}`;

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await readCache<PaginatedResult<ChurchEvent>>(cacheKey);
      if (cached?.data) return cached.data;
    }

    const sb = getSupabase();
    const pageSize = params.pageSize ?? EVENTS_PAGE_SIZE;
    const from = (params.page - 1) * pageSize;
    const to = from + pageSize - 1;
    const today = getTodayPH();

    let query = sb
      .from('events')
      .select('*', { count: 'exact' })
      .eq('church_id', params.churchId);

    if (params.timeframe === 'upcoming') {
      query = query.gte('event_date', today);
    } else if (params.timeframe === 'past') {
      query = query.lt('event_date', today);
    }

    if (category !== 'all') {
      query = query.eq('category', category);
    }

    if (clean) {
      query = query.or(
        `title.ilike.%${clean}%,venue.ilike.%${clean}%,coordinator_name.ilike.%${clean}%,ministry_department.ilike.%${clean}%`
      );
    }

    const ascending = params.timeframe === 'upcoming';
    const { data, count, error } = await query
      .order('event_date', { ascending })
      .order('start_time', { ascending: true })
      .range(from, to);

    if (error) throw error;
    const result = {
      items: (data ?? []) as ChurchEvent[],
      totalCount: count ?? 0,
    };
    await writeCache(cacheKey, '', params.churchId, result);
    return result;
  } catch (error) {
    if (isOfflineError(error)) {
      const cached = await readCache<PaginatedResult<ChurchEvent>>(cacheKey);
      if (cached?.data) return cached.data;
    }
    throw error;
  }
}

export async function fetchEventsForMonth(
  churchId: string,
  year: number,
  month: number
): Promise<ChurchEvent[]> {
  const cacheKey = `events_month_${churchId}_${year}_${month}`;
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await readCache<ChurchEvent[]>(cacheKey);
      if (cached?.data) return cached.data;
    }

    const sb = getSupabase();
    const pad2 = (n: number) => String(n).padStart(2, '0');
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const startDate = `${year}-${pad2(month)}-01`;
    const endDate = `${year}-${pad2(month)}-${pad2(lastDay)}`;

    const { data, error } = await sb
      .from('events')
      .select('*')
      .eq('church_id', churchId)
      .gte('event_date', startDate)
      .lte('event_date', endDate)
      .order('event_date', { ascending: true })
      .order('start_time', { ascending: true })
      .limit(200);

    if (error) throw error;
    const list = (data ?? []) as ChurchEvent[];
    await writeCache(cacheKey, '', churchId, list);
    return list;
  } catch (error) {
    if (isOfflineError(error)) {
      const cached = await readCache<ChurchEvent[]>(cacheKey);
      if (cached?.data) return cached.data;
    }
    throw error;
  }
}

export async function fetchUpcomingEventsSimple(churchId: string): Promise<ChurchEvent[]> {
  const cacheKey = `events_upcoming_simple_${churchId}`;
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await readCache<ChurchEvent[]>(cacheKey);
      if (cached?.data) return cached.data;
    }

    const sb = getSupabase();
    const today = getTodayPH();
    const { data, error } = await sb
      .from('events')
      .select('*')
      .eq('church_id', churchId)
      .gte('event_date', today)
      .order('event_date', { ascending: true })
      .order('start_time', { ascending: true })
      .limit(100);

    if (error) throw error;
    const list = (data ?? []) as ChurchEvent[];
    await writeCache(cacheKey, '', churchId, list);
    return list;
  } catch (error) {
    if (isOfflineError(error)) {
      const cached = await readCache<ChurchEvent[]>(cacheKey);
      if (cached?.data) return cached.data;
    }
    throw error;
  }
}

export async function createEvent(
  churchId: string,
  userId: string,
  input: EventInput
): Promise<ChurchEvent> {
  const payload = {
    church_id: churchId,
    title: input.title.trim(),
    category: input.category,
    event_date: input.event_date,
    start_time: input.start_time,
    end_time: input.end_time || null,
    venue: input.venue.trim(),
    description: input.description?.trim() || null,
    coordinator_name: input.coordinator_name?.trim() || null,
    ministry_department: input.ministry_department?.trim() || null,
    status: input.status,
    created_by: userId,
    updated_by: userId,
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { data, error } = await sb.from('events').insert(payload).select('*').single();
    if (error) throw error;
    return data as ChurchEvent;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'event_create',
        label: `Create event: ${payload.title}`,
        payload,
      });
      const nowIso = new Date().toISOString();
      return markQueuedOffline({
        id: `offline-${Date.now()}`,
        ...payload,
        created_at: nowIso,
        updated_at: nowIso,
      }) as ChurchEvent;
    }
    throw error;
  }
}

export async function updateEvent(
  id: string,
  userId: string,
  input: EventInput,
  churchId = ''
): Promise<ChurchEvent> {
  const fields = {
    title: input.title.trim(),
    category: input.category,
    event_date: input.event_date,
    start_time: input.start_time,
    end_time: input.end_time || null,
    venue: input.venue.trim(),
    description: input.description?.trim() || null,
    coordinator_name: input.coordinator_name?.trim() || null,
    ministry_department: input.ministry_department?.trim() || null,
    status: input.status,
    updated_by: userId,
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { data, error } = await sb.from('events').update(fields).eq('id', id).select('*').single();
    if (error) throw error;
    return data as ChurchEvent;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'event_update',
        label: `Update event: ${fields.title}`,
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
      }) as ChurchEvent;
    }
    throw error;
  }
}

export async function deleteEvent(
  id: string,
  offlineMeta?: { userId: string; churchId: string; label: string }
): Promise<{ queued: boolean }> {
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { error } = await sb.from('events').delete().eq('id', id);
    if (error) throw error;
    return { queued: false };
  } catch (error) {
    if (isOfflineError(error) && offlineMeta) {
      await enqueueOfflineAction({
        userId: offlineMeta.userId,
        churchId: offlineMeta.churchId,
        action: 'event_delete',
        label: `Delete event: ${offlineMeta.label}`,
        payload: { id },
      });
      return { queued: true };
    }
    throw error;
  }
}

export interface VolunteerInput {
  event_id: string | null;
  volunteer_name: string;
  role_task: string;
  ministry_team: string;
  assignment_date: string;
  status: VolunteerStatus;
  notes: string | null;
}

export async function fetchVolunteerAssignments(params: {
  churchId: string;
  page: number;
  pageSize?: number;
  search?: string;
  status?: VolunteerStatus | 'all';
}): Promise<PaginatedResult<VolunteerAssignment>> {
  const clean = sanitizeSearchTerm(params.search ?? '');
  const status = params.status ?? 'all';
  const cacheKey = `volunteers_${params.churchId}_${params.page}_${status}_${clean}`;

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await readCache<PaginatedResult<VolunteerAssignment>>(cacheKey);
      if (cached?.data) return cached.data;
    }

    const sb = getSupabase();
    const pageSize = params.pageSize ?? VOLUNTEERS_PAGE_SIZE;
    const from = (params.page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = sb
      .from('volunteer_assignments')
      .select('*, event:events(id, title, event_date)', { count: 'exact' })
      .eq('church_id', params.churchId);

    if (status !== 'all') {
      query = query.eq('status', status);
    }

    if (clean) {
      query = query.or(
        `volunteer_name.ilike.%${clean}%,role_task.ilike.%${clean}%,ministry_team.ilike.%${clean}%`
      );
    }

    const { data, count, error } = await query
      .order('assignment_date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) throw error;
    const result = {
      items: (data ?? []) as VolunteerAssignment[],
      totalCount: count ?? 0,
    };
    await writeCache(cacheKey, '', params.churchId, result);
    return result;
  } catch (error) {
    if (isOfflineError(error)) {
      const cached = await readCache<PaginatedResult<VolunteerAssignment>>(cacheKey);
      if (cached?.data) return cached.data;
    }
    throw error;
  }
}

export async function createVolunteerAssignment(
  churchId: string,
  userId: string,
  input: VolunteerInput
): Promise<VolunteerAssignment> {
  const payload = {
    church_id: churchId,
    event_id: input.event_id || null,
    volunteer_name: input.volunteer_name.trim(),
    role_task: input.role_task.trim(),
    ministry_team: input.ministry_team.trim() || 'General Ministry',
    assignment_date: input.assignment_date,
    status: input.status,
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
      .from('volunteer_assignments')
      .insert(payload)
      .select('*, event:events(id, title, event_date)')
      .single();
    if (error) throw error;
    return data as VolunteerAssignment;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'volunteer_create',
        label: `Assign volunteer: ${payload.volunteer_name}`,
        payload,
      });
      const nowIso = new Date().toISOString();
      return markQueuedOffline({
        id: `offline-${Date.now()}`,
        ...payload,
        created_at: nowIso,
        updated_at: nowIso,
      }) as VolunteerAssignment;
    }
    throw error;
  }
}

export async function updateVolunteerAssignment(
  id: string,
  userId: string,
  input: VolunteerInput,
  churchId = ''
): Promise<VolunteerAssignment> {
  const fields = {
    event_id: input.event_id || null,
    volunteer_name: input.volunteer_name.trim(),
    role_task: input.role_task.trim(),
    ministry_team: input.ministry_team.trim() || 'General Ministry',
    assignment_date: input.assignment_date,
    status: input.status,
    notes: input.notes?.trim() || null,
    updated_by: userId,
  };

  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { data, error } = await sb
      .from('volunteer_assignments')
      .update(fields)
      .eq('id', id)
      .select('*, event:events(id, title, event_date)')
      .single();
    if (error) throw error;
    return data as VolunteerAssignment;
  } catch (error) {
    if (isOfflineError(error)) {
      await enqueueOfflineAction({
        userId,
        churchId,
        action: 'volunteer_update',
        label: `Update volunteer: ${fields.volunteer_name}`,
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
      }) as VolunteerAssignment;
    }
    throw error;
  }
}

export async function deleteVolunteerAssignment(
  id: string,
  offlineMeta?: { userId: string; churchId: string; label: string }
): Promise<{ queued: boolean }> {
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Failed to fetch');
    }
    const sb = getSupabase();
    const { error } = await sb.from('volunteer_assignments').delete().eq('id', id);
    if (error) throw error;
    return { queued: false };
  } catch (error) {
    if (isOfflineError(error) && offlineMeta) {
      await enqueueOfflineAction({
        userId: offlineMeta.userId,
        churchId: offlineMeta.churchId,
        action: 'volunteer_delete',
        label: `Remove volunteer: ${offlineMeta.label}`,
        payload: { id },
      });
      return { queued: true };
    }
    throw error;
  }
}
