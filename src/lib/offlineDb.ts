const DB_NAME = 'churchdesk_offline_v1';
const DB_VERSION = 1;
const CACHE_STORE = 'cache';
const QUEUE_STORE = 'sync_queue';

export const QUEUE_CHANGED_EVENT = 'churchdesk:queue-changed';
export const SYNC_COMPLETED_EVENT = 'churchdesk:sync-completed';

export type OfflineActionType =
  | 'member_create'
  | 'member_update'
  | 'member_delete'
  | 'official_record_create'
  | 'official_record_update'
  | 'official_record_delete'
  | 'event_create'
  | 'event_update'
  | 'event_delete'
  | 'volunteer_create'
  | 'volunteer_update'
  | 'volunteer_delete'
  | 'announcement_create'
  | 'announcement_update'
  | 'announcement_delete'
  | 'support_create'
  | 'transaction_create'
  | 'transaction_update'
  | 'transaction_delete'
  | 'budget_save'
  | 'budget_delete';

export interface CacheRecord<T = unknown> {
  key: string;
  userId: string;
  churchId: string;
  data: T;
  updatedAt: string;
}

export interface OfflineQueueItem {
  id: string;
  userId: string;
  churchId: string;
  action: OfflineActionType;
  label: string;
  payload: Record<string, unknown>;
  createdAt: string;
  retries: number;
  lastError: string | null;
}

export function isOfflineError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  if (!error) return false;
  const msg =
    typeof error === 'string'
      ? error
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : '';
  const lower = msg.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('err_internet_disconnected')
  );
}

const QUEUED_OFFLINE_KEY = '__queuedOffline';

export function markQueuedOffline<T extends object>(obj: T): T & { __queuedOffline: true } {
  return { ...obj, [QUEUED_OFFLINE_KEY]: true };
}

export function isQueuedOffline(obj: unknown): boolean {
  return Boolean(
    obj &&
      typeof obj === 'object' &&
      QUEUED_OFFLINE_KEY in obj &&
      (obj as Record<string, unknown>)[QUEUED_OFFLINE_KEY] === true
  );
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CACHE_STORE)) {
          db.createObjectStore(CACHE_STORE, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(QUEUE_STORE)) {
          const store = db.createObjectStore(QUEUE_STORE, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
          store.createIndex('userId', 'userId', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function dispatchWindowEvent(name: string, detail?: unknown): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  }
}

export async function readCache<T>(key: string): Promise<CacheRecord<T> | null> {
  const db = await openDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CACHE_STORE, 'readonly');
      const req = tx.objectStore(CACHE_STORE).get(key);
      req.onsuccess = () => resolve((req.result as CacheRecord<T> | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeCache<T>(
  key: string,
  userId: string,
  churchId: string,
  data: T
): Promise<void> {
  const db = await openDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(CACHE_STORE, 'readwrite');
      const record: CacheRecord<T> = {
        key,
        userId,
        churchId,
        data,
        updatedAt: new Date().toISOString(),
      };
      tx.objectStore(CACHE_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function enqueueOfflineAction(params: {
  userId: string;
  churchId: string;
  action: OfflineActionType;
  label: string;
  payload: Record<string, unknown>;
}): Promise<OfflineQueueItem> {
  const item: OfflineQueueItem = {
    id:
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    userId: params.userId,
    churchId: params.churchId,
    action: params.action,
    label: params.label,
    payload: params.payload,
    createdAt: new Date().toISOString(),
    retries: 0,
    lastError: null,
  };

  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(QUEUE_STORE, 'readwrite');
        tx.objectStore(QUEUE_STORE).put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  dispatchWindowEvent(QUEUE_CHANGED_EVENT);
  return item;
}

export async function listOfflineQueue(userId?: string): Promise<OfflineQueueItem[]> {
  const db = await openDb();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(QUEUE_STORE, 'readonly');
      const req = tx.objectStore(QUEUE_STORE).getAll();
      req.onsuccess = () => {
        const all = ((req.result ?? []) as OfflineQueueItem[])
          .filter((item) => (!userId ? true : item.userId === userId))
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        resolve(all);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function updateOfflineQueueItem(item: OfflineQueueItem): Promise<void> {
  const db = await openDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(QUEUE_STORE, 'readwrite');
      tx.objectStore(QUEUE_STORE).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  dispatchWindowEvent(QUEUE_CHANGED_EVENT);
}

export async function removeOfflineQueueItem(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(QUEUE_STORE, 'readwrite');
      tx.objectStore(QUEUE_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  dispatchWindowEvent(QUEUE_CHANGED_EVENT);
}

export async function clearAllOfflineData(): Promise<void> {
  const db = await openDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([CACHE_STORE, QUEUE_STORE], 'readwrite');
      tx.objectStore(CACHE_STORE).clear();
      tx.objectStore(QUEUE_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  dispatchWindowEvent(QUEUE_CHANGED_EVENT);
}

export function notifySyncCompleted(syncedCount: number): void {
  dispatchWindowEvent(SYNC_COMPLETED_EVENT, { syncedCount });
}
