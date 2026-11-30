import { getFriendlyErrorMessage, getSupabase } from './supabase';
import {
  isOfflineError,
  listOfflineQueue,
  notifySyncCompleted,
  removeOfflineQueueItem,
  updateOfflineQueueItem,
  type OfflineQueueItem,
} from './offlineDb';

let syncInProgress = false;

export interface SyncProcessResult {
  syncedCount: number;
  failedCount: number;
  remainingCount: number;
}

async function executeQueueItem(item: OfflineQueueItem): Promise<void> {
  const sb = getSupabase();
  const p = item.payload;

  switch (item.action) {
    case 'member_create': {
      const { error } = await sb.from('members').insert(p);
      if (error) throw error;
      return;
    }
    case 'member_update': {
      const { id, ...fields } = p;
      const { error } = await sb.from('members').update(fields).eq('id', String(id));
      if (error) throw error;
      return;
    }
    case 'member_delete': {
      const { error } = await sb.from('members').delete().eq('id', String(p.id));
      if (error) throw error;
      return;
    }

    case 'official_record_create': {
      const { error } = await sb.from('official_records').insert(p);
      if (error) throw error;
      return;
    }
    case 'official_record_update': {
      const { id, ...fields } = p;
      const { error } = await sb.from('official_records').update(fields).eq('id', String(id));
      if (error) throw error;
      return;
    }
    case 'official_record_delete': {
      const { error } = await sb.from('official_records').delete().eq('id', String(p.id));
      if (error) throw error;
      return;
    }

    case 'event_create': {
      const { error } = await sb.from('events').insert(p);
      if (error) throw error;
      return;
    }
    case 'event_update': {
      const { id, ...fields } = p;
      const { error } = await sb.from('events').update(fields).eq('id', String(id));
      if (error) throw error;
      return;
    }
    case 'event_delete': {
      const { error } = await sb.from('events').delete().eq('id', String(p.id));
      if (error) throw error;
      return;
    }

    case 'volunteer_create': {
      const { error } = await sb.from('volunteer_assignments').insert(p);
      if (error) throw error;
      return;
    }
    case 'volunteer_update': {
      const { id, ...fields } = p;
      const { error } = await sb
        .from('volunteer_assignments')
        .update(fields)
        .eq('id', String(id));
      if (error) throw error;
      return;
    }
    case 'volunteer_delete': {
      const { error } = await sb
        .from('volunteer_assignments')
        .delete()
        .eq('id', String(p.id));
      if (error) throw error;
      return;
    }

    case 'announcement_create': {
      const { error } = await sb.from('announcements').insert(p);
      if (error) throw error;
      return;
    }
    case 'announcement_update': {
      const { id, ...fields } = p;
      const { error } = await sb.from('announcements').update(fields).eq('id', String(id));
      if (error) throw error;
      return;
    }
    case 'announcement_delete': {
      const { error } = await sb.from('announcements').delete().eq('id', String(p.id));
      if (error) throw error;
      return;
    }

    case 'support_create': {
      const { error } = await sb.from('support_requests').insert(p);
      if (error) throw error;
      return;
    }

    case 'transaction_create': {
      const { error } = await sb.from('financial_transactions').insert(p);
      if (error) throw error;
      return;
    }
    case 'transaction_update': {
      const { id, ...fields } = p;
      const { error } = await sb
        .from('financial_transactions')
        .update(fields)
        .eq('id', String(id));
      if (error) throw error;
      return;
    }
    case 'transaction_delete': {
      const { error } = await sb
        .from('financial_transactions')
        .delete()
        .eq('id', String(p.id));
      if (error) throw error;
      return;
    }

    case 'budget_save': {
      const { id, ...fields } = p;
      if (id) {
        const { error } = await sb.from('budgets').update(fields).eq('id', String(id));
        if (error) throw error;
      } else {
        const { error } = await sb.from('budgets').insert(fields);
        if (error) throw error;
      }
      return;
    }
    case 'budget_delete': {
      const { error } = await sb.from('budgets').delete().eq('id', String(p.id));
      if (error) throw error;
      return;
    }
  }
}

export async function processOfflineQueue(userId: string): Promise<SyncProcessResult> {
  if (syncInProgress || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    const remaining = await listOfflineQueue(userId);
    return { syncedCount: 0, failedCount: 0, remainingCount: remaining.length };
  }

  syncInProgress = true;
  let syncedCount = 0;
  let failedCount = 0;

  try {
    const queue = await listOfflineQueue(userId);
    for (const item of queue) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        break;
      }
      try {
        await executeQueueItem(item);
        await removeOfflineQueueItem(item.id);
        syncedCount += 1;
      } catch (err) {
        if (isOfflineError(err)) {
          break;
        }
        failedCount += 1;
        await updateOfflineQueueItem({
          ...item,
          retries: item.retries + 1,
          lastError: getFriendlyErrorMessage(err),
        });
      }
    }

    if (syncedCount > 0) {
      notifySyncCompleted(syncedCount);
    }

    const remaining = await listOfflineQueue(userId);
    return { syncedCount, failedCount, remainingCount: remaining.length };
  } finally {
    syncInProgress = false;
  }
}
