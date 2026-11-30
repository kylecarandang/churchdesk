import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  listOfflineQueue,
  QUEUE_CHANGED_EVENT,
  removeOfflineQueueItem,
  type OfflineQueueItem,
} from '../lib/offlineDb';
import { processOfflineQueue } from '../lib/offlineSync';
import { useAuth } from './useAuth';
import { useOnlineStatus } from './useOnlineStatus';
import { useToast } from './useToast';

interface OfflineSyncContextValue {
  isOnline: boolean;
  pendingItems: OfflineQueueItem[];
  pendingCount: number;
  syncing: boolean;
  syncNow: () => Promise<void>;
  discardItem: (id: string) => Promise<void>;
}

const OfflineSyncContext = createContext<OfflineSyncContextValue | undefined>(undefined);

export function OfflineSyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const isOnline = useOnlineStatus();
  const { showToast } = useToast();

  const [pendingItems, setPendingItems] = useState<OfflineQueueItem[]>([]);
  const [syncing, setSyncing] = useState(false);

  const refreshQueue = useCallback(async () => {
    if (!user) {
      setPendingItems([]);
      return;
    }
    const items = await listOfflineQueue(user.id);
    setPendingItems(items);
  }, [user]);

  useEffect(() => {
    void refreshQueue();
    const onQueueChange = () => {
      void refreshQueue();
    };
    window.addEventListener(QUEUE_CHANGED_EVENT, onQueueChange);
    return () => window.removeEventListener(QUEUE_CHANGED_EVENT, onQueueChange);
  }, [refreshQueue]);

  const syncNow = useCallback(async () => {
    if (!user || !isOnline) return;
    const current = await listOfflineQueue(user.id);
    if (current.length === 0) return;

    setSyncing(true);
    try {
      const res = await processOfflineQueue(user.id);
      await refreshQueue();
      if (res.syncedCount > 0) {
        showToast(
          'success',
          'Offline changes synced',
          `Synced ${res.syncedCount} ${res.syncedCount === 1 ? 'change' : 'changes'} to the cloud.`
        );
      } else if (res.failedCount > 0) {
        showToast(
          'error',
          'Some offline changes need attention',
          'Open the pending sync bar at the top to review or discard.'
        );
      }
    } finally {
      setSyncing(false);
    }
  }, [user, isOnline, refreshQueue, showToast]);

  // Auto-sync whenever internet returns or user opens the app online with pending items
  useEffect(() => {
    if (user && isOnline) {
      void syncNow();
    }
  }, [user, isOnline, syncNow]);

  const discardItem = useCallback(
    async (id: string) => {
      await removeOfflineQueueItem(id);
      await refreshQueue();
      showToast('info', 'Pending change discarded');
    },
    [refreshQueue, showToast]
  );

  return (
    <OfflineSyncContext.Provider
      value={{
        isOnline,
        pendingItems,
        pendingCount: pendingItems.length,
        syncing,
        syncNow,
        discardItem,
      }}
    >
      {children}
    </OfflineSyncContext.Provider>
  );
}

export function useOfflineSync(): OfflineSyncContextValue {
  const ctx = useContext(OfflineSyncContext);
  if (!ctx) {
    throw new Error('useOfflineSync must be used within an OfflineSyncProvider');
  }
  return ctx;
}
