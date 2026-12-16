-- ==============================================================================
-- VACANTCLASS DATABASE SCHEMA & ROW LEVEL SECURITY (RLS)
-- Phase 2 Backend Migration
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES TABLE
-- References auth.users, stores university user details and roles (admin, cr, teacher)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'cr', 'teacher')),
  department TEXT,
  section TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. BUILDINGS TABLE
CREATE TABLE IF NOT EXISTS public.buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. CLASSROOMS TABLE
CREATE TABLE IF NOT EXISTS public.classrooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_number TEXT NOT NULL UNIQUE,
  building_id UUID NOT NULL REFERENCES public.buildings(id) ON DELETE RESTRICT,
  floor TEXT NOT NULL,
  wing TEXT,
  bay_number TEXT,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  room_type TEXT NOT NULL,
  facilities TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. CR_ASSIGNMENTS TABLE
-- Maps Class Representatives (CRs) to their authorized classrooms
CREATE TABLE IF NOT EXISTS public.cr_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cr_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_cr_classroom_assignment UNIQUE (cr_user_id, classroom_id)
);

-- 5. STATUS_UPDATES TABLE
-- Audit log of room confirmations submitted by authorized CRs
CREATE TABLE IF NOT EXISTS public.status_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  updated_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('VACANT', 'OCCUPIED')),
  note TEXT,
  expected_end_time TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create index for fast retrieval of latest status per classroom
CREATE INDEX IF NOT EXISTS idx_status_updates_classroom_time 
  ON public.status_updates(classroom_id, created_at DESC);

-- 6. RESERVATIONS TABLE
-- Faculty ad-hoc lecture reservations
CREATE TABLE IF NOT EXISTS public.reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  booked_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  purpose TEXT NOT NULL,
  subject TEXT NOT NULL,
  expected_students INTEGER NOT NULL CHECK (expected_students > 0),
  status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'CANCELLED', 'COMPLETED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT check_reservation_time_order CHECK (end_time > start_time)
);

-- Index for searching reservations by room and date
CREATE INDEX IF NOT EXISTS idx_reservations_room_date 
  ON public.reservations(classroom_id, booking_date) 
  WHERE status != 'CANCELLED';

-- ==============================================================================
-- DATABASE INTEGRITY & OVERLAP ENFORCEMENT TRIGGERS
-- ==============================================================================

-- Trigger to prevent overlapping reservations at the database level
CREATE OR REPLACE FUNCTION public.check_reservation_overlap()
RETURNS TRIGGER AS $$
DECLARE
  v_capacity INTEGER;
BEGIN
  -- 1. Check capacity bounds
  SELECT capacity INTO v_capacity 
  FROM public.classrooms 
  WHERE id = NEW.classroom_id;

  IF NEW.expected_students > v_capacity THEN
    RAISE EXCEPTION 'Capacity exceeded: Requested % students, but classroom capacity is %.', 
      NEW.expected_students, v_capacity;
  END IF;

  -- 2. If status is CANCELLED, no overlap check needed
  IF NEW.status = 'CANCELLED' THEN
    RETURN NEW;
  END IF;

  -- 3. Check for overlapping active reservations for same room and date
  IF EXISTS (
    SELECT 1 FROM public.reservations
    WHERE classroom_id = NEW.classroom_id
      AND booking_date = NEW.booking_date
      AND status != 'CANCELLED'
      AND (NEW.id IS NULL OR id != NEW.id)
      AND (NEW.start_time < end_time AND NEW.end_time > start_time)
  ) THEN
    RAISE EXCEPTION 'Schedule conflict: Classroom already has an active overlapping reservation for the requested time slot on %.', 
      NEW.booking_date;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_reservation_overlap ON public.reservations;
CREATE TRIGGER trg_prevent_reservation_overlap
  BEFORE INSERT OR UPDATE ON public.reservations
  FOR EACH ROW
  EXECUTE FUNCTION public.check_reservation_overlap();


-- ==============================================================================
-- HELPER FUNCTIONS FOR ROW LEVEL SECURITY (RLS)
-- ==============================================================================

