-- ==============================================================================
-- VACANTCLASS E&TC FIRST YEAR PILOT TIMETABLE MIGRATION
-- Scope: PCCOE, Dept. of AS&H, Semester I, Academic Year 2026-27 (Divisions D, E, F)
-- Effective Date: 2026-09-28
-- Source Document: ETC_Timetable_Div_D_E_F.pdf
-- Preserves all Phase 1, Phase 2 & Phase 3 tables, data, triggers, and RLS.
-- ==============================================================================

-- 1. UPDATE CLASSROOMS TABLE TO SUPPORT PENDING-VERIFICATION MASTER RECORDS
-- Do not infer building, floor, capacity, or facilities from room codes.
ALTER TABLE public.classrooms
  ALTER COLUMN building_id DROP NOT NULL,
  ALTER COLUMN floor DROP NOT NULL,
  ALTER COLUMN capacity DROP NOT NULL,
  ALTER COLUMN room_type DROP NOT NULL;

ALTER TABLE public.classrooms
  DROP CONSTRAINT IF EXISTS classrooms_capacity_check;

ALTER TABLE public.classrooms
  ADD CONSTRAINT classrooms_capacity_check CHECK (capacity IS NULL OR capacity > 0);

ALTER TABLE public.classrooms
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'VERIFIED'
    CHECK (verification_status IN ('VERIFIED', 'PENDING_VERIFICATION')),
  ADD COLUMN IF NOT EXISTS source_document TEXT;

-- 2. UPDATE TIMETABLE_ENTRIES FOR PILOT SCHEMA, PRACTICAL BATCHES & SPECIAL ENTRIES
ALTER TABLE public.timetable_entries
  ALTER COLUMN classroom_id DROP NOT NULL,
  ALTER COLUMN building_id DROP NOT NULL,
  ALTER COLUMN faculty_name DROP NOT NULL;

ALTER TABLE public.timetable_entries
  ADD COLUMN IF NOT EXISTS classroom_code TEXT,
  ADD COLUMN IF NOT EXISTS faculty_initials TEXT,
  ADD COLUMN IF NOT EXISTS batch TEXT,
  ADD COLUMN IF NOT EXISTS entry_type TEXT NOT NULL DEFAULT 'LECTURE'
    CHECK (entry_type IN ('LECTURE', 'PRACTICAL_BATCH', 'LUNCH', 'FREE', 'EMPOWERMENT_HOUR', 'UNASSIGNED_ROOM')),
  ADD COLUMN IF NOT EXISTS parent_session_id TEXT,
  ADD COLUMN IF NOT EXISTS source_document TEXT,
  ADD COLUMN IF NOT EXISTS import_batch_id TEXT,
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'VERIFIED'
    CHECK (verification_status IN ('VERIFIED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED')),
  ADD COLUMN IF NOT EXISTS review_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_timetable_division_day
  ON public.timetable_entries(department, division, day_of_week, start_time);

CREATE INDEX IF NOT EXISTS idx_timetable_parent_session
  ON public.timetable_entries(parent_session_id)
  WHERE parent_session_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_timetable_import_batch
  ON public.timetable_entries(import_batch_id)
  WHERE import_batch_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_timetable_verification_status
  ON public.timetable_entries(verification_status);

