import { useState } from 'react';
import { ChevronDown, ChevronUp, CloudUpload, RefreshCw, Trash2, WifiOff } from 'lucide-react';
import { useOfflineSync } from '../../hooks/useOfflineSync';

export function OfflineBanner() {
  const { isOnline, pendingItems, pendingCount, syncing, syncNow, discardItem } =
    useOfflineSync();
  const [expanded, setExpanded] = useState(false);

  if (isOnline && pendingCount === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`border-b px-4 py-2.5 text-sm no-print ${
        !isOnline
          ? 'bg-amber-100 border-amber-300 text-amber-950'
          : 'bg-forest-50 border-forest-200 text-forest-950'
      }`}
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-start sm:items-center gap-2">
          {!isOnline ? (
            <WifiOff className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0 text-amber-800" aria-hidden="true" />
          ) : (
            <CloudUpload className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0 text-forest-700" aria-hidden="true" />
          )}
          <span>
            {!isOnline ? (
              <>
                <strong>Offline mode.</strong> Viewing saved records on this device. New entries and edits will queue and sync automatically when internet returns
                {pendingCount > 0 ? ` (${pendingCount} waiting)` : ''}.
              </>
            ) : (
              <>
                <strong>
                  {pendingCount} offline {pendingCount === 1 ? 'change' : 'changes'} waiting to sync.
                </strong>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isOnline && pendingCount > 0 ? (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void syncNow()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-forest-700 text-white text-xs font-semibold hover:bg-forest-800 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {syncing ? 'Syncing...' : 'Sync Now'}
            </button>
          ) : null}

          {pendingCount > 0 ? (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg border border-black/15 bg-white/70 text-xs font-medium hover:bg-white cursor-pointer"
            >
              <span>{expanded ? 'Hide queue' : 'View queue'}</span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          ) : null}
        </div>
      </div>

      {expanded && pendingCount > 0 ? (
        <ul className="max-w-7xl mx-auto mt-2.5 pt-2.5 border-t border-black/10 space-y-1.5">
          {pendingItems.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <p className="font-medium text-ink-900 truncate">{item.label}</p>
                {item.lastError ? (
                  <p className="text-red-700 mt-0.5">{item.lastError}</p>
                ) : (
                  <p className="text-ink-500 mt-0.5">Waiting to sync</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => void discardItem(item.id)}
                aria-label={`Discard ${item.label}`}
                className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
