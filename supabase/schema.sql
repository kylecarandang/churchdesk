-- =============================================================================
-- ChurchDesk — Complete Multi-Tenant Database Schema, RLS Policies & Storage
-- =============================================================================
-- Safe to run in the Supabase SQL Editor on a fresh project.
-- Enforces strict church_id isolation, role-based permissions, and complete
-- separation of Financial data from general Dashboard & Administrative views.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. UTILITY FUNCTIONS
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.try_parse_uuid(p_text text)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  RETURN p_text::uuid;
EXCEPTION
  WHEN others THEN
    RETURN NULL;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. CORE MULTI-TENANT & USER TABLES
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.churches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  denomination text,
  address text,
  city text,
  province text,
  country text NOT NULL DEFAULT 'Philippines',
  phone text,
  email text,
  timezone text NOT NULL DEFAULT 'Asia/Manila',
  currency text NOT NULL DEFAULT 'PHP',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  phone text,
  preferred_language text NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.church_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('pastor_admin', 'secretary', 'treasurer', 'operations', 'viewer')),
  can_access_admin boolean NOT NULL DEFAULT false,
  can_manage_admin boolean NOT NULL DEFAULT false,
  can_access_finance boolean NOT NULL DEFAULT false,
  can_manage_finance boolean NOT NULL DEFAULT false,
  can_access_operations boolean NOT NULL DEFAULT false,
  can_manage_operations boolean NOT NULL DEFAULT false,
  can_manage_users boolean NOT NULL DEFAULT false,
  can_view_reports boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (church_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.church_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (char_length(trim(email)) >= 3),
  role text NOT NULL CHECK (role IN ('pastor_admin', 'secretary', 'treasurer', 'operations', 'viewer')),
  can_access_admin boolean NOT NULL DEFAULT false,
  can_manage_admin boolean NOT NULL DEFAULT false,
  can_access_finance boolean NOT NULL DEFAULT false,
  can_manage_finance boolean NOT NULL DEFAULT false,
  can_access_operations boolean NOT NULL DEFAULT false,
  can_manage_operations boolean NOT NULL DEFAULT false,
  can_manage_users boolean NOT NULL DEFAULT false,
  can_view_reports boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'cancelled')),
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 3. ADMINISTRATIVE MODULE TABLES
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  first_name text NOT NULL CHECK (char_length(trim(first_name)) >= 1),
  last_name text NOT NULL CHECK (char_length(trim(last_name)) >= 1),
  contact_number text,
  email text,
  address text,
  date_registered date NOT NULL DEFAULT CURRENT_DATE,
  membership_status text NOT NULL DEFAULT 'active'
    CHECK (membership_status IN ('active', 'inactive', 'visitor', 'transferred', 'deceased')),
  ministry_department text,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.official_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  record_type text NOT NULL CHECK (record_type IN ('baptism', 'wedding', 'funeral')),
  person_involved text NOT NULL CHECK (char_length(trim(person_involved)) >= 1),
  secondary_person text,
  event_date date NOT NULL,
  reference_number text,
  officiant text,
  location text,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  category text NOT NULL DEFAULT 'administrative'
    CHECK (category IN ('administrative', 'official_record', 'ministry', 'financial', 'policy', 'other')),
  bucket_name text NOT NULL DEFAULT 'church-documents'
    CHECK (bucket_name IN ('church-documents', 'financial-documents')),
  storage_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0 CHECK (file_size >= 0),
  mime_type text NOT NULL DEFAULT 'application/octet-stream',
  is_financial boolean NOT NULL DEFAULT false,
  notes text,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 4. FINANCE MODULE TABLES (STRICTLY PROTECTED)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.financial_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  transaction_type text NOT NULL CHECK (transaction_type IN ('income', 'expense')),
  category text NOT NULL CHECK (char_length(trim(category)) >= 1),
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  transaction_date date NOT NULL,
  description text NOT NULL CHECK (char_length(trim(description)) >= 1),
  reference_number text,
  department_name text,
  receipt_document_id uuid REFERENCES public.documents(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (char_length(trim(category)) >= 1),
  period_year integer NOT NULL CHECK (period_year BETWEEN 2000 AND 2100),
  period_month integer CHECK (period_month IS NULL OR (period_month BETWEEN 1 AND 12)),
  allocated_amount numeric(12, 2) NOT NULL CHECK (allocated_amount >= 0),
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 5. OPERATIONS & SUPPORT TABLES
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  category text NOT NULL DEFAULT 'worship_service'
    CHECK (category IN (
      'worship_service',
      'prayer_meeting',
      'bible_study',
      'wedding',
      'baptism',
      'church_gathering',
      'ministry_activity',
      'other'
    )),
  event_date date NOT NULL,
  start_time time NOT NULL,
  end_time time,
  venue text NOT NULL DEFAULT '',
  description text,
  coordinator_name text,
  ministry_department text,
  status text NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'completed', 'postponed', 'cancelled')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.volunteer_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  event_id uuid REFERENCES public.events(id) ON DELETE SET NULL,
  volunteer_name text NOT NULL CHECK (char_length(trim(volunteer_name)) >= 1),
  role_task text NOT NULL CHECK (char_length(trim(role_task)) >= 1),
  ministry_team text NOT NULL DEFAULT 'General Ministry',
  assignment_date date NOT NULL,
  status text NOT NULL DEFAULT 'assigned'
    CHECK (status IN ('assigned', 'confirmed', 'completed', 'declined')),
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) >= 1),
  body text NOT NULL CHECK (char_length(trim(body)) >= 1),
  publish_date date NOT NULL DEFAULT CURRENT_DATE,
  expires_on date,
  is_pinned boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.support_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  submitted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  submitted_by_name text NOT NULL DEFAULT '',
  affected_section text NOT NULL
    CHECK (affected_section IN ('administrative', 'finance', 'operations', 'general_login')),
  problem_category text NOT NULL CHECK (char_length(trim(problem_category)) >= 1),
  issue_type text NOT NULL CHECK (char_length(trim(issue_type)) >= 1),
  description text NOT NULL CHECK (char_length(trim(description)) >= 5),
  status text NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted', 'under_review', 'in_progress', 'resolved')),
  resolution_notes text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 6. INDEXES FOR SCALABILITY
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_memberships_user ON public.church_memberships (user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_memberships_church ON public.church_memberships (church_id, is_active);

CREATE INDEX IF NOT EXISTS idx_invitations_email_status ON public.church_invitations (lower(email), status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_invitations_pending_unique
  ON public.church_invitations (church_id, lower(email))
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_members_church_name ON public.members (church_id, last_name, first_name);
CREATE INDEX IF NOT EXISTS idx_members_church_status ON public.members (church_id, membership_status);

CREATE INDEX IF NOT EXISTS idx_official_records_church_date ON public.official_records (church_id, event_date DESC);
CREATE INDEX IF NOT EXISTS idx_official_records_church_type ON public.official_records (church_id, record_type);

CREATE INDEX IF NOT EXISTS idx_documents_church_fin ON public.documents (church_id, is_financial, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_fin_tx_church_date ON public.financial_transactions (church_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_fin_tx_church_type_date ON public.financial_transactions (church_id, transaction_type, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_fin_tx_church_cat ON public.financial_transactions (church_id, category);

CREATE UNIQUE INDEX IF NOT EXISTS idx_budgets_monthly_unique
  ON public.budgets (church_id, category, period_year, period_month)
  WHERE period_month IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_budgets_annual_unique
  ON public.budgets (church_id, category, period_year)
  WHERE period_month IS NULL;

CREATE INDEX IF NOT EXISTS idx_events_church_date ON public.events (church_id, event_date, start_time);
CREATE INDEX IF NOT EXISTS idx_events_church_status ON public.events (church_id, status, event_date);

CREATE INDEX IF NOT EXISTS idx_volunteers_church_date ON public.volunteer_assignments (church_id, assignment_date DESC);
CREATE INDEX IF NOT EXISTS idx_volunteers_event ON public.volunteer_assignments (event_id);

CREATE INDEX IF NOT EXISTS idx_announcements_church_active ON public.announcements (church_id, is_active, is_pinned DESC, publish_date DESC);

CREATE INDEX IF NOT EXISTS idx_support_church_status ON public.support_requests (church_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_submitted_by ON public.support_requests (submitted_by, created_at DESC);

-- -----------------------------------------------------------------------------
-- 7. UPDATED_AT TRIGGERS
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'churches',
    'profiles',
    'church_memberships',
    'church_invitations',
    'members',
    'official_records',
    'documents',
    'financial_transactions',
    'budgets',
    'events',
    'volunteer_assignments',
    'announcements',
    'support_requests'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
      t, t
    );
  END LOOP;
END;
$$;

-- -----------------------------------------------------------------------------
-- 8. AUTH PROFILE SYNC & LAST-ADMIN GUARD
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, ''), '@', 1))
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = CASE
        WHEN trim(public.profiles.full_name) = '' THEN EXCLUDED.full_name
        ELSE public.profiles.full_name
      END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.prevent_last_admin_removal()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  other_admins integer;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.is_active AND OLD.can_manage_users THEN
      SELECT count(*) INTO other_admins
      FROM public.church_memberships
      WHERE church_id = OLD.church_id
        AND id <> OLD.id
        AND is_active = true
        AND can_manage_users = true;

      IF other_admins = 0 AND EXISTS (SELECT 1 FROM public.churches WHERE id = OLD.church_id) THEN
        RAISE EXCEPTION 'Each church must keep at least one active administrator who can manage users.';
      END IF;
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.is_active AND OLD.can_manage_users AND (NOT NEW.is_active OR NOT NEW.can_manage_users) THEN
      SELECT count(*) INTO other_admins
      FROM public.church_memberships
      WHERE church_id = OLD.church_id
        AND id <> OLD.id
        AND is_active = true
        AND can_manage_users = true;

      IF other_admins = 0 THEN
        RAISE EXCEPTION 'Each church must keep at least one active administrator who can manage users.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_last_admin_removal ON public.church_memberships;
CREATE TRIGGER trg_prevent_last_admin_removal
  BEFORE UPDATE OR DELETE ON public.church_memberships
  FOR EACH ROW EXECUTE FUNCTION public.prevent_last_admin_removal();

-- -----------------------------------------------------------------------------
-- 9. SECURITY HELPER FUNCTIONS FOR RLS
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_church_member(p_church_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.church_memberships m
    WHERE m.church_id = p_church_id
      AND m.user_id = auth.uid()
      AND m.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.has_church_permission(p_church_id uuid, p_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.church_memberships m
    WHERE m.church_id = p_church_id
      AND m.user_id = auth.uid()
      AND m.is_active = true
      AND (
        CASE p_permission
          WHEN 'access_admin' THEN m.can_access_admin
          WHEN 'manage_admin' THEN m.can_manage_admin
          WHEN 'access_finance' THEN m.can_access_finance
          WHEN 'manage_finance' THEN m.can_manage_finance
          WHEN 'access_operations' THEN m.can_access_operations
          WHEN 'manage_operations' THEN m.can_manage_operations
          WHEN 'manage_users' THEN m.can_manage_users
          WHEN 'view_reports' THEN m.can_view_reports
          ELSE false
        END
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.shares_church_with(p_other_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.church_memberships mine
    JOIN public.church_memberships theirs
      ON mine.church_id = theirs.church_id
    WHERE mine.user_id = auth.uid()
      AND mine.is_active = true
      AND theirs.user_id = p_other_user_id
  );
$$;

-- -----------------------------------------------------------------------------
-- 10. ENABLE ROW LEVEL SECURITY & DEFINE POLICIES
-- -----------------------------------------------------------------------------

ALTER TABLE public.churches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.church_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.church_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.official_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;

-- churches
DROP POLICY IF EXISTS churches_select ON public.churches;
CREATE POLICY churches_select ON public.churches
  FOR SELECT TO authenticated
  USING (public.is_church_member(id));

DROP POLICY IF EXISTS churches_update ON public.churches;
CREATE POLICY churches_update ON public.churches
  FOR UPDATE TO authenticated
  USING (public.has_church_permission(id, 'manage_users'))
  WITH CHECK (public.has_church_permission(id, 'manage_users'));

-- profiles
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.shares_church_with(id));

DROP POLICY IF EXISTS profiles_insert ON public.profiles;
CREATE POLICY profiles_insert ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS profiles_update ON public.profiles;
CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- church_memberships
DROP POLICY IF EXISTS memberships_select ON public.church_memberships;
CREATE POLICY memberships_select ON public.church_memberships
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_church_permission(church_id, 'manage_users'));

DROP POLICY IF EXISTS memberships_insert ON public.church_memberships;
CREATE POLICY memberships_insert ON public.church_memberships
  FOR INSERT TO authenticated
  WITH CHECK (public.has_church_permission(church_id, 'manage_users'));

DROP POLICY IF EXISTS memberships_update ON public.church_memberships;
CREATE POLICY memberships_update ON public.church_memberships
  FOR UPDATE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_users'))
  WITH CHECK (public.has_church_permission(church_id, 'manage_users'));

DROP POLICY IF EXISTS memberships_delete ON public.church_memberships;
CREATE POLICY memberships_delete ON public.church_memberships
  FOR DELETE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_users'));

-- church_invitations
DROP POLICY IF EXISTS invitations_select ON public.church_invitations;
CREATE POLICY invitations_select ON public.church_invitations
  FOR SELECT TO authenticated
  USING (public.has_church_permission(church_id, 'manage_users'));

DROP POLICY IF EXISTS invitations_insert ON public.church_invitations;
CREATE POLICY invitations_insert ON public.church_invitations
  FOR INSERT TO authenticated
  WITH CHECK (public.has_church_permission(church_id, 'manage_users'));

DROP POLICY IF EXISTS invitations_update ON public.church_invitations;
CREATE POLICY invitations_update ON public.church_invitations
  FOR UPDATE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_users'))
  WITH CHECK (public.has_church_permission(church_id, 'manage_users'));

DROP POLICY IF EXISTS invitations_delete ON public.church_invitations;
CREATE POLICY invitations_delete ON public.church_invitations
  FOR DELETE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_users'));

-- members (Administrative)
DROP POLICY IF EXISTS members_select ON public.members;
CREATE POLICY members_select ON public.members
  FOR SELECT TO authenticated
  USING (public.has_church_permission(church_id, 'access_admin'));

DROP POLICY IF EXISTS members_insert ON public.members;
CREATE POLICY members_insert ON public.members
  FOR INSERT TO authenticated
  WITH CHECK (public.has_church_permission(church_id, 'manage_admin'));

DROP POLICY IF EXISTS members_update ON public.members;
CREATE POLICY members_update ON public.members
  FOR UPDATE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_admin'))
  WITH CHECK (public.has_church_permission(church_id, 'manage_admin'));

DROP POLICY IF EXISTS members_delete ON public.members;
CREATE POLICY members_delete ON public.members
  FOR DELETE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_admin'));

-- official_records (Administrative)
DROP POLICY IF EXISTS official_records_select ON public.official_records;
CREATE POLICY official_records_select ON public.official_records
  FOR SELECT TO authenticated
  USING (public.has_church_permission(church_id, 'access_admin'));

DROP POLICY IF EXISTS official_records_insert ON public.official_records;
CREATE POLICY official_records_insert ON public.official_records
  FOR INSERT TO authenticated
  WITH CHECK (public.has_church_permission(church_id, 'manage_admin'));

DROP POLICY IF EXISTS official_records_update ON public.official_records;
CREATE POLICY official_records_update ON public.official_records
  FOR UPDATE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_admin'))
  WITH CHECK (public.has_church_permission(church_id, 'manage_admin'));

DROP POLICY IF EXISTS official_records_delete ON public.official_records;
CREATE POLICY official_records_delete ON public.official_records
  FOR DELETE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_admin'));

-- documents (Strict separation between Administrative and Financial documents)
DROP POLICY IF EXISTS documents_select ON public.documents;
CREATE POLICY documents_select ON public.documents
  FOR SELECT TO authenticated
  USING (
    CASE
      WHEN is_financial OR bucket_name = 'financial-documents'
        THEN public.has_church_permission(church_id, 'access_finance')
      ELSE public.has_church_permission(church_id, 'access_admin')
    END
  );

DROP POLICY IF EXISTS documents_insert ON public.documents;
CREATE POLICY documents_insert ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (
    CASE
      WHEN is_financial OR bucket_name = 'financial-documents'
        THEN public.has_church_permission(church_id, 'manage_finance')
      ELSE public.has_church_permission(church_id, 'manage_admin')
    END
  );

DROP POLICY IF EXISTS documents_update ON public.documents;
CREATE POLICY documents_update ON public.documents
  FOR UPDATE TO authenticated
  USING (
    CASE
      WHEN is_financial OR bucket_name = 'financial-documents'
        THEN public.has_church_permission(church_id, 'manage_finance')
      ELSE public.has_church_permission(church_id, 'manage_admin')
    END
  )
  WITH CHECK (
    CASE
      WHEN is_financial OR bucket_name = 'financial-documents'
        THEN public.has_church_permission(church_id, 'manage_finance')
      ELSE public.has_church_permission(church_id, 'manage_admin')
    END
  );

DROP POLICY IF EXISTS documents_delete ON public.documents;
CREATE POLICY documents_delete ON public.documents
  FOR DELETE TO authenticated
  USING (
    CASE
      WHEN is_financial OR bucket_name = 'financial-documents'
        THEN public.has_church_permission(church_id, 'manage_finance')
      ELSE public.has_church_permission(church_id, 'manage_admin')
    END
  );

-- financial_transactions (Finance ONLY)
DROP POLICY IF EXISTS fin_tx_select ON public.financial_transactions;
CREATE POLICY fin_tx_select ON public.financial_transactions
  FOR SELECT TO authenticated
  USING (public.has_church_permission(church_id, 'access_finance'));

DROP POLICY IF EXISTS fin_tx_insert ON public.financial_transactions;
CREATE POLICY fin_tx_insert ON public.financial_transactions
  FOR INSERT TO authenticated
  WITH CHECK (public.has_church_permission(church_id, 'manage_finance'));

DROP POLICY IF EXISTS fin_tx_update ON public.financial_transactions;
CREATE POLICY fin_tx_update ON public.financial_transactions
  FOR UPDATE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_finance'))
  WITH CHECK (public.has_church_permission(church_id, 'manage_finance'));

DROP POLICY IF EXISTS fin_tx_delete ON public.financial_transactions;
CREATE POLICY fin_tx_delete ON public.financial_transactions
  FOR DELETE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_finance'));

-- budgets (Finance ONLY)
DROP POLICY IF EXISTS budgets_select ON public.budgets;
CREATE POLICY budgets_select ON public.budgets
  FOR SELECT TO authenticated
  USING (public.has_church_permission(church_id, 'access_finance'));

DROP POLICY IF EXISTS budgets_insert ON public.budgets;
CREATE POLICY budgets_insert ON public.budgets
  FOR INSERT TO authenticated
  WITH CHECK (public.has_church_permission(church_id, 'manage_finance'));

DROP POLICY IF EXISTS budgets_update ON public.budgets;
CREATE POLICY budgets_update ON public.budgets
  FOR UPDATE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_finance'))
  WITH CHECK (public.has_church_permission(church_id, 'manage_finance'));

DROP POLICY IF EXISTS budgets_delete ON public.budgets;
CREATE POLICY budgets_delete ON public.budgets
  FOR DELETE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_finance'));

-- events (Church members can view for Dashboard; Operations managers can modify)
DROP POLICY IF EXISTS events_select ON public.events;
CREATE POLICY events_select ON public.events
  FOR SELECT TO authenticated
  USING (public.is_church_member(church_id));

DROP POLICY IF EXISTS events_insert ON public.events;
CREATE POLICY events_insert ON public.events
  FOR INSERT TO authenticated
  WITH CHECK (public.has_church_permission(church_id, 'manage_operations'));

DROP POLICY IF EXISTS events_update ON public.events;
CREATE POLICY events_update ON public.events
  FOR UPDATE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_operations'))
  WITH CHECK (public.has_church_permission(church_id, 'manage_operations'));

DROP POLICY IF EXISTS events_delete ON public.events;
CREATE POLICY events_delete ON public.events
  FOR DELETE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_operations'));

-- volunteer_assignments (Operations)
DROP POLICY IF EXISTS volunteers_select ON public.volunteer_assignments;
CREATE POLICY volunteers_select ON public.volunteer_assignments
  FOR SELECT TO authenticated
  USING (public.has_church_permission(church_id, 'access_operations'));

DROP POLICY IF EXISTS volunteers_insert ON public.volunteer_assignments;
CREATE POLICY volunteers_insert ON public.volunteer_assignments
  FOR INSERT TO authenticated
  WITH CHECK (public.has_church_permission(church_id, 'manage_operations'));

DROP POLICY IF EXISTS volunteers_update ON public.volunteer_assignments;
CREATE POLICY volunteers_update ON public.volunteer_assignments
  FOR UPDATE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_operations'))
  WITH CHECK (public.has_church_permission(church_id, 'manage_operations'));

DROP POLICY IF EXISTS volunteers_delete ON public.volunteer_assignments;
CREATE POLICY volunteers_delete ON public.volunteer_assignments
  FOR DELETE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_operations'));

-- announcements (Church members can read; admin/operations/user-managers can manage)
DROP POLICY IF EXISTS announcements_select ON public.announcements;
CREATE POLICY announcements_select ON public.announcements
  FOR SELECT TO authenticated
  USING (public.is_church_member(church_id));

DROP POLICY IF EXISTS announcements_insert ON public.announcements;
CREATE POLICY announcements_insert ON public.announcements
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_church_permission(church_id, 'manage_admin')
    OR public.has_church_permission(church_id, 'manage_operations')
    OR public.has_church_permission(church_id, 'manage_users')
  );

DROP POLICY IF EXISTS announcements_update ON public.announcements;
CREATE POLICY announcements_update ON public.announcements
  FOR UPDATE TO authenticated
  USING (
    public.has_church_permission(church_id, 'manage_admin')
    OR public.has_church_permission(church_id, 'manage_operations')
    OR public.has_church_permission(church_id, 'manage_users')
  )
  WITH CHECK (
    public.has_church_permission(church_id, 'manage_admin')
    OR public.has_church_permission(church_id, 'manage_operations')
    OR public.has_church_permission(church_id, 'manage_users')
  );

DROP POLICY IF EXISTS announcements_delete ON public.announcements;
CREATE POLICY announcements_delete ON public.announcements
  FOR DELETE TO authenticated
  USING (
    public.has_church_permission(church_id, 'manage_admin')
    OR public.has_church_permission(church_id, 'manage_operations')
    OR public.has_church_permission(church_id, 'manage_users')
  );

-- support_requests (Submitter can read own; User Managers can read and update all church requests)
DROP POLICY IF EXISTS support_select ON public.support_requests;
CREATE POLICY support_select ON public.support_requests
  FOR SELECT TO authenticated
  USING (
    public.is_church_member(church_id)
    AND (submitted_by = auth.uid() OR public.has_church_permission(church_id, 'manage_users'))
  );

DROP POLICY IF EXISTS support_insert ON public.support_requests;
CREATE POLICY support_insert ON public.support_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_church_member(church_id)
    AND submitted_by = auth.uid()
  );

DROP POLICY IF EXISTS support_update ON public.support_requests;
CREATE POLICY support_update ON public.support_requests
  FOR UPDATE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_users'))
  WITH CHECK (public.has_church_permission(church_id, 'manage_users'));

DROP POLICY IF EXISTS support_delete ON public.support_requests;
CREATE POLICY support_delete ON public.support_requests
  FOR DELETE TO authenticated
  USING (public.has_church_permission(church_id, 'manage_users'));

-- -----------------------------------------------------------------------------
-- 11. SECURE APPLICATION RPCS
-- -----------------------------------------------------------------------------

-- Onboarding: Create first church and assign current user as Pastor / Administrator
CREATE OR REPLACE FUNCTION public.create_church_with_admin(
  p_church_name text,
  p_denomination text DEFAULT NULL,
  p_city text DEFAULT NULL,
  p_province text DEFAULT NULL,
  p_admin_full_name text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text;
  v_church_id uuid;
  v_clean_name text := trim(COALESCE(p_church_name, ''));
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to set up a church.';
  END IF;

  IF char_length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Please enter a valid church name (at least 2 characters).';
  END IF;

  v_email := lower(trim(COALESCE(auth.jwt() ->> 'email', '')));

  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    v_user_id,
    COALESCE(v_email, ''),
    COALESCE(NULLIF(trim(p_admin_full_name), ''), split_part(COALESCE(v_email, ''), '@', 1))
  )
  ON CONFLICT (id) DO UPDATE
  SET full_name = COALESCE(NULLIF(trim(p_admin_full_name), ''), public.profiles.full_name);

  INSERT INTO public.churches (name, denomination, city, province)
  VALUES (
    v_clean_name,
    NULLIF(trim(COALESCE(p_denomination, '')), ''),
    NULLIF(trim(COALESCE(p_city, '')), ''),
    NULLIF(trim(COALESCE(p_province, '')), '')
  )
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
  );

  RETURN v_church_id;