-- 3. UPDATE TIMETABLE ENTRY VALIDATION TRIGGER
-- Allows NULL classroom_id for Lunch / Free / Empowerment Hour / # Unassigned rows,
-- allows NULL building_id for Pending-Verification classrooms,
-- and prevents overlapping VERIFIED/APPROVED classroom allocations.
CREATE OR REPLACE FUNCTION public.validate_timetable_entry()
RETURNS TRIGGER AS $$
DECLARE
  v_room_building_id UUID;
  v_room_number TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
  END IF;

  IF NEW.classroom_id IS NOT NULL THEN
    SELECT building_id, room_number INTO v_room_building_id, v_room_number
    FROM public.classrooms
    WHERE id = NEW.classroom_id;

    IF v_room_number IS NULL THEN
      RAISE EXCEPTION 'Invalid classroom_id: Classroom does not exist in classroom master.';
    END IF;

    IF NEW.classroom_code IS NULL THEN
      NEW.classroom_code := v_room_number;
    END IF;

    IF NEW.building_id IS NULL THEN
      NEW.building_id := v_room_building_id;
    ELSIF v_room_building_id IS NOT NULL AND NEW.building_id != v_room_building_id THEN
      RAISE EXCEPTION 'Building mismatch: classroom belongs to building %, not %.',
        v_room_building_id, NEW.building_id;
    END IF;
  END IF;

  -- Prevent overlapping classroom allocations for verified/approved scheduled entries
  IF NEW.classroom_id IS NOT NULL
     AND NEW.entry_type IN ('LECTURE', 'PRACTICAL_BATCH')
     AND NEW.verification_status IN ('VERIFIED', 'APPROVED')
  THEN
    IF EXISTS (
      SELECT 1 FROM public.timetable_entries t
      WHERE t.classroom_id = NEW.classroom_id
        AND t.day_of_week = NEW.day_of_week
        AND t.entry_type IN ('LECTURE', 'PRACTICAL_BATCH')
        AND t.verification_status IN ('VERIFIED', 'APPROVED')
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
      RAISE EXCEPTION 'Timetable overlap: Classroom % already has a scheduled session overlapping % - % on day %.',
        COALESCE(NEW.classroom_code, NEW.classroom_id::TEXT), NEW.start_time, NEW.end_time, NEW.day_of_week;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. UPDATE RESERVATION OVERLAP TRIGGER FOR NULLABLE PENDING-VERIFICATION CAPACITY
CREATE OR REPLACE FUNCTION public.check_reservation_overlap()
RETURNS TRIGGER AS $$
DECLARE
  v_capacity INTEGER;
  v_dow SMALLINT;
  v_has_campus_holiday BOOLEAN;
BEGIN
  SELECT capacity INTO v_capacity
  FROM public.classrooms
  WHERE id = NEW.classroom_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Classroom not found.';
  END IF;

  IF v_capacity IS NOT NULL AND NEW.expected_students > v_capacity THEN
    RAISE EXCEPTION 'Capacity exceeded: Requested % students, but classroom capacity is %.',
      NEW.expected_students, v_capacity;
  END IF;

  IF NEW.status = 'CANCELLED' THEN
    RETURN NEW;
  END IF;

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

  SELECT EXISTS (
    SELECT 1 FROM public.timetable_exceptions ex
    WHERE ex.exception_date = NEW.booking_date
      AND ex.exception_type = 'HOLIDAY'
      AND (ex.classroom_id IS NULL OR ex.classroom_id = NEW.classroom_id)
      AND (ex.start_time IS NULL OR (NEW.start_time < ex.end_time AND NEW.end_time > ex.start_time))
  ) INTO v_has_campus_holiday;

  v_dow := EXTRACT(DOW FROM NEW.booking_date)::SMALLINT;

  IF NOT v_has_campus_holiday AND EXISTS (
    SELECT 1 FROM public.timetable_entries t
    WHERE t.classroom_id = NEW.classroom_id
      AND t.day_of_week = v_dow
      AND t.entry_type IN ('LECTURE', 'PRACTICAL_BATCH')
      AND t.verification_status IN ('VERIFIED', 'APPROVED')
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

-- Preserve classrooms SELECT policy for active pending-verification rooms
-- Existing policy: USING (is_active = true OR public.is_admin()) already permits reading active rooms.

-- 5. CENTRALIZED LAB (120m) VS CLASSROOM (60m) EXPIRY HELPERS & LIVE VIEW
CREATE OR REPLACE FUNCTION public.lab_status_expiry_minutes()
RETURNS INTEGER AS $$
  SELECT 120;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION public.room_expiry_minutes(
  p_room_number TEXT,
  p_room_type TEXT
)
RETURNS INTEGER AS $$
  SELECT CASE
    WHEN COALESCE(p_room_type, '') ILIKE '%lab%'
      OR UPPER(TRIM(COALESCE(p_room_number, ''))) ~ 'L$'
      OR UPPER(TRIM(COALESCE(p_room_number, ''))) = 'NEW-CC3'
    THEN public.lab_status_expiry_minutes()
    ELSE public.status_expiry_minutes()
  END;
$$ LANGUAGE sql IMMUTABLE;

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
    WHEN public.is_status_expired(
      su.created_at,
      public.room_expiry_minutes(c.room_number, c.room_type)
    ) THEN 'UNVERIFIED'
    ELSE su.status
  END AS effective_status
FROM public.classrooms c
LEFT JOIN public.status_updates su
  ON su.classroom_id = c.id
WHERE c.is_active = true
ORDER BY c.id, su.created_at DESC NULLS LAST;
