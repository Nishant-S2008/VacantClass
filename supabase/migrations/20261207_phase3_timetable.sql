-- ==============================================================================
-- VACANTCLASS PHASE 3 DATABASE MIGRATION
-- Timetable Integration, Exceptions, 60-Minute Expiry & Smart Availability Guards
-- Preserves all Phase 1 & Phase 2 tables, triggers, and RLS policies.
-- ==============================================================================

-- 1. CENTRALIZED BACKEND EXPIRY HELPER (60 MINUTES = 1 HOUR)
CREATE OR REPLACE FUNCTION public.status_expiry_minutes()
RETURNS INTEGER AS $$
  SELECT 60;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION public.is_status_expired(
  p_created_at TIMESTAMPTZ,
  p_expiry_minutes INTEGER DEFAULT public.status_expiry_minutes()
)
RETURNS BOOLEAN AS $$
  SELECT CASE
    WHEN p_created_at IS NULL THEN true
    ELSE (EXTRACT(EPOCH FROM (now() - p_created_at)) / 60.0) > p_expiry_minutes
  END;
$$ LANGUAGE sql STABLE;

-- 2. TIMETABLE_ENTRIES TABLE
-- Official recurring weekly timetable slots per classroom
CREATE TABLE IF NOT EXISTS public.timetable_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  building_id UUID NOT NULL REFERENCES public.buildings(id) ON DELETE RESTRICT,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday .. 6=Saturday
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  subject_name TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  department TEXT,
  division TEXT,
  faculty_name TEXT NOT NULL,
  academic_year TEXT,
  semester TEXT,
  effective_from DATE,
  effective_until DATE,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT check_timetable_time_order CHECK (end_time > start_time),
  CONSTRAINT check_timetable_effective_dates CHECK (
    effective_until IS NULL OR effective_from IS NULL OR effective_until >= effective_from
  )
);

CREATE INDEX IF NOT EXISTS idx_timetable_classroom_day
  ON public.timetable_entries(classroom_id, day_of_week, start_time, end_time);

CREATE INDEX IF NOT EXISTS idx_timetable_building
  ON public.timetable_entries(building_id);

CREATE INDEX IF NOT EXISTS idx_timetable_dept_div
  ON public.timetable_entries(department, division);

-- 3. TIMETABLE_EXCEPTIONS TABLE
-- Date-specific exceptions: cancelled, rescheduled, extra lectures, room changes, holidays, special events
CREATE TABLE IF NOT EXISTS public.timetable_exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timetable_entry_id UUID REFERENCES public.timetable_entries(id) ON DELETE CASCADE,
  classroom_id UUID REFERENCES public.classrooms(id) ON DELETE CASCADE,
  building_id UUID REFERENCES public.buildings(id) ON DELETE RESTRICT,
  exception_date DATE NOT NULL,
  exception_type TEXT NOT NULL CHECK (
    exception_type IN (
      'CANCELLED',
      'RESCHEDULED',
      'EXTRA_LECTURE',
      'ROOM_CHANGE',
      'HOLIDAY',
      'SPECIAL_EVENT'
    )
  ),
  start_time TIME,
  end_time TIME,
  replacement_classroom_id UUID REFERENCES public.classrooms(id) ON DELETE SET NULL,
  subject_name TEXT,
  subject_code TEXT,
  faculty_name TEXT,
  department TEXT,
  division TEXT,
  reason TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT check_exception_time_order CHECK (
    start_time IS NULL OR end_time IS NULL OR end_time > start_time
  )
);

CREATE INDEX IF NOT EXISTS idx_timetable_exceptions_date
  ON public.timetable_exceptions(exception_date, classroom_id);

CREATE INDEX IF NOT EXISTS idx_timetable_exceptions_entry
  ON public.timetable_exceptions(timetable_entry_id, exception_date);

-- ==============================================================================
-- TIMETABLE INTEGRITY & OVERLAP PREVENTION TRIGGERS
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.validate_timetable_entry()
RETURNS TRIGGER AS $$
DECLARE
  v_room_building_id UUID;