END;
$$;

-- Claim pending invitations matching the authenticated user's email
CREATE OR REPLACE FUNCTION public.claim_pending_invitations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text;
  v_inv RECORD;
  v_claimed integer := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN 0;
  END IF;

  v_email := lower(trim(COALESCE(auth.jwt() ->> 'email', '')));
  IF v_email = '' THEN
    RETURN 0;
  END IF;

  INSERT INTO public.profiles (id, email, full_name)
  VALUES (v_user_id, v_email, split_part(v_email, '@', 1))
  ON CONFLICT (id) DO NOTHING;

  FOR v_inv IN
    SELECT *
    FROM public.church_invitations
    WHERE lower(trim(email)) = v_email
      AND status = 'pending'
      AND expires_at > now()
  LOOP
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
      v_inv.church_id,
      v_user_id,
      v_inv.role,
      v_inv.can_access_admin,
      v_inv.can_manage_admin,
      v_inv.can_access_finance,
      v_inv.can_manage_finance,
      v_inv.can_access_operations,
      v_inv.can_manage_operations,
      v_inv.can_manage_users,
      v_inv.can_view_reports,
      true,
      v_inv.invited_by
    )
    ON CONFLICT (church_id, user_id) DO UPDATE
    SET role = EXCLUDED.role,
        can_access_admin = EXCLUDED.can_access_admin,
        can_manage_admin = EXCLUDED.can_manage_admin,
        can_access_finance = EXCLUDED.can_access_finance,
        can_manage_finance = EXCLUDED.can_manage_finance,
        can_access_operations = EXCLUDED.can_access_operations,
        can_manage_operations = EXCLUDED.can_manage_operations,
        can_manage_users = EXCLUDED.can_manage_users,
        can_view_reports = EXCLUDED.can_view_reports,
        is_active = true;

    UPDATE public.church_invitations
    SET status = 'accepted'
    WHERE id = v_inv.id;

    v_claimed := v_claimed + 1;
  END LOOP;

  RETURN v_claimed;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_pending_invitations()
