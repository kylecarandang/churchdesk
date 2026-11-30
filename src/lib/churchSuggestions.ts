import { isOfflineError, readCache, writeCache } from './offlineDb';
import { getSupabase } from './supabase';

export const COMMON_MINISTRIES = [
  'Worship & Music',
  'Pastoral & Teaching',
  "Children's Ministry",
  'Youth Ministry',
  'Young Adults',
  "Men's Ministry",
  "Women's Fellowship",
  'Ushering & Hospitality',
  'Technical & Media',
  'Missions & Outreach',
  'Intercessory & Prayer',
  'Administration',
] as const;

export const COMMON_VOLUNTEER_ROLES = [
  'Worship Leader',
  'Song Leader',
  'Keyboardist / Musician',
  'Audio / Sound Operator',
  'Projection / Slides',
  'Head Usher',
  'Usher / Greeter',
  'Kids Church Teacher',
  'Youth Group Facilitator',
  'Communion Preparation',
  'Prayer Leader',
  'Livestream Coordinator',
] as const;

/**
 * Fetches active church staff + member names (with IndexedDB offline cache)
 * for dropdown-or-type (<datalist>) suggestions across forms.
 */
export async function fetchChurchPeopleSuggestions(churchId: string): Promise<string[]> {
  if (!churchId) return [];
  const cacheKey = `people_suggestions_${churchId}`;

  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const cached = await readCache<string[]>(cacheKey);
      if (cached?.data) return cached.data;
      return [];
    }

    const sb = getSupabase();
    const names = new Set<string>();

    // 1. Church staff / pastors / coordinators
    try {
      const { data: staffRows } = await sb
        .from('church_memberships')
        .select('user_id')
        .eq('church_id', churchId)
        .eq('is_active', true);

      const userIds = Array.from(
        new Set(((staffRows ?? []) as Array<{ user_id: string }>).map((r) => r.user_id))
      );

      if (userIds.length > 0) {
        const { data: profiles } = await sb
          .from('profiles')
          .select('full_name')
          .in('id', userIds);

        for (const p of (profiles ?? []) as Array<{ full_name: string | null }>) {
          if (p.full_name?.trim()) names.add(p.full_name.trim());
        }
      }
    } catch {
      // Non-fatal
    }

    // 2. Congregation members (if caller has admin access; safely ignored otherwise)
    try {
      const { data: memberRows } = await sb
        .from('members')
        .select('first_name, last_name')
        .eq('church_id', churchId)
        .in('membership_status', ['active', 'visitor'])
        .order('last_name', { ascending: true })
        .limit(200);

      for (const m of (memberRows ?? []) as Array<{ first_name: string; last_name: string }>) {
        const full = `${m.first_name} ${m.last_name}`.trim();
        if (full) names.add(full);
      }
    } catch {
      // Non-fatal for non-admin roles
    }

    const sorted = Array.from(names).sort((a, b) => a.localeCompare(b));
    await writeCache(cacheKey, '', churchId, sorted);
    return sorted;
  } catch (error) {
    if (isOfflineError(error)) {
      const cached = await readCache<string[]>(cacheKey);
      if (cached?.data) return cached.data;
    }
    return [];
  }
}
