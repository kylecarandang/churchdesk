-- =============================================================================
-- ChurchDesk — Presentation Demo Data Seed for contact@kylecarandang.com
-- =============================================================================
-- Safe to run on your existing database in the Supabase SQL Editor.
-- It does NOT wipe existing data; it ensures contact@kylecarandang.com has
-- Pastor / Administrator access to a church workspace and populates a full,
-- realistic Philippine church demo dataset across every module.
--
-- PREREQUISITE:
-- contact@kylecarandang.com must already exist in Authentication -> Users
-- (i.e. signed up once in the app or created in Supabase Auth).
-- =============================================================================

-- 1. Ensure get_my_pending_invitations RPC exists for the Notification Bell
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

REVOKE ALL ON FUNCTION public.get_my_pending_invitations() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_pending_invitations() TO authenticated;

-- 2. Populate demo church & full dataset for contact@kylecarandang.com
DO $$
DECLARE
  v_email text := 'contact@kylecarandang.com';
  v_user_id uuid;
  v_church_id uuid;
  v_today date := (now() AT TIME ZONE 'Asia/Manila')::date;
  v_curr_year integer := EXTRACT(YEAR FROM v_today)::integer;
  v_curr_month integer := EXTRACT(MONTH FROM v_today)::integer;
  v_prev_month_date date := (date_trunc('month', v_today) - interval '1 month')::date;
  v_ev_sunday uuid;
  v_ev_prayer uuid;
  v_ev_youth uuid;
  v_ev_baptism uuid;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(trim(email)) = lower(trim(v_email))
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Account % was not found in auth.users. Sign up once or create the user in Supabase Authentication first.', v_email;
  END IF;

  INSERT INTO public.profiles (id, email, full_name, phone)
  VALUES (v_user_id, v_email, 'Ptr. Kyle Carandang', '0917 555 0148')
  ON CONFLICT (id) DO UPDATE
  SET full_name = CASE
    WHEN trim(public.profiles.full_name) = '' THEN 'Ptr. Kyle Carandang'
    ELSE public.profiles.full_name
  END;

  -- Reuse existing church for this user if present, otherwise create one
  SELECT cm.church_id INTO v_church_id
  FROM public.church_memberships cm
  WHERE cm.user_id = v_user_id
    AND cm.is_active = true
  ORDER BY cm.created_at ASC
  LIMIT 1;

  IF v_church_id IS NULL THEN
    INSERT INTO public.churches (
      name, denomination, address, city, province, country, phone, email
    )
    VALUES (
      'Grace Community Fellowship — Quezon City',
      'Evangelical Christian Fellowship',
      '42 Katipunan Ave, Loyola Heights',
      'Quezon City',
      'Metro Manila',
      'Philippines',
      '(02) 8921-4410',
      'office@gracefellowshipqc.ph'
    )
    RETURNING id INTO v_church_id;
  END IF;

  INSERT INTO public.church_memberships (
    church_id, user_id, role,
    can_access_admin, can_manage_admin,
    can_access_finance, can_manage_finance,
    can_access_operations, can_manage_operations,
    can_manage_users, can_view_reports,
    is_active, invited_by
  )
  VALUES (
    v_church_id, v_user_id, 'pastor_admin',
    true, true, true, true, true, true, true, true,
    true, v_user_id
  )
  ON CONFLICT (church_id, user_id) DO UPDATE
  SET role = 'pastor_admin',
      can_access_admin = true,
      can_manage_admin = true,
      can_access_finance = true,
      can_manage_finance = true,
      can_access_operations = true,
      can_manage_operations = true,
      can_manage_users = true,
      can_view_reports = true,
      is_active = true;

  -- Members (18 realistic records)
  IF NOT EXISTS (SELECT 1 FROM public.members WHERE church_id = v_church_id) THEN
    INSERT INTO public.members (
      church_id, first_name, last_name, contact_number, email, address,
      date_registered, membership_status, ministry_department, notes, created_by, updated_by
    ) VALUES
      (v_church_id, 'Maria Clara', 'Santos', '0917 234 5678', 'maria.santos@example.ph', 'Brgy. Loyola Heights, Quezon City', v_today - 420, 'active', 'Worship Team', 'Choir soprano and Sunday school helper', v_user_id, v_user_id),
      (v_church_id, 'Juanito', 'Dela Cruz', '0918 345 6789', 'juanito.dc@example.ph', 'Brgy. Teachers Village, Quezon City', v_today - 380, 'active', 'Men''s Ministry', 'Usher coordinator for 9:00 AM service', v_user_id, v_user_id),
      (v_church_id, 'Rebekah', 'Reyes', '0919 456 7890', 'rebekah.reyes@example.ph', 'Marikina Heights, Marikina City', v_today - 310, 'active', 'Children''s Ministry', 'Kids Church Grade 1-3 teacher', v_user_id, v_user_id),
      (v_church_id, 'Mark Anthony', 'Bautista', '0920 567 8901', 'mark.bautista@example.ph', 'Brgy. Kamuning, Quezon City', v_today - 295, 'active', 'Technical & Media', 'Audio mixer and livestream volunteer', v_user_id, v_user_id),
      (v_church_id, 'Lorna', 'Villanueva', '0917 678 9012', NULL, 'Brgy. UP Campus, Quezon City', v_today - 250, 'active', 'Women''s Fellowship', 'Leads Wednesday morning prayer circle', v_user_id, v_user_id),
      (v_church_id, 'Gabriel', 'Mendoza', '0927 789 0123', 'gabe.mendoza@example.ph', 'Cubao, Quezon City', v_today - 210, 'active', 'Youth Ministry', 'Youth cell group leader', v_user_id, v_user_id),
      (v_church_id, 'Hannah Grace', 'Navarro', '0917 890 1234', 'hannah.navarro@example.ph', 'Brgy. Project 4, Quezon City', v_today - 180, 'active', 'Worship Team', 'Keyboardist', v_user_id, v_user_id),
      (v_church_id, 'Eduardo', 'Ramos', '0928 901 2345', NULL, 'Pasig City', v_today - 165, 'active', 'Missions & Outreach', 'Assists barangay feeding program', v_user_id, v_user_id),
      (v_church_id, 'Teresa', 'Aquino', '0915 112 3344', 'teresa.aquino@example.ph', 'San Juan City', v_today - 140, 'active', 'Hospitality', 'Welcome desk & Communion prep', v_user_id, v_user_id),
      (v_church_id, 'Daniel', 'Garcia', '0916 223 4455', 'daniel.garcia@example.ph', 'Brgy. Katipunan, Quezon City', v_today - 120, 'active', 'Youth Ministry', 'Acoustic guitar & youth camp logistics', v_user_id, v_user_id),
      (v_church_id, 'Clarissa', 'Fernandez', '0998 334 5566', 'clarissa.f@example.ph', 'Fairview, Quezon City', v_today - 95, 'active', 'Intercessory Team', NULL, v_user_id, v_user_id),
      (v_church_id, 'Paolo', 'Lim', '0917 445 6677', 'paolo.lim@example.ph', 'New Manila, Quezon City', v_today - 60, 'active', 'Finance Committee', 'Assists with Sunday offering count', v_user_id, v_user_id),
      (v_church_id, 'Sofia', 'Castillo', '0926 556 7788', 'sofia.castillo@example.ph', 'Diliman, Quezon City', v_today - 25, 'visitor', 'Young Adults', 'Attended last 3 Sunday worship services', v_user_id, v_user_id),
      (v_church_id, 'Nathaniel', 'Torres', '0918 667 8899', 'nathan.torres@example.ph', 'Antipolo, Rizal', v_today - 14, 'visitor', NULL, 'Interested in New Believers class', v_user_id, v_user_id),
      (v_church_id, 'Angela', 'Pascual', '0917 778 9900', NULL, 'Brgy. Krus na Ligas, Quezon City', v_today - 10, 'visitor', 'Youth Ministry', 'Invited by Gabriel Mendoza', v_user_id, v_user_id),
      (v_church_id, 'Roberto', 'Salazar', '0922 889 0011', NULL, 'Commonwealth, Quezon City', v_today - 500, 'inactive', 'Men''s Ministry', 'Needs pastoral follow-up visit', v_user_id, v_user_id),
      (v_church_id, 'Evelyn', 'Mercado', '0917 990 1122', NULL, 'Cebu City', v_today - 610, 'transferred', 'Women''s Fellowship', 'Relocated to Cebu branch fellowship', v_user_id, v_user_id),
      (v_church_id, 'Ernesto', 'Diaz', NULL, NULL, 'Quezon City', v_today - 900, 'deceased', NULL, 'With the Lord — Memorial held Jan 2026', v_user_id, v_user_id);
  END IF;

  -- Official Records (6 records)
  IF NOT EXISTS (SELECT 1 FROM public.official_records WHERE church_id = v_church_id) THEN
    INSERT INTO public.official_records (
      church_id, record_type, person_involved, secondary_person, event_date,
      reference_number, officiant, location, notes, created_by, updated_by
    ) VALUES
      (v_church_id, 'baptism', 'Gabriel Mendoza', 'Parents: Jose & Elena Mendoza', v_today - 190, 'BAP-2026-001', 'Ptr. Kyle Carandang', 'Main Sanctuary Baptistery', 'Water baptism during Easter Sunday service', v_user_id, v_user_id),
      (v_church_id, 'baptism', 'Hannah Grace Navarro', 'Parents: Rolando & Mercy Navarro', v_today - 190, 'BAP-2026-002', 'Ptr. Kyle Carandang', 'Main Sanctuary Baptistery', 'Water baptism during Easter Sunday service', v_user_id, v_user_id),
      (v_church_id, 'baptism', 'Daniel Garcia', 'Witness: Juanito Dela Cruz', v_today - 75, 'BAP-2026-003', 'Ptr. Kyle Carandang', 'Main Sanctuary Baptistery', 'Completed Discipleship 101 class prior to baptism', v_user_id, v_user_id),
      (v_church_id, 'wedding', 'Mark Anthony Bautista & Clarissa Fernandez', 'Principal Sponsors: Mr. & Mrs. Dela Cruz', v_today - 110, 'WED-2026-001', 'Ptr. Kyle Carandang', 'Grace Community Main Sanctuary', 'Church covenant ceremony (Registry Book Vol. 3, p. 18)', v_user_id, v_user_id),
      (v_church_id, 'wedding', 'Paolo Lim & Teresa Aquino', 'Witnesses: Gabriel Mendoza, Rebekah Reyes', v_today - 45, 'WED-2026-002', 'Ptr. Kyle Carandang', 'Grace Community Main Sanctuary', 'Pre-marital counseling completed', v_user_id, v_user_id),
      (v_church_id, 'funeral', 'Ernesto Diaz', 'Next of Kin: Rosa Diaz (Spouse)', v_today - 280, 'FUN-2026-001', 'Ptr. Kyle Carandang', 'Loyola Memorial Chapel, QC', 'Memorial & celebration of life service', v_user_id, v_user_id);
  END IF;

  -- Financial Transactions (20 realistic PHP entries across current month, previous month, and earlier this year)
  IF NOT EXISTS (SELECT 1 FROM public.financial_transactions WHERE church_id = v_church_id) THEN
    INSERT INTO public.financial_transactions (
      church_id, transaction_type, category, amount, transaction_date,
      description, reference_number, department_name, created_by, updated_by
    ) VALUES
      -- Current Month Income
      (v_church_id, 'income', 'Tithes', 28500.00, date_trunc('month', v_today)::date + 1, 'First Sunday Tithes', 'ENV-2026-101', 'General Fund', v_user_id, v_user_id),
      (v_church_id, 'income', 'General Offerings', 14250.00, date_trunc('month', v_today)::date + 1, 'First Sunday Morning Worship Offering', 'OFF-2026-101', 'General Fund', v_user_id, v_user_id),
      (v_church_id, 'income', 'Missions & Outreach', 8500.00, date_trunc('month', v_today)::date + 4, 'Monthly Missions Pledge & Love Gift', 'MIS-2026-014', 'Missions', v_user_id, v_user_id),
      (v_church_id, 'income', 'Tithes', 31200.00, LEAST(v_today, (date_trunc('month', v_today)::date + 8)), 'Second Sunday Tithes', 'ENV-2026-102', 'General Fund', v_user_id, v_user_id),
      (v_church_id, 'income', 'General Offerings', 15800.00, LEAST(v_today, (date_trunc('month', v_today)::date + 8)), 'Second Sunday Worship Offering', 'OFF-2026-102', 'General Fund', v_user_id, v_user_id),
      (v_church_id, 'income', 'Special Offerings', 12000.00, LEAST(v_today, (date_trunc('month', v_today)::date + 10)), 'Youth Camp Scholarship Support', 'SPC-2026-009', 'Youth Ministry', v_user_id, v_user_id),
      (v_church_id, 'income', 'Donations', 10000.00, LEAST(v_today, (date_trunc('month', v_today)::date + 12)), 'Anonymous Audio Equipment Donation', 'DON-2026-004', 'Technical & Media', v_user_id, v_user_id),

      -- Current Month Expenses
      (v_church_id, 'expense', 'Pastoral & Staff Support', 32000.00, date_trunc('month', v_today)::date + 2, 'Pastoral & Administrative Honorarium', 'VCH-2026-201', 'General Fund', v_user_id, v_user_id),
      (v_church_id, 'expense', 'Utilities & Internet', 9850.50, date_trunc('month', v_today)::date + 5, 'Meralco Sanctuary Electricity Bill', 'OR-MER-8821', 'Facility', v_user_id, v_user_id),
      (v_church_id, 'expense', 'Utilities & Internet', 2499.00, date_trunc('month', v_today)::date + 6, 'Manila Water & Fiber Internet', 'OR-UTL-410', 'Facility', v_user_id, v_user_id),
      (v_church_id, 'expense', 'Ministry & Worship', 4600.00, LEAST(v_today, (date_trunc('month', v_today)::date + 9)), 'Sunday School Materials & Communion Supplies', 'OR-MIN-112', 'Christian Education', v_user_id, v_user_id),
      (v_church_id, 'expense', 'Benevolence & Outreach', 6500.00, LEAST(v_today, (date_trunc('month', v_today)::date + 11)), 'Barangay Feeding & Rice Assistance', 'OR-OUT-078', 'Missions', v_user_id, v_user_id),
      (v_church_id, 'expense', 'Office & Supplies', 1850.00, LEAST(v_today, (date_trunc('month', v_today)::date + 13)), 'Printer ink, offering envelopes & paper', 'OR-OFC-051', 'Administration', v_user_id, v_user_id),

      -- Previous Month Income & Expenses
      (v_church_id, 'income', 'Tithes', 54000.00, v_prev_month_date + 6, 'Previous Month Combined Sunday Tithes', 'ENV-2026-089', 'General Fund', v_user_id, v_user_id),
      (v_church_id, 'income', 'General Offerings', 27400.00, v_prev_month_date + 13, 'Previous Month Worship Offerings', 'OFF-2026-089', 'General Fund', v_user_id, v_user_id),
      (v_church_id, 'income', 'Building Fund', 18000.00, v_prev_month_date + 20, 'Sanctuary Roof Repair Fund', 'BLD-2026-021', 'Building Fund', v_user_id, v_user_id),
      (v_church_id, 'expense', 'Pastoral & Staff Support', 32000.00, v_prev_month_date + 14, 'Previous Month Pastoral Support', 'VCH-2026-175', 'General Fund', v_user_id, v_user_id),
      (v_church_id, 'expense', 'Facility & Maintenance', 14500.00, v_prev_month_date + 18, 'Aircon cleaning & sanctuary sound repair', 'OR-FAC-033', 'Facility', v_user_id, v_user_id),
      (v_church_id, 'expense', 'Utilities & Internet', 11200.00, v_prev_month_date + 21, 'Previous Month Electricity, Water & Internet', 'OR-UTL-388', 'Facility', v_user_id, v_user_id),
      (v_church_id, 'expense', 'Events & Gatherings', 5800.00, v_prev_month_date + 24, 'Fellowship Lunch & Leaders Meeting', 'OR-EVT-019', 'Hospitality', v_user_id, v_user_id);
  END IF;

  -- Budgets for current year
  IF NOT EXISTS (SELECT 1 FROM public.budgets WHERE church_id = v_church_id AND period_year = v_curr_year) THEN
    INSERT INTO public.budgets (
      church_id, category, period_year, period_month, allocated_amount, notes, created_by, updated_by
    ) VALUES
      (v_church_id, 'Pastoral & Staff Support', v_curr_year, v_curr_month, 35000.00, 'Monthly pastoral and staff honorarium', v_user_id, v_user_id),
      (v_church_id, 'Utilities & Internet', v_curr_year, v_curr_month, 14000.00, 'Electricity, water, and church fiber internet', v_user_id, v_user_id),
      (v_church_id, 'Ministry & Worship', v_curr_year, v_curr_month, 8000.00, 'Kids church, worship, and discipleship materials', v_user_id, v_user_id),
      (v_church_id, 'Benevolence & Outreach', v_curr_year, v_curr_month, 10000.00, 'Community feeding and benevolence aid', v_user_id, v_user_id),
      (v_church_id, 'Facility & Maintenance', v_curr_year, NULL, 120000.00, 'Annual sanctuary upkeep and equipment repair', v_user_id, v_user_id),
      (v_church_id, 'Office & Supplies', v_curr_year, NULL, 30000.00, 'Annual printing, stationery, and admin needs', v_user_id, v_user_id);
  END IF;

  -- Events (7 upcoming + 3 past)
  IF NOT EXISTS (SELECT 1 FROM public.events WHERE church_id = v_church_id) THEN
    INSERT INTO public.events (
      church_id, title, category, event_date, start_time, end_time,
      venue, description, coordinator_name, ministry_department, status, created_by, updated_by
    ) VALUES
      (v_church_id, 'Sunday Morning Worship Service', 'worship_service', v_today + 2, '09:30', '11:30', 'Main Sanctuary', 'Weekly congregation worship service with Kids Church.', 'Ptr. Kyle Carandang', 'Worship & Pastoral', 'scheduled', v_user_id, v_user_id)
      RETURNING id INTO v_ev_sunday;

    INSERT INTO public.events (
      church_id, title, category, event_date, start_time, end_time,
      venue, description, coordinator_name, ministry_department, status, created_by, updated_by
    ) VALUES
      (v_church_id, 'Midweek Prayer & Worship Night', 'prayer_meeting', v_today + 4, '19:00', '20:30', 'Main Sanctuary', 'Corporate church prayer and devotional reflection.', 'Lorna Villanueva', 'Intercessory Team', 'scheduled', v_user_id, v_user_id)
      RETURNING id INTO v_ev_prayer;

    INSERT INTO public.events (
      church_id, title, category, event_date, start_time, end_time,
      venue, description, coordinator_name, ministry_department, status, created_by, updated_by
    ) VALUES
      (v_church_id, 'Youth Fellowship & Bible Study', 'bible_study', v_today + 6, '17:00', '19:00', 'Fellowship Hall (2F)', 'Youth interactive Bible study and praise night.', 'Gabriel Mendoza', 'Youth Ministry', 'scheduled', v_user_id, v_user_id)
      RETURNING id INTO v_ev_youth;

    INSERT INTO public.events (
      church_id, title, category, event_date, start_time, end_time,
      venue, description, coordinator_name, ministry_department, status, created_by, updated_by
    ) VALUES
      (v_church_id, 'Water Baptism & New Members Welcome', 'baptism', v_today + 16, '11:30', '12:45', 'Main Sanctuary Baptistery', 'Water baptism immediately following Sunday service.', 'Ptr. Kyle Carandang', 'Discipleship', 'scheduled', v_user_id, v_user_id)
      RETURNING id INTO v_ev_baptism;

    INSERT INTO public.events (
      church_id, title, category, event_date, start_time, end_time,
      venue, description, coordinator_name, ministry_department, status, created_by, updated_by
    ) VALUES
      (v_church_id, 'Women''s Morning Bible Study', 'bible_study', v_today + 9, '09:00', '11:00', 'Room 201', 'Book of Philippians study and fellowship.', 'Lorna Villanueva', 'Women''s Fellowship', 'scheduled', v_user_id, v_user_id),
      (v_church_id, 'Barangay Community Feeding Outreach', 'ministry_activity', v_today + 12, '07:30', '11:00', 'Brgy. Loyola Covered Court', 'Hot meals and children''s storytelling outreach.', 'Eduardo Ramos', 'Missions & Outreach', 'scheduled', v_user_id, v_user_id),
      (v_church_id, 'Church Leaders & Volunteers Planning', 'church_gathering', v_today + 20, '14:00', '16:30', 'Fellowship Hall', 'Quarterly ministry calendar review.', 'Ptr. Kyle Carandang', 'Leadership', 'scheduled', v_user_id, v_user_id),
      (v_church_id, 'Last Sunday Worship Service', 'worship_service', v_today - 5, '09:30', '11:30', 'Main Sanctuary', 'Sermon series: Living as Faithful Stewards.', 'Ptr. Kyle Carandang', 'Worship & Pastoral', 'completed', v_user_id, v_user_id),
      (v_church_id, 'Midweek Prayer Meeting', 'prayer_meeting', v_today - 9, '19:00', '20:30', 'Main Sanctuary', 'Prayers for families and local missions.', 'Lorna Villanueva', 'Intercessory Team', 'completed', v_user_id, v_user_id),
      (v_church_id, 'Men''s Breakfast Fellowship', 'church_gathering', v_today - 16, '07:30', '09:30', 'Fellowship Hall', 'Monthly men''s fellowship and testimony sharing.', 'Juanito Dela Cruz', 'Men''s Ministry', 'completed', v_user_id, v_user_id);

    -- Volunteer Assignments (8 records linked to events)
    INSERT INTO public.volunteer_assignments (
      church_id, event_id, volunteer_name, role_task, ministry_team,
      assignment_date, status, notes, created_by, updated_by
    ) VALUES
      (v_church_id, v_ev_sunday, 'Maria Clara Santos', 'Worship Leader & Vocals', 'Worship Team', v_today + 2, 'confirmed', 'Rehearsal Saturday 4:00 PM', v_user_id, v_user_id),
      (v_church_id, v_ev_sunday, 'Hannah Grace Navarro', 'Keyboardist', 'Worship Team', v_today + 2, 'confirmed', NULL, v_user_id, v_user_id),
      (v_church_id, v_ev_sunday, 'Mark Anthony Bautista', 'Audio & Projection Operator', 'Technical & Media', v_today + 2, 'confirmed', 'Prepare slides by Saturday night', v_user_id, v_user_id),
      (v_church_id, v_ev_sunday, 'Juanito Dela Cruz', 'Head Usher', 'Ushering & Welcome', v_today + 2, 'assigned', 'Coordinate offering collection', v_user_id, v_user_id),
      (v_church_id, v_ev_sunday, 'Rebekah Reyes', 'Kids Church Lead Teacher', 'Children''s Ministry', v_today + 2, 'confirmed', 'Lesson: Good Samaritan', v_user_id, v_user_id),
      (v_church_id, v_ev_prayer, 'Clarissa Fernandez', 'Intercession Co-Leader', 'Intercessory Team', v_today + 4, 'confirmed', NULL, v_user_id, v_user_id),
      (v_church_id, v_ev_youth, 'Daniel Garcia', 'Acoustic Guitar & Games Host', 'Youth Ministry', v_today + 6, 'assigned', NULL, v_user_id, v_user_id),
      (v_church_id, v_ev_baptism, 'Teresa Aquino', 'Baptism Robes & Towels Coordinator', 'Hospitality', v_today + 16, 'assigned', 'Prepare 6 baptism kits', v_user_id, v_user_id);
  END IF;

  -- Announcements (3 active)
  IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE church_id = v_church_id) THEN
    INSERT INTO public.announcements (
      church_id, title, body, publish_date, expires_on, is_pinned, is_active, created_by, updated_by
    ) VALUES
      (v_church_id, 'Upcoming Water Baptism & Membership Class', 'Those who wish to be baptized this month may coordinate with the church office after Sunday service for the 2-session New Believers orientation.', v_today - 2, v_today + 21, true, true, v_user_id, v_user_id),
      (v_church_id, 'Worship & Technical Team Saturday Rehearsal', 'Worship leaders, musicians, and audio/projection volunteers will meet Saturday at 4:00 PM at the Main Sanctuary.', v_today - 1, v_today + 7, false, true, v_user_id, v_user_id),
      (v_church_id, 'Barangay Feeding Outreach Volunteers Needed', 'We are looking for 10 volunteers to help pack and serve meals at the Brgy. Loyola Covered Court outreach.', v_today, v_today + 14, false, true, v_user_id, v_user_id);
  END IF;

  -- Support Requests (3 sample requests in different statuses)
  IF NOT EXISTS (SELECT 1 FROM public.support_requests WHERE church_id = v_church_id) THEN
    INSERT INTO public.support_requests (
      church_id, submitted_by, submitted_by_name, affected_section,
      problem_category, issue_type, description, status, resolution_notes, reviewed_by
    ) VALUES
      (v_church_id, v_user_id, 'Ptr. Kyle Carandang', 'operations', 'Reports / Printing', 'Monthly schedule printout check', 'Testing landscape print layout for the Sunday volunteer roster.', 'resolved', 'Print layout verified and working cleanly on A4 paper.', v_user_id),
      (v_church_id, v_user_id, 'Ptr. Kyle Carandang', 'administrative', 'Permission / Role Access', 'Add new Youth Ministry coordinator', 'Need to grant Operations access to Gabriel Mendoza once he signs in.', 'in_progress', 'Invitation created in User Management.', v_user_id),
      (v_church_id, v_user_id, 'Ptr. Kyle Carandang', 'general_login', 'Login / Account Access', 'Install ChurchDesk on Android phone', 'Verify PWA Add to Home Screen instructions for church secretary.', 'submitted', NULL, NULL);
  END IF;

  -- Pending Invitations (2 sample pending staff invitations)
  IF NOT EXISTS (SELECT 1 FROM public.church_invitations WHERE church_id = v_church_id) THEN
    INSERT INTO public.church_invitations (
      church_id, email, role,
      can_access_admin, can_manage_admin,
      can_access_finance, can_manage_finance,
      can_access_operations, can_manage_operations,
      can_manage_users, can_view_reports,
      status, invited_by
    ) VALUES
      (v_church_id, 'secretary.demo@gracefellowshipqc.ph', 'secretary', true, true, false, false, true, false, false, true, 'pending', v_user_id),
      (v_church_id, 'treasurer.demo@gracefellowshipqc.ph', 'treasurer', false, false, true, true, false, false, false, true, 'pending', v_user_id);
  END IF;

  RAISE NOTICE 'Presentation demo dataset ready for % (church_id: %)', v_email, v_church_id;
END;
$$;
