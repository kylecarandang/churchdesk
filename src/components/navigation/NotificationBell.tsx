import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CalendarDays, Check, LifeBuoy, Mail, Megaphone } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { formatDatePH, formatTime12h, getTodayPH } from '../../lib/format';
import { ROLE_LABELS } from '../../lib/permissions';
import { getFriendlyErrorMessage, getSupabase } from '../../lib/supabase';
import type { Announcement, ChurchEvent, SupportRequest, UserRole } from '../../types/database';

interface PendingInviteNotification {
  id: string;
  church_id: string;
  church_name: string;
  role: UserRole;
  created_at: string;
}

interface NotificationItem {
  id: string;
  kind: 'invite' | 'announcement' | 'event' | 'support';
  title: string;
  subtitle: string;
  to: string;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function NotificationBell() {
  const { user, activeChurch, can, refreshAuthContext } = useAuth();
  const { showToast } = useToast();
  const canManageUsers = can('can_manage_users');
  const canAccessOperations = can('can_access_operations');

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<string[]>(() => {
    if (!user) return [];
    try {
      const raw = localStorage.getItem(`churchdesk_notif_read_${user.id}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) {
      setReadIds([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`churchdesk_notif_read_${user.id}`);
      setReadIds(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setReadIds([]);
    }
  }, [user]);

  const loadNotifications = useCallback(async () => {
    if (!user || !activeChurch) return;
    setLoading(true);
    try {
      const sb = getSupabase();
      const today = getTodayPH();
      const nextWeek = addDays(today, 7);

      const nextItems: NotificationItem[] = [];

      // 1. Pending church invitations for this user (non-fatal if RPC not installed yet)
      try {
        const { data: inviteData, error: inviteErr } = await sb.rpc('get_my_pending_invitations');
        if (!inviteErr && Array.isArray(inviteData)) {
          for (const inv of inviteData as PendingInviteNotification[]) {
            nextItems.push({
              id: `invite-${inv.id}`,
              kind: 'invite',
              title: `Invitation to ${inv.church_name}`,
              subtitle: `Role: ${ROLE_LABELS[inv.role] ?? inv.role}`,
              to: '/settings',
            });
          }
        }
      } catch {
        // Ignore if RPC is not yet created
      }

      // 2. Active announcements, upcoming 7-day events, and support updates (strictly non-financial)
      const [annRes, eventsRes, supportRes] = await Promise.all([
        sb
          .from('announcements')
          .select('id, title, publish_date, is_pinned')
          .eq('church_id', activeChurch.id)
          .eq('is_active', true)
          .lte('publish_date', today)
          .or(`expires_on.is.null,expires_on.gte.${today}`)
          .order('is_pinned', { ascending: false })
          .order('publish_date', { ascending: false })
          .limit(4),
        sb
          .from('events')
          .select('id, title, event_date, start_time, venue')
          .eq('church_id', activeChurch.id)
          .eq('status', 'scheduled')
          .gte('event_date', today)
          .lte('event_date', nextWeek)
          .order('event_date', { ascending: true })
          .order('start_time', { ascending: true })
          .limit(4),
        canManageUsers
          ? sb
              .from('support_requests')
              .select('id, issue_type, status, submitted_by_name, created_at')
              .eq('church_id', activeChurch.id)
              .neq('status', 'resolved')
              .order('created_at', { ascending: false })
              .limit(4)
          : sb
              .from('support_requests')
              .select('id, issue_type, status, updated_at')
              .eq('church_id', activeChurch.id)
              .eq('submitted_by', user.id)
              .order('updated_at', { ascending: false })
              .limit(3),
      ]);

      if (!annRes.error && annRes.data) {
        for (const a of annRes.data as Pick<Announcement, 'id' | 'title' | 'publish_date'>[]) {
          nextItems.push({
            id: `ann-${a.id}`,
            kind: 'announcement',
            title: a.title,
            subtitle: `Announcement · ${formatDatePH(a.publish_date)}`,
            to: '/',
          });
        }
      }

      if (!eventsRes.error && eventsRes.data) {
        for (const ev of eventsRes.data as Pick<
          ChurchEvent,
          'id' | 'title' | 'event_date' | 'start_time' | 'venue'
        >[]) {
          nextItems.push({
            id: `ev-${ev.id}`,
            kind: 'event',
            title: ev.title,
            subtitle: `${formatDatePH(ev.event_date)} · ${formatTime12h(ev.start_time)}${
              ev.venue ? ` · ${ev.venue}` : ''
            }`,
            to: canAccessOperations ? '/operations' : '/',
          });
        }
      }

      if (!supportRes.error && supportRes.data) {
        for (const req of supportRes.data as Pick<
          SupportRequest,
          'id' | 'issue_type' | 'status' | 'submitted_by_name'
        >[]) {
          nextItems.push({
            id: `sup-${req.id}-${req.status}`,
            kind: 'support',
            title: canManageUsers ? `Support: ${req.issue_type}` : `Your Request: ${req.issue_type}`,
            subtitle: `Status: ${req.status.replace('_', ' ')}${
              canManageUsers && req.submitted_by_name ? ` · ${req.submitted_by_name}` : ''
            }`,
            to: '/help',
          });
        }
      }

      setItems(nextItems);
    } catch {
      // Fail quietly for background bell badge
    } finally {
      setLoading(false);
    }
  }, [user, activeChurch, canManageUsers, canAccessOperations]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  const persistReadIds = (ids: string[]) => {
    setReadIds(ids);
    if (!user) return;
    try {
      localStorage.setItem(`churchdesk_notif_read_${user.id}`, JSON.stringify(ids.slice(-100)));
    } catch {
      // Ignore storage quota errors
    }
  };

  const markAllAsRead = () => {
    const merged = Array.from(new Set([...readIds, ...items.map((i) => i.id)]));
    persistReadIds(merged);
  };

  const markItemRead = (id: string) => {
    if (!readIds.includes(id)) {
      persistReadIds([...readIds, id]);
    }
    setOpen(false);
  };

  const handleAcceptInvitations = async () => {
    setAccepting(true);
    try {
      const sb = getSupabase();
      const { data, error } = await sb.rpc('claim_pending_invitations');
      if (error) throw error;
      await refreshAuthContext();
      await loadNotifications();
      showToast(
        'success',
        'Invitation accepted',
        Number(data) > 0
          ? 'You can now switch to the new church in Settings or the sidebar.'
          : 'Your church memberships are up to date.'
      );
    } catch (error) {
      showToast('error', 'Unable to accept invitation', getFriendlyErrorMessage(error));
    } finally {
      setAccepting(false);
    }
  };

  const unreadCount = items.filter((i) => !readIds.includes(i.id)).length;
  const hasInvite = items.some((i) => i.kind === 'invite');

  return (
    <div ref={containerRef} className="relative no-print">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void loadNotifications();
        }}
        aria-label={
          unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
        }
        aria-expanded={open}
        className="relative min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-700 hover:bg-cream-200 transition-colors cursor-pointer"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gold-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="region"
          aria-label="Notifications panel"
          className="fixed sm:absolute right-3 left-3 sm:left-auto sm:right-0 top-16 sm:top-12 sm:w-96 z-50 bg-white border border-cream-300 rounded-2xl shadow-xl overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-cream-300 bg-cream-50">
            <div>
              <h2 className="text-sm font-semibold text-ink-900">Notifications</h2>
              <p className="text-[11px] text-ink-500">
                Invitations, announcements, activities &amp; support
              </p>
            </div>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={markAllAsRead}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-forest-800 hover:bg-forest-50 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Mark all read
              </button>
            ) : null}
          </div>

          {hasInvite ? (
            <div className="px-4 py-2.5 bg-forest-50 border-b border-forest-200 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-forest-900">
                You have a pending church invitation.
              </span>
              <button
                type="button"
                disabled={accepting}
                onClick={() => void handleAcceptInvitations()}
                className="min-h-[36px] px-3 rounded-lg bg-forest-700 text-white text-xs font-semibold hover:bg-forest-800 disabled:opacity-60 cursor-pointer shrink-0"
              >
                {accepting ? 'Joining...' : 'Accept'}
              </button>
            </div>
          ) : null}

          <div className="max-h-80 overflow-y-auto divide-y divide-cream-200">
            {loading && items.length === 0 ? (
              <p className="p-4 text-sm text-ink-600 text-center">Loading notifications...</p>
            ) : items.length === 0 ? (
              <p className="p-6 text-sm text-ink-600 text-center">
                No new invitations, announcements, or alerts right now.
              </p>
            ) : (
              items.map((item) => {
                const isUnread = !readIds.includes(item.id);
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    onClick={() => markItemRead(item.id)}
                    className={`flex items-start gap-3 px-4 py-3 hover:bg-cream-50 transition-colors ${
                      isUnread ? 'bg-gold-50/40' : ''
                    }`}
                  >
                    <div className="h-8 w-8 rounded-lg bg-forest-50 text-forest-700 flex items-center justify-center shrink-0 mt-0.5">
                      {item.kind === 'invite' ? (
                        <Mail className="h-4 w-4" aria-hidden="true" />
                      ) : item.kind === 'announcement' ? (
                        <Megaphone className="h-4 w-4" aria-hidden="true" />
                      ) : item.kind === 'event' ? (
                        <CalendarDays className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium text-ink-900 truncate">{item.title}</p>
                        {isUnread ? (
                          <span
                            className="h-2 w-2 rounded-full bg-gold-500 shrink-0"
                            aria-label="Unread"
                          />
                        ) : null}
                      </div>
                      <p className="text-xs text-ink-600 mt-0.5 truncate">{item.subtitle}</p>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