RETURNS TABLE (
  id uuid,
  church_id uuid,
  church_name text,
  role text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    i.id,
    i.church_id,
    c.name AS church_name,
    i.role,
    i.created_at
  FROM public.church_invitations i
  JOIN public.churches c ON c.id = i.church_id
  WHERE auth.uid() IS NOT NULL
    AND lower(trim(i.email)) = lower(trim(COALESCE(auth.jwt() ->> 'email', '')))
    AND i.status = 'pending'
    AND i.expires_at > now()
  ORDER BY i.created_at DESC;
$$;

-- Add an existing account or create an invitation by email (only for user managers)
CREATE OR REPLACE FUNCTION public.invite_or_add_church_user(
  p_church_id uuid,
  p_email text,
  p_role text,
  p_can_access_admin boolean,
  p_can_manage_admin boolean,
  p_can_access_finance boolean,
  p_can_manage_finance boolean,
  p_can_access_operations boolean,
  p_can_manage_operations boolean,
  p_can_manage_users boolean,
  p_can_view_reports boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_email text := lower(trim(COALESCE(p_email, '')));
  v_target_user_id uuid;
  v_membership_id uuid;
  v_invitation_id uuid;
BEGIN
  IF v_caller IS NULL OR NOT public.has_church_permission(p_church_id, 'manage_users') THEN
    RAISE EXCEPTION 'You do not have permission to manage users for this church.';
  END IF;

  IF v_email = '' OR position('@' IN v_email) = 0 THEN
    RAISE EXCEPTION 'Please enter a valid email address.';
  END IF;

  SELECT id INTO v_target_user_id
  FROM public.profiles
  WHERE lower(trim(email)) = v_email
  LIMIT 1;

  IF v_target_user_id IS NOT NULL THEN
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
      p_church_id,
      v_target_user_id,
      p_role,
      p_can_access_admin,
      p_can_manage_admin,
      p_can_access_finance,
      p_can_manage_finance,
      p_can_access_operations,
      p_can_manage_operations,
      p_can_manage_users,
      p_can_view_reports,
      true,
      v_caller
    )
    ON CONFLICT (church_id, user_id) DO UPDATE
    SET role = EXCLUDED.role,
        can_access_admin = EXCLUDED.can_access_admin,
        can_manage_admin = EXCLUDED.can_manage_admin,
        can_access_finance = EXCLUDED.can_access_finance,
        can_manage_finance = EXCLUDED.can_manage_finance,
        can_access_operations = EXCLUDED.can_access_operations,
        can_manage_operations = EXCLUDED.can_manage_operations,
        can_manage_users = EXCLUDED.can_manage_users,
        can_view_reports = EXCLUDED.can_view_reports,
        is_active = true
    RETURNING id INTO v_membership_id;

    RETURN jsonb_build_object('mode', 'added', 'id', v_membership_id, 'email', v_email);
  END IF;

  -- Create or update a pending invitation
  SELECT id INTO v_invitation_id
  FROM public.church_invitations
  WHERE church_id = p_church_id
    AND lower(trim(email)) = v_email
    AND status = 'pending'
  LIMIT 1;

  IF v_invitation_id IS NOT NULL THEN
    UPDATE public.church_invitations
    SET role = p_role,
        can_access_admin = p_can_access_admin,
        can_manage_admin = p_can_manage_admin,
        can_access_finance = p_can_access_finance,
        can_manage_finance = p_can_manage_finance,
        can_access_operations = p_can_access_operations,
        can_manage_operations = p_can_manage_operations,
        can_manage_users = p_can_manage_users,
        can_view_reports = p_can_view_reports,
        invited_by = v_caller,
        expires_at = now() + interval '30 days'
    WHERE id = v_invitation_id;
  ELSE
    INSERT INTO public.church_invitations (
      church_id,
      email,
      role,
      can_access_admin,
      can_manage_admin,
      can_access_finance,
      can_manage_finance,
      can_access_operations,
      can_manage_operations,
      can_manage_users,
      can_view_reports,
      status,
      invited_by
    )
    VALUES (
      p_church_id,
      v_email,
      p_role,
      p_can_access_admin,
      p_can_manage_admin,
      p_can_access_finance,
      p_can_manage_finance,
      p_can_access_operations,
      p_can_manage_operations,
      p_can_manage_users,
      p_can_view_reports,
      'pending',
      v_caller
    )
    RETURNING id INTO v_invitation_id;
  END IF;

  RETURN jsonb_build_object('mode', 'invited', 'id', v_invitation_id, 'email', v_email);
END;
$$;

-- Non-financial Church Overview Summary RPC for the main Dashboard.
-- NEVER queries financial_transactions or budgets and NEVER returns contact PII.
CREATE OR REPLACE FUNCTION public.get_church_dashboard_summary(p_church_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today_ph date := (now() AT TIME ZONE 'Asia/Manila')::date;
  v_active_members integer := 0;
  v_total_members integer := 0;
  v_official_records integer := 0;
  v_upcoming_events integer := 0;
  v_upcoming_volunteers integer := 0;
  v_open_support integer := NULL;
  v_recent_activities jsonb := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_church_member(p_church_id) THEN
    RAISE EXCEPTION 'Access denied for this church.';
  END IF;

  SELECT
    count(*) FILTER (WHERE membership_status = 'active'),
    count(*)
  INTO v_active_members, v_total_members
  FROM public.members
  WHERE church_id = p_church_id;

  SELECT count(*) INTO v_official_records
  FROM public.official_records
  WHERE church_id = p_church_id;

  SELECT count(*) INTO v_upcoming_events
  FROM public.events
  WHERE church_id = p_church_id
    AND status = 'scheduled'
    AND event_date >= v_today_ph;

  SELECT count(*) INTO v_upcoming_volunteers
  FROM public.volunteer_assignments
  WHERE church_id = p_church_id
    AND assignment_date >= v_today_ph
    AND status IN ('assigned', 'confirmed');

  IF public.has_church_permission(p_church_id, 'manage_users') THEN
    SELECT count(*) INTO v_open_support
    FROM public.support_requests
    WHERE church_id = p_church_id
      AND status <> 'resolved';
  END IF;

  SELECT COALESCE(jsonb_agg(combined.item ORDER BY combined.occurred_at DESC), '[]'::jsonb)
  INTO v_recent_activities
  FROM (
    (
      SELECT
        jsonb_build_object(
          'id', m.id,
          'kind', 'member',
          'title', 'Member record added',
          'subtitle', CASE
            WHEN public.has_church_permission(p_church_id, 'access_admin')
              THEN left(m.first_name, 1) || '. ' || m.last_name || ' (' || initcap(m.membership_status) || ')'
            ELSE initcap(m.membership_status) || ' member profile added'
          END,
          'occurred_at', m.created_at
        ) AS item,
        m.created_at AS occurred_at
      FROM public.members m
      WHERE m.church_id = p_church_id
      ORDER BY m.created_at DESC
      LIMIT 4
    )
    UNION ALL
    (
      SELECT
        jsonb_build_object(
          'id', r.id,
          'kind', 'official_record',
          'title', initcap(r.record_type) || ' record updated',
          'subtitle', to_char(r.event_date, 'Mon DD, YYYY'),
          'occurred_at', r.updated_at
        ) AS item,
        r.updated_at AS occurred_at
      FROM public.official_records r
      WHERE r.church_id = p_church_id
      ORDER BY r.updated_at DESC
      LIMIT 4
    )
    UNION ALL
    (
      SELECT
        jsonb_build_object(
          'id', e.id,
          'kind', 'event',
          'title', e.title,
          'subtitle', 'Event scheduled for ' || to_char(e.event_date, 'Mon DD, YYYY'),
          'occurred_at', e.created_at
        ) AS item,
        e.created_at AS occurred_at
      FROM public.events e
      WHERE e.church_id = p_church_id
      ORDER BY e.created_at DESC
      LIMIT 4
    )
    ORDER BY occurred_at DESC
    LIMIT 8
  ) combined;

  RETURN jsonb_build_object(
    'active_members_count', v_active_members,
    'total_members_count', v_total_members,
    'official_records_count', v_official_records,
    'upcoming_events_count', v_upcoming_events,
    'upcoming_volunteers_count', v_upcoming_volunteers,
    'open_support_requests_count', v_open_support,
    'recent_activities', v_recent_activities
  );
END;
$$;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

GRANT EXECUTE ON FUNCTION public.try_parse_uuid(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_church_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_church_permission(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.shares_church_with(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.create_church_with_admin(text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_church_with_admin(text, text, text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.claim_pending_invitations() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_pending_invitations() TO authenticated;

REVOKE ALL ON FUNCTION public.get_my_pending_invitations() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_pending_invitations() TO authenticated;

REVOKE ALL ON FUNCTION public.invite_or_add_church_user(uuid, text, text, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.invite_or_add_church_user(uuid, text, text, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.get_church_dashboard_summary(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_church_dashboard_summary(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 12. PRIVATE SUPABASE STORAGE BUCKETS & POLICIES
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('church-documents', 'church-documents', false),
  ('financial-documents', 'financial-documents', false)
ON CONFLICT (id) DO UPDATE SET public = false;

-- church-documents policies (folder structure: <church_id>/<filename>)
DROP POLICY IF EXISTS church_docs_select ON storage.objects;
CREATE POLICY church_docs_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'church-documents'
    AND public.has_church_permission(public.try_parse_uuid((storage.foldername(name))[1]), 'access_admin')
  );

DROP POLICY IF EXISTS church_docs_insert ON storage.objects;
CREATE POLICY church_docs_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'church-documents'
    AND public.has_church_permission(public.try_parse_uuid((storage.foldername(name))[1]), 'manage_admin')
  );

DROP POLICY IF EXISTS church_docs_update ON storage.objects;
CREATE POLICY church_docs_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'church-documents'
    AND public.has_church_permission(public.try_parse_uuid((storage.foldername(name))[1]), 'manage_admin')
  );

DROP POLICY IF EXISTS church_docs_delete ON storage.objects;
CREATE POLICY church_docs_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'church-documents'
    AND public.has_church_permission(public.try_parse_uuid((storage.foldername(name))[1]), 'manage_admin')
  );

-- financial-documents policies (Finance permission required)
DROP POLICY IF EXISTS fin_docs_select ON storage.objects;
CREATE POLICY fin_docs_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'financial-documents'
    AND public.has_church_permission(public.try_parse_uuid((storage.foldername(name))[1]), 'access_finance')
  );

DROP POLICY IF EXISTS fin_docs_insert ON storage.objects;
CREATE POLICY fin_docs_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'financial-documents'
    AND public.has_church_permission(public.try_parse_uuid((storage.foldername(name))[1]), 'manage_finance')
  );

DROP POLICY IF EXISTS fin_docs_update ON storage.objects;
CREATE POLICY fin_docs_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'financial-documents'
    AND public.has_church_permission(public.try_parse_uuid((storage.foldername(name))[1]), 'manage_finance')
  );

DROP POLICY IF EXISTS fin_docs_delete ON storage.objects;
CREATE POLICY fin_docs_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'financial-documents'
    AND public.has_church_permission(public.try_parse_uuid((storage.foldername(name))[1]), 'manage_finance')
  );

-- -----------------------------------------------------------------------------
-- 13. SELECTIVE REALTIME PUBLICATION
-- -----------------------------------------------------------------------------
-- Only non-sensitive operational & support tables are published to Realtime.
-- Financial transactions and member records are NOT added to Realtime.

DO $$
DECLARE
  tbl text;
  realtime_tables text[] := ARRAY['events', 'announcements', 'support_requests'];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY realtime_tables LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END;
$$;