BEGIN
  -- Auto-populate or verify building_id from classrooms
  SELECT building_id INTO v_room_building_id
  FROM public.classrooms
  WHERE id = NEW.classroom_id;

  IF v_room_building_id IS NULL THEN
    RAISE EXCEPTION 'Invalid classroom_id: Classroom does not exist.';
  END IF;

  IF NEW.building_id IS NULL THEN
    NEW.building_id := v_room_building_id;
  ELSIF NEW.building_id != v_room_building_id THEN
    RAISE EXCEPTION 'Building mismatch: classroom belongs to building %, not %.',
      v_room_building_id, NEW.building_id;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
  END IF;

  -- Prevent overlapping timetable entries for the same classroom, day_of_week, and overlapping effective window
  IF EXISTS (
    SELECT 1 FROM public.timetable_entries t
    WHERE t.classroom_id = NEW.classroom_id
      AND t.day_of_week = NEW.day_of_week
      AND (NEW.id IS NULL OR t.id != NEW.id)
      AND (NEW.start_time < t.end_time AND NEW.end_time > t.start_time)
      AND (
        NEW.effective_from IS NULL
        OR t.effective_until IS NULL
        OR NEW.effective_from <= t.effective_until
      )
      AND (
        NEW.effective_until IS NULL
        OR t.effective_from IS NULL
        OR NEW.effective_until >= t.effective_from
      )
  ) THEN
    RAISE EXCEPTION 'Timetable overlap: Classroom already has a scheduled lecture overlapping % - % on day %.',
      NEW.start_time, NEW.end_time, NEW.day_of_week;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_timetable_entry ON public.timetable_entries;
CREATE TRIGGER trg_validate_timetable_entry
  BEFORE INSERT OR UPDATE ON public.timetable_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_timetable_entry();

CREATE OR REPLACE FUNCTION public.touch_timetable_exception_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_touch_timetable_exception ON public.timetable_exceptions;
CREATE TRIGGER trg_touch_timetable_exception
  BEFORE UPDATE ON public.timetable_exceptions
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_timetable_exception_updated_at();

-- ==============================================================================
-- ENHANCED RESERVATION OVERLAP & TIMETABLE CONFLICT ENFORCEMENT
-- Preserves capacity & reservation overlap checks and adds official timetable
-- + exception conflict checks without altering timetable records.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.check_reservation_overlap()
RETURNS TRIGGER AS $$
DECLARE
  v_capacity INTEGER;
  v_dow SMALLINT;
  v_has_campus_holiday BOOLEAN;
BEGIN
  -- 1. Check capacity bounds
  SELECT capacity INTO v_capacity
  FROM public.classrooms
  WHERE id = NEW.classroom_id;

  IF v_capacity IS NULL THEN
    RAISE EXCEPTION 'Classroom not found.';
  END IF;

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

  -- 4. Check for campus/classroom holiday cancellation
  SELECT EXISTS (
    SELECT 1 FROM public.timetable_exceptions ex
    WHERE ex.exception_date = NEW.booking_date
      AND ex.exception_type = 'HOLIDAY'
      AND (ex.classroom_id IS NULL OR ex.classroom_id = NEW.classroom_id)
      AND (ex.start_time IS NULL OR (NEW.start_time < ex.end_time AND NEW.end_time > ex.start_time))
  ) INTO v_has_campus_holiday;

  -- 5. Check official timetable entries (unless cancelled/moved/holiday on that date)
  v_dow := EXTRACT(DOW FROM NEW.booking_date)::SMALLINT;

  IF NOT v_has_campus_holiday AND EXISTS (
    SELECT 1 FROM public.timetable_entries t
    WHERE t.classroom_id = NEW.classroom_id
      AND t.day_of_week = v_dow
      AND (t.effective_from IS NULL OR NEW.booking_date >= t.effective_from)
      AND (t.effective_until IS NULL OR NEW.booking_date <= t.effective_until)
      AND (NEW.start_time < t.end_time AND NEW.end_time > t.start_time)
      AND NOT EXISTS (
        SELECT 1 FROM public.timetable_exceptions ex
        WHERE ex.exception_date = NEW.booking_date
          AND (
            ex.timetable_entry_id = t.id
            OR (
              ex.classroom_id = NEW.classroom_id
              AND ex.exception_type IN ('CANCELLED', 'ROOM_CHANGE', 'HOLIDAY')
              AND (ex.start_time IS NULL OR (ex.start_time < t.end_time AND ex.end_time > t.start_time))
            )
          )
          AND ex.exception_type IN ('CANCELLED', 'ROOM_CHANGE', 'HOLIDAY')
      )
  ) THEN
    RAISE EXCEPTION 'Timetable conflict: Classroom has an official scheduled lecture overlapping % - % on %.',
      NEW.start_time, NEW.end_time, NEW.booking_date;
  END IF;

  -- 6. Check blocking timetable exceptions (EXTRA_LECTURE, RESCHEDULED, SPECIAL_EVENT, or incoming ROOM_CHANGE)
  IF EXISTS (
    SELECT 1 FROM public.timetable_exceptions ex
    WHERE ex.exception_date = NEW.booking_date
      AND (
        (ex.classroom_id = NEW.classroom_id AND ex.exception_type IN ('EXTRA_LECTURE', 'RESCHEDULED', 'SPECIAL_EVENT'))
        OR (ex.replacement_classroom_id = NEW.classroom_id AND ex.exception_type = 'ROOM_CHANGE')
        OR (ex.classroom_id IS NULL AND ex.exception_type = 'SPECIAL_EVENT')
      )
      AND (ex.start_time IS NULL OR (NEW.start_time < ex.end_time AND NEW.end_time > ex.start_time))
  ) THEN
    RAISE EXCEPTION 'Timetable exception conflict: Classroom is blocked by a scheduled event/extra lecture on %.',
      NEW.booking_date;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) FOR TIMETABLE TABLES