-- Get current authenticated user's role
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Check if current user is an admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Check if current user is an authorized CR for the specified classroom
CREATE OR REPLACE FUNCTION public.is_cr_for_classroom(p_classroom_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.cr_assignments
    WHERE cr_user_id = auth.uid() AND classroom_id = p_classroom_id
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;


-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cr_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- 1. PROFILES POLICIES
-- ------------------------------------------------------------------------------
-- Any authenticated user can read public profile names (needed for CR names on cards & dashboards)
CREATE POLICY "profiles_select_authenticated" ON public.profiles
  FOR SELECT TO authenticated
  USING (true);

-- Users can update only their own profile details (excluding role)
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id AND 
    role = (SELECT role FROM public.profiles WHERE id = auth.uid())
  );

-- Admins can update any profile including roles
CREATE POLICY "profiles_admin_all" ON public.profiles
  FOR ALL TO authenticated
  USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 2. BUILDINGS POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "buildings_select_all" ON public.buildings
  FOR SELECT TO authenticated, anon
  USING (true);

CREATE POLICY "buildings_admin_manage" ON public.buildings
  FOR ALL TO authenticated
  USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 3. CLASSROOMS POLICIES
-- ------------------------------------------------------------------------------
-- All users (including teachers and CRs) can view active classrooms
CREATE POLICY "classrooms_select_active" ON public.classrooms
  FOR SELECT TO authenticated, anon
  USING (is_active = true OR public.is_admin());

-- Only admins can insert, update, or delete classrooms
CREATE POLICY "classrooms_admin_manage" ON public.classrooms
  FOR ALL TO authenticated
  USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 4. CR_ASSIGNMENTS POLICIES
-- ------------------------------------------------------------------------------
-- CRs can read their own assignments; admins can read all
CREATE POLICY "cr_assignments_select" ON public.cr_assignments
  FOR SELECT TO authenticated
  USING (cr_user_id = auth.uid() OR public.is_admin());

-- Only admins can manage CR assignments
CREATE POLICY "cr_assignments_admin_manage" ON public.cr_assignments
  FOR ALL TO authenticated
  USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 5. STATUS_UPDATES POLICIES
-- ------------------------------------------------------------------------------
-- Authenticated users (teachers, admins, CRs) can read status history
CREATE POLICY "status_updates_select" ON public.status_updates
  FOR SELECT TO authenticated
  USING (true);

-- CRs can insert status updates ONLY for classrooms assigned to their user ID!
-- Admins can also submit status updates.
CREATE POLICY "status_updates_insert_authorized_cr" ON public.status_updates
  FOR INSERT TO authenticated
  WITH CHECK (
    (public.is_cr_for_classroom(classroom_id) AND updated_by = auth.uid()) 
    OR public.is_admin()
  );

-- Status updates are an immutable audit trail; disallow updates and deletions by non-admins
CREATE POLICY "status_updates_admin_manage" ON public.status_updates
  FOR UPDATE TO authenticated
  USING (public.is_admin());

CREATE POLICY "status_updates_admin_delete" ON public.status_updates
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 6. RESERVATIONS POLICIES
-- ------------------------------------------------------------------------------
-- All authenticated users can view reservations (to verify schedule and availability)
CREATE POLICY "reservations_select" ON public.reservations
  FOR SELECT TO authenticated
  USING (true);

-- Teachers and Admins can create reservations for themselves
CREATE POLICY "reservations_insert_teacher" ON public.reservations
  FOR INSERT TO authenticated
  WITH CHECK (
    booked_by = auth.uid() AND 
    (public.current_user_role() IN ('teacher', 'admin'))
  );

-- Users can update (cancel) only their own reservations; admins can manage all
CREATE POLICY "reservations_update_own" ON public.reservations
  FOR UPDATE TO authenticated
  USING (booked_by = auth.uid() OR public.is_admin())
  WITH CHECK (booked_by = auth.uid() OR public.is_admin());

CREATE POLICY "reservations_delete_own" ON public.reservations
  FOR DELETE TO authenticated
  USING (booked_by = auth.uid() OR public.is_admin());

-- ==============================================================================
-- AUTOMATIC PROFILE CREATION TRIGGER ON AUTH.USERS INSERT
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, department, section)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'teacher'),
    NEW.raw_user_meta_data->>'department',
    NEW.raw_user_meta_data->>'section'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Enable Realtime publication for relevant tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.status_updates;
ALTER PUBLICATION supabase_realtime ADD TABLE public.reservations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.classrooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.cr_assignments;
