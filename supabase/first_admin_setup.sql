-- =============================================================================
-- ChurchDesk — Manual First Church Administrator Setup (Optional)
-- =============================================================================
-- NOTE: Most churches can simply sign up in the ChurchDesk app and complete
-- the "Set Up Your Church" onboarding screen (which calls create_church_with_admin).
--
-- Use this SQL script ONLY if you prefer to provision the first church and
-- Pastor/Administrator account manually from the Supabase SQL Editor.
--
-- PREREQUISITE:
-- 1. You have already run supabase/schema.sql.
-- 2. The administrator user has signed up or been created in Supabase
--    Authentication -> Users so their email exists in auth.users.
--
-- INSTRUCTIONS:
-- Replace the placeholder values below and run this script in the SQL Editor.
-- =============================================================================

DO $$
DECLARE
  v_admin_email text := 'pastor@yourchurch.org'; -- <-- CHANGE THIS
  v_church_name text := 'Grace Community Church'; -- <-- CHANGE THIS
  v_denomination text := 'Evangelical';           -- <-- OPTIONAL
  v_city text := 'Quezon City';                   -- <-- OPTIONAL
  v_province text := 'Metro Manila';              -- <-- OPTIONAL
  v_user_id uuid;
  v_church_id uuid;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(trim(email)) = lower(trim(v_admin_email))
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No auth.users account found for email %. Create the user in Supabase Authentication first.', v_admin_email;
  END IF;

  INSERT INTO public.profiles (id, email, full_name)
  VALUES (v_user_id, lower(trim(v_admin_email)), 'Church Administrator')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.churches (name, denomination, city, province)
  VALUES (v_church_name, v_denomination, v_city, v_province)
  RETURNING id INTO v_church_id;

  INSERT INTO public.church_memberships (
    church_id,
    user_id,
    role,
    can_access_admin,
    can_manage_admin,
    can_access_finance,
    can_manage_finance,
    can_access_operations,
    can_manage_operations,
    can_manage_users,
    can_view_reports,
    is_active,
    invited_by
  )
  VALUES (
    v_church_id,
    v_user_id,
    'pastor_admin',
    true, true, true, true, true, true, true, true,
    true,
    v_user_id
  )
  ON CONFLICT (church_id, user_id) DO NOTHING;

  RAISE NOTICE 'Created church "%" (id: %) and assigned % as Pastor/Administrator.', v_church_name, v_church_id, v_admin_email;
END;
$$;