-- ==============================================================================

ALTER TABLE public.timetable_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_exceptions ENABLE ROW LEVEL SECURITY;

-- All authenticated users (Teachers, CRs, Admins) can view timetable entries & exceptions
DROP POLICY IF EXISTS "timetable_entries_select_authenticated" ON public.timetable_entries;
CREATE POLICY "timetable_entries_select_authenticated" ON public.timetable_entries
  FOR SELECT TO authenticated
  USING (true);

-- Strictly Admins can insert, update, or delete official timetable entries
DROP POLICY IF EXISTS "timetable_entries_admin_insert" ON public.timetable_entries;
CREATE POLICY "timetable_entries_admin_insert" ON public.timetable_entries
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "timetable_entries_admin_update" ON public.timetable_entries;
CREATE POLICY "timetable_entries_admin_update" ON public.timetable_entries
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "timetable_entries_admin_delete" ON public.timetable_entries;
CREATE POLICY "timetable_entries_admin_delete" ON public.timetable_entries
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- Timetable Exceptions policies
DROP POLICY IF EXISTS "timetable_exceptions_select_authenticated" ON public.timetable_exceptions;
CREATE POLICY "timetable_exceptions_select_authenticated" ON public.timetable_exceptions
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "timetable_exceptions_admin_insert" ON public.timetable_exceptions;
CREATE POLICY "timetable_exceptions_admin_insert" ON public.timetable_exceptions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "timetable_exceptions_admin_update" ON public.timetable_exceptions;
CREATE POLICY "timetable_exceptions_admin_update" ON public.timetable_exceptions
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "timetable_exceptions_admin_delete" ON public.timetable_exceptions;
CREATE POLICY "timetable_exceptions_admin_delete" ON public.timetable_exceptions
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- Live Classroom Status View using centralized 60-minute expiry
CREATE OR REPLACE VIEW public.classroom_live_status AS
SELECT DISTINCT ON (c.id)
  c.id AS classroom_id,
  c.room_number,
  c.building_id,
  c.capacity,
  su.status AS raw_status,
  su.created_at AS last_updated_at,
  CASE
    WHEN su.created_at IS NULL THEN 'UNVERIFIED'
    WHEN public.is_status_expired(su.created_at, public.status_expiry_minutes()) THEN 'UNVERIFIED'
    ELSE su.status
  END AS effective_status
FROM public.classrooms c
LEFT JOIN public.status_updates su
  ON su.classroom_id = c.id
WHERE c.is_active = true
ORDER BY c.id, su.created_at DESC NULLS LAST;

-- Enable Realtime publication for timetable tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.timetable_entries;
ALTER PUBLICATION supabase_realtime ADD TABLE public.timetable_exceptions;
