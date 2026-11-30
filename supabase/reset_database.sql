-- =============================================================================
-- ChurchDesk — Full Database Reset Script (Start From Scratch)
-- =============================================================================
-- WARNING: This permanently deletes ALL ChurchDesk tables, records, storage
-- files, and auth users in this Supabase project.
--
-- After running this script in the Supabase SQL Editor, run supabase/schema.sql
-- to recreate a clean database from scratch.
-- =============================================================================

-- 1. Remove auth trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- 2. Drop all ChurchDesk tables in public schema
DROP TABLE IF EXISTS public.support_requests CASCADE;
DROP TABLE IF EXISTS public.announcements CASCADE;
DROP TABLE IF EXISTS public.volunteer_assignments CASCADE;
DROP TABLE IF EXISTS public.events CASCADE;
DROP TABLE IF EXISTS public.budgets CASCADE;
DROP TABLE IF EXISTS public.financial_transactions CASCADE;
DROP TABLE IF EXISTS public.documents CASCADE;
DROP TABLE IF EXISTS public.official_records CASCADE;
DROP TABLE IF EXISTS public.members CASCADE;
DROP TABLE IF EXISTS public.church_invitations CASCADE;
DROP TABLE IF EXISTS public.church_memberships CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;
DROP TABLE IF EXISTS public.churches CASCADE;

-- 3. Drop all ChurchDesk functions
DROP FUNCTION IF EXISTS public.get_church_dashboard_summary(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.invite_or_add_church_user(uuid, text, text, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean) CASCADE;
DROP FUNCTION IF EXISTS public.claim_pending_invitations() CASCADE;
DROP FUNCTION IF EXISTS public.create_church_with_admin(text, text, text, text, text) CASCADE;
DROP FUNCTION IF EXISTS public.shares_church_with(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.has_church_permission(uuid, text) CASCADE;
DROP FUNCTION IF EXISTS public.is_church_member(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.prevent_last_admin_removal() CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.try_parse_uuid(text) CASCADE;
DROP FUNCTION IF EXISTS public.set_updated_at() CASCADE;

-- 4. Remove private storage policies and uploaded files
DROP POLICY IF EXISTS church_docs_select ON storage.objects;
DROP POLICY IF EXISTS church_docs_insert ON storage.objects;
DROP POLICY IF EXISTS church_docs_update ON storage.objects;
DROP POLICY IF EXISTS church_docs_delete ON storage.objects;

DROP POLICY IF EXISTS fin_docs_select ON storage.objects;
DROP POLICY IF EXISTS fin_docs_insert ON storage.objects;
DROP POLICY IF EXISTS fin_docs_update ON storage.objects;
DROP POLICY IF EXISTS fin_docs_delete ON storage.objects;

DELETE FROM storage.objects WHERE bucket_id IN ('church-documents', 'financial-documents');
DELETE FROM storage.buckets WHERE id IN ('church-documents', 'financial-documents');

-- 5. Clear all Auth users so you can register fresh
DELETE FROM auth.users;
