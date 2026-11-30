import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  clearAllOfflineData,
  isOfflineError,
  readCache,
  writeCache,
} from '../lib/offlineDb';
import { getFriendlyErrorMessage, isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Church, ChurchMembership, PermissionKey, Profile } from '../types/database';
import { hasPermission } from '../lib/permissions';

const SELECTED_CHURCH_KEY = 'churchdesk_selected_church_id';

interface AuthContextValue {
  isConfigured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  memberships: ChurchMembership[];
  activeMembership: ChurchMembership | null;
  activeChurch: Church | null;
  isPasswordRecovery: boolean;
  authError: string | null;
  selectChurch: (churchId: string) => void;
  can: (permission: PermissionKey) => boolean;
  refreshAuthContext: () => Promise<ChurchMembership[]>;
  clearPasswordRecovery: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function clearSessionDrafts() {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key && (key.startsWith('churchdesk_draft_') || key === SELECTED_CHURCH_KEY)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => sessionStorage.removeItem(key));
  } catch {
    // Ignore storage errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [memberships, setMemberships] = useState<ChurchMembership[]>([]);
  const [selectedChurchId, setSelectedChurchId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(SELECTED_CHURCH_KEY);
    } catch {
      return null;
    }
  });
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadUserData = useCallback(
    async (
      currentSession: Session | null,
      options?: { silent?: boolean }
    ): Promise<ChurchMembership[]> => {
      if (!supabase || !currentSession?.user) {
        setProfile(null);
        setMemberships([]);
        setAuthError(null);
        setLoading(false);
        return [];
      }

      if (!options?.silent) {
        setLoading(true);
      }
      setAuthError(null);

      try {
        const userId = currentSession.user.id;
        const authCacheKey = `auth_${userId}`;

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          const cached = await readCache<{
            profile: Profile | null;
            memberships: ChurchMembership[];
          }>(authCacheKey);
          if (cached?.data) {
            setProfile(cached.data.profile);
            setMemberships(cached.data.memberships);
            setSelectedChurchId((prev) => {
              if (prev && cached.data.memberships.some((m) => m.church_id === prev)) {
                return prev;
              }
              return cached.data.memberships[0]?.church_id ?? null;
            });
            return cached.data.memberships;
          }
        }

        // Attempt to claim any pending invitations silently without blocking load
        try {
          await supabase.rpc('claim_pending_invitations');
        } catch {
          // Non-fatal if user has no invitations or RPC fails transiently
        }

        const [profileRes, membershipsRes] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
          supabase
            .from('church_memberships')
            .select('*')
            .eq('user_id', userId)
            .eq('is_active', true)
            .order('created_at', { ascending: true }),
        ]);

        if (profileRes.error) throw profileRes.error;
        if (membershipsRes.error) throw membershipsRes.error;

        let loadedProfile = profileRes.data as Profile | null;
        if (!loadedProfile) {
          const fallbackName =
            (currentSession.user.user_metadata?.full_name as string | undefined) ||
            currentSession.user.email?.split('@')[0] ||
            'Church User';
          const { data: createdProfile } = await supabase
            .from('profiles')
            .upsert({
              id: userId,
              email: currentSession.user.email ?? '',
              full_name: fallbackName,
            })
            .select('*')
            .single();
          loadedProfile = (createdProfile as Profile | null) ?? null;
        }

        const rawMemberships = (membershipsRes.data ?? []) as ChurchMembership[];
        let churchesById = new Map<string, Church>();

        if (rawMemberships.length > 0) {
          const churchIds = Array.from(new Set(rawMemberships.map((m) => m.church_id)));
          const { data: churchesData, error: churchesError } = await supabase
            .from('churches')
            .select('*')
            .in('id', churchIds);

          if (churchesError) throw churchesError;
          churchesById = new Map(
            ((churchesData ?? []) as Church[]).map((church) => [church.id, church])
          );
        }

        const loadedMemberships = rawMemberships.map((m) => ({
          ...m,
          church: churchesById.get(m.church_id),
        }));

        setProfile(loadedProfile);
        setMemberships(loadedMemberships);

        await writeCache(
          authCacheKey,
          userId,
          loadedMemberships[0]?.church_id ?? '',
          { profile: loadedProfile, memberships: loadedMemberships }
        );

        setSelectedChurchId((prev) => {
          if (prev && loadedMemberships.some((m) => m.church_id === prev)) {
            return prev;
          }
          const firstId = loadedMemberships[0]?.church_id ?? null;
          if (firstId) {
            try {
              sessionStorage.setItem(SELECTED_CHURCH_KEY, firstId);
            } catch {
              // Ignore
            }
          }
          return firstId;
        });

        return loadedMemberships;
      } catch (error) {
        if (isOfflineError(error)) {
          const cached = await readCache<{
            profile: Profile | null;
            memberships: ChurchMembership[];
          }>(`auth_${currentSession.user.id}`);
          if (cached?.data) {
            setProfile(cached.data.profile);
            setMemberships(cached.data.memberships);
            setSelectedChurchId((prev) => {
              if (prev && cached.data.memberships.some((m) => m.church_id === prev)) {
                return prev;
              }
              return cached.data.memberships[0]?.church_id ?? null;
            });
            return cached.data.memberships;
          }
        }
        setAuthError(
          getFriendlyErrorMessage(error, 'Unable to load your church account right now.')
        );
        return [];
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setAuthError(getFriendlyErrorMessage(error));
          setLoading(false);
          return;
        }
        setSession(data.session);
        void loadUserData(data.session);
      })
      .catch((error) => {
        if (!mounted) return;
        setAuthError(getFriendlyErrorMessage(error));
        setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      setSession(newSession);
      if (event === 'SIGNED_OUT') {
        clearSessionDrafts();
        setProfile(null);
        setMemberships([]);
        setSelectedChurchId(null);
        setIsPasswordRecovery(false);
        setLoading(false);
      } else if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        void loadUserData(newSession);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadUserData]);

  const selectChurch = useCallback((churchId: string) => {
    setSelectedChurchId(churchId);
    try {
      sessionStorage.setItem(SELECTED_CHURCH_KEY, churchId);
    } catch {
      // Ignore
    }
  }, []);

  const activeMembership = useMemo(() => {
    if (memberships.length === 0) return null;
    if (selectedChurchId) {
      const found = memberships.find((m) => m.church_id === selectedChurchId);
      if (found) return found;
    }
    return memberships[0];
  }, [memberships, selectedChurchId]);

  const activeChurch = activeMembership?.church ?? null;

  const can = useCallback(
    (permission: PermissionKey) => hasPermission(activeMembership, permission),
    [activeMembership]
  );

  const refreshAuthContext = useCallback(async (): Promise<ChurchMembership[]> => {
    if (!supabase) return [];
    const { data } = await supabase.auth.getSession();
    setSession(data.session);
    return loadUserData(data.session, { silent: true });
  }, [loadUserData]);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const signOut = useCallback(async () => {
    clearSessionDrafts();
    await clearAllOfflineData();
    if (!supabase) return;
    await supabase.auth.signOut();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isConfigured: isSupabaseConfigured,
        loading,
        session,
        user: session?.user ?? null,
        profile,
        memberships,
        activeMembership,
        activeChurch,
        isPasswordRecovery,
        authError,
        selectChurch,
        can,
        refreshAuthContext,
        clearPasswordRecovery,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
