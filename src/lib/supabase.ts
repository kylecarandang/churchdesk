import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabasePublishableKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  '';

export const isSupabaseConfigured =
  supabaseUrl.length > 0 &&
  supabasePublishableKey.length > 0 &&
  supabaseUrl.startsWith('http');

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function getSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'ChurchDesk is not yet connected to Supabase. Please add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'
    );
  }
  return supabase;
}

export function getFriendlyErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback;
  console.error('[ChurchDesk]', error);

  const raw =
    typeof error === 'string'
      ? error
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : fallback;

  const lower = raw.toLowerCase();

  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed')) {
    return 'Unable to reach the server. Please check your Wi-Fi or mobile data connection and try again.';
  }
  if (lower.includes('email rate limit exceeded') || lower.includes('rate limit')) {
    return 'Too many emails were sent recently. Please wait a bit before trying again (or ask your administrator to disable email confirmation / configure custom SMTP in Supabase).';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email address or password. Please check your details and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please check your email inbox and confirm your account before signing in.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email address already exists. Try signing in instead.';
  }
  if (lower.includes('password should be at least')) {
    return 'Please use a password with at least 6 characters.';
  }
  if (lower.includes('row-level security') || lower.includes('permission denied') || lower.includes('access denied')) {
    return `You do not have permission to perform this action for your church. (${raw})`;
  }
  if (lower.includes('duplicate key') || lower.includes('unique constraint')) {
    return 'A matching record already exists. Please review your entry and avoid duplicates.';
  }
  if (lower.includes('bucket not found')) {
    return 'Document storage is not ready yet. Please verify the private Supabase storage buckets in supabase/schema.sql.';
  }
  if (lower.includes('jwt expired')) {
    return 'Your session has expired. Please sign in again.';
  }

  return raw || fallback;
}
