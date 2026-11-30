import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="assertive"
      className="bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-2.5 text-sm flex items-center justify-center gap-2 no-print"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
      <span>
        <strong>No internet connection.</strong> ChurchDesk cannot save changes to the cloud while offline. Any unsaved edits on screen stay here until you reconnect.
      </span>
    </div>
  );
}
